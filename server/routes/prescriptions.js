import crypto from 'crypto';
import express from 'express';
import mongoose from 'mongoose';
import Emergency from '../models/Emergency.js';
import Prescription from '../models/Prescription.js';
import { authenticate, requireVerifiedDoctor } from '../middleware/auth.js';
import { broadcastEmergencyUpdate, populateEmergency } from '../services/emergencyPipeline.js';
import { emitToEmergency, emitToUser } from '../services/socketRegistry.js';

const router = express.Router();

/**
 * Public read-only QR verification endpoint for pharmacies.
 */
router.get('/verify/:id', async (req, res) => {
  try {
    const param = req.params.id.trim();
    const query = mongoose.Types.ObjectId.isValid(param)
      ? { $or: [{ _id: param }, { verificationCode: param }] }
      : { verificationCode: param };

    const rx = await Prescription.findOne(query)
      .populate('doctorId', 'name specialization registrationNo phone')
      .populate('patientId', 'name phone')
      .populate('emergencyId', 'location assistedPatientInfo createdAt symptoms urgency');

    if (!rx) {
      return res.status(404).json({
        verified: false,
        message: 'Prescription not found or invalid verification QR code.'
      });
    }

    return res.json({
      verified: true,
      prescription: {
        _id: rx._id,
        verificationCode: rx.verificationCode,
        createdAt: rx.createdAt,
        diagnosis: rx.diagnosis,
        medicines: rx.medicines,
        advice: rx.advice,
        patientName:
          rx.patientDisplayName ||
          rx.patientId?.name ||
          rx.emergencyId?.assistedPatientInfo?.name ||
          'TeleCure Patient',
        doctor: rx.doctorId
          ? {
              name: rx.doctorId.name,
              specialization: rx.doctorId.specialization,
              registrationNo: rx.doctorId.registrationNo
            }
          : null,
        location: rx.emergencyId?.location?.address || 'Rural Karnataka'
      }
    });
  } catch (err) {
    console.error('Verify Rx error:', err);
    return res.status(500).json({ verified: false, message: 'Verification lookup failed' });
  }
});

router.post('/', authenticate, requireVerifiedDoctor, async (req, res) => {
  try {
    const { emergencyId, diagnosis, medicines = [], advice = '' } = req.body;
    if (!emergencyId || !diagnosis || !String(diagnosis).trim()) {
      return res.status(400).json({ message: 'Emergency ID and diagnosis are required' });
    }
    if (!Array.isArray(medicines) || medicines.length === 0) {
      return res.status(400).json({ message: 'At least one medicine entry is required' });
    }

    const emergency = await Emergency.findById(emergencyId).populate('patientId', 'name');
    if (!emergency) {
      return res.status(404).json({ message: 'Emergency case not found' });
    }
    if (
      !emergency.assignedDoctorId ||
      emergency.assignedDoctorId.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        message: 'Only the assigned verified doctor can issue a prescription for this emergency.'
      });
    }

    const cleanedMedicines = medicines
      .filter((m) => m && m.name && m.dosage)
      .map((m) => ({
        name: String(m.name).trim(),
        dosage: String(m.dosage).trim(),
        frequency: String(m.frequency || 'Once daily').trim(),
        duration: String(m.duration || '3 days').trim()
      }));

    if (cleanedMedicines.length === 0) {
      return res.status(400).json({ message: 'Each medicine must include name and dosage' });
    }

    const verificationCode = `TC-RX-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const patientDisplayName =
      emergency.patientId?.name || emergency.assistedPatientInfo?.name || 'TeleCure Patient';

    const rx = await Prescription.create({
      emergencyId: emergency._id,
      doctorId: req.user._id,
      patientId: emergency.patientId?._id || null,
      patientDisplayName,
      diagnosis: String(diagnosis).trim(),
      medicines: cleanedMedicines,
      advice: String(advice || '').trim(),
      verificationCode
    });

    await Emergency.findByIdAndUpdate(emergency._id, {
      $push: {
        auditTimeline: {
          event: 'PRESCRIPTION_ISSUED',
          actorRole: 'doctor',
          actorName: `Dr. ${req.user.name}`,
          note: `Digital QR-verified prescription (${verificationCode}) issued.`,
          timestamp: new Date()
        }
      }
    });

    const populatedRx = await Prescription.findById(rx._id)
      .populate('doctorId', 'name specialization registrationNo phone')
      .populate('patientId', 'name phone');

    const populatedEmergency = await populateEmergency(emergency._id);
    emitToEmergency(emergency._id, 'prescription:created', { prescription: populatedRx });
    if (emergency.patientId?._id) {
      emitToUser(emergency.patientId._id, 'prescription:created', { prescription: populatedRx });
    }
    if (emergency.createdById) {
      emitToUser(emergency.createdById, 'prescription:created', { prescription: populatedRx });
    }
    broadcastEmergencyUpdate(populatedEmergency);

    return res.status(201).json({ prescription: populatedRx });
  } catch (err) {
    console.error('Create prescription error:', err);
    return res.status(500).json({ message: 'Failed to create prescription' });
  }
});

router.get('/mine', authenticate, async (req, res) => {
  try {
    let query = {};
    if (req.user.role === 'patient') {
      const userEmergencies = await Emergency.find({
        $or: [{ patientId: req.user._id }, { createdById: req.user._id }]
      }).select('_id');
      query = {
        $or: [
          { patientId: req.user._id },
          { emergencyId: { $in: userEmergencies.map((e) => e._id) } }
        ]
      };
    } else if (req.user.role === 'worker') {
      const workerEmergencies = await Emergency.find({
        $or: [{ createdById: req.user._id }, { createdByRole: 'worker' }]
      }).select('_id');
      query = { emergencyId: { $in: workerEmergencies.map((e) => e._id) } };
    } else if (req.user.role === 'doctor') {
      query = { doctorId: req.user._id };
    }

    const prescriptions = await Prescription.find(query)
      .populate('doctorId', 'name specialization registrationNo')
      .populate('emergencyId', 'location assistedPatientInfo urgency createdAt')
      .sort({ createdAt: -1 });

    return res.json({ prescriptions });
  } catch (err) {
    console.error('Mine prescriptions error:', err);
    return res.status(500).json({ message: 'Failed to load prescriptions' });
  }
});

router.get('/emergency/:emergencyId', authenticate, async (req, res) => {
  try {
    const prescriptions = await Prescription.find({ emergencyId: req.params.emergencyId })
      .populate('doctorId', 'name specialization registrationNo')
      .sort({ createdAt: -1 });
    return res.json({ prescriptions });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to load prescriptions for emergency' });
  }
});

router.get('/:id', authenticate, async (req, res) => {
  try {
    const rx = await Prescription.findById(req.params.id)
      .populate('doctorId', 'name specialization registrationNo phone')
      .populate('patientId', 'name phone')
      .populate('emergencyId', 'location assistedPatientInfo symptoms urgency createdAt');
    if (!rx) {
      return res.status(404).json({ message: 'Prescription not found' });
    }
    return res.json({ prescription: rx });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to fetch prescription' });
  }
});

export default router;
