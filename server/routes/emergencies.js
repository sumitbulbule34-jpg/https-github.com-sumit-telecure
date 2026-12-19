import express from 'express';
import Emergency from '../models/Emergency.js';
import Message from '../models/Message.js';
import Prescription from '../models/Prescription.js';
import AmbulanceDispatch from '../models/AmbulanceDispatch.js';
import { authenticate, requireRole, requireVerifiedDoctor } from '../middleware/auth.js';
import { sortByDistance } from '../utils/haversine.js';
import {
  broadcastEmergencyUpdate,
  createEmergencyPipeline,
  populateEmergency,
  routeToNextDoctorOrFallback
} from '../services/emergencyPipeline.js';
import { emitToEmergency, emitToRole, emitToUser } from '../services/socketRegistry.js';

const router = express.Router();

function canAccessEmergency(user, emergency) {
  if (!user || !emergency) return false;
  if (user.role === 'admin') return true;
  if (user.role === 'patient') {
    const pid = emergency.patientId?._id || emergency.patientId;
    const cid = emergency.createdById?._id || emergency.createdById;
    return (pid && pid.toString() === user._id.toString()) || (cid && cid.toString() === user._id.toString());
  }
  if (user.role === 'worker') {
    const cid = emergency.createdById?._id || emergency.createdById;
    return emergency.createdByRole === 'worker' || (cid && cid.toString() === user._id.toString());
  }
  if (user.role === 'doctor') {
    if (!user.isVerified) return false;
    const assigned = emergency.assignedDoctorId?._id || emergency.assignedDoctorId;
    const alerted = emergency.currentAlertedDoctorId?._id || emergency.currentAlertedDoctorId;
    return (
      (assigned && assigned.toString() === user._id.toString()) ||
      (alerted && alerted.toString() === user._id.toString())
    );
  }
  return false;
}

router.post('/', authenticate, requireRole('patient', 'worker', 'admin'), async (req, res) => {
  try {
    const {
      symptoms,
      symptomTags = [],
      urgency = 'moderate',
      location,
      assistedPatientInfo = {}
    } = req.body;

    if (!symptoms || !String(symptoms).trim()) {
      return res.status(400).json({ message: 'Symptoms description is required' });
    }
    if (!location || typeof location.lat !== 'number' || typeof location.lng !== 'number') {
      return res.status(400).json({ message: 'Valid location coordinates (lat, lng) are required' });
    }

    if (req.user.role === 'worker' && (!assistedPatientInfo.name || !assistedPatientInfo.phone)) {
      return res.status(400).json({
        message: 'Assisted patient name and phone are required for Health Worker submissions'
      });
    }

    const emergency = await createEmergencyPipeline({
      patientId: req.user.role === 'patient' ? req.user._id : null,
      createdById: req.user._id,
      createdByRole: req.user.role,
      actorName: req.user.name,
      assistedPatientInfo:
        req.user.role === 'patient'
          ? {
              name: req.user.name,
              phone: req.user.phone || '',
              village: location.address || ''
            }
          : assistedPatientInfo,
      symptoms: String(symptoms).trim(),
      symptomTags,
      requestedUrgency: urgency,
      source: 'web',
      location
    });

    return res.status(201).json({ emergency });
  } catch (err) {
    console.error('Create emergency error:', err);
    return res.status(500).json({ message: 'Failed to create emergency request' });
  }
});

router.get('/', authenticate, async (req, res) => {
  try {
    let query = {};
    if (req.user.role === 'patient') {
      query = { $or: [{ patientId: req.user._id }, { createdById: req.user._id }] };
    } else if (req.user.role === 'worker') {
      query = { $or: [{ createdById: req.user._id }, { createdByRole: 'worker' }] };
    } else if (req.user.role === 'doctor') {
      if (!req.user.isVerified) {
        return res.json({ emergencies: [] });
      }
      query = {
        $or: [
          { assignedDoctorId: req.user._id },
          { currentAlertedDoctorId: req.user._id, assignedDoctorId: null }
        ]
      };
    }

    const emergencies = await Emergency.find(query)
      .populate('patientId', 'name phone email location')
      .populate('assignedDoctorId', 'name phone specialization registrationNo location')
      .populate('currentAlertedDoctorId', 'name phone specialization location')
      .sort({ createdAt: -1 });

    // Attach latest ambulance status per emergency for convenience
    const emergencyIds = emergencies.map((e) => e._id);
    const dispatches = await AmbulanceDispatch.find({ emergencyId: { $in: emergencyIds } });
    const dispatchByEmergency = new Map(
      dispatches.map((d) => [d.emergencyId.toString(), d])
    );

    const enriched = emergencies.map((e) => {
      const obj = e.toObject();
      obj.ambulance = dispatchByEmergency.get(e._id.toString()) || null;
      return obj;
    });

    return res.json({ emergencies: enriched });
  } catch (err) {
    console.error('List emergencies error:', err);
    return res.status(500).json({ message: 'Failed to fetch emergencies' });
  }
});

router.get('/:id', authenticate, async (req, res) => {
  try {
    const emergency = await populateEmergency(req.params.id);
    if (!emergency) {
      return res.status(404).json({ message: 'Emergency not found' });
    }
    if (!canAccessEmergency(req.user, emergency)) {
      return res.status(403).json({ message: 'Not authorized to view this emergency case' });
    }

    const [messages, prescriptions, ambulance] = await Promise.all([
      Message.find({ emergencyId: emergency._id }).sort({ timestamp: 1 }),
      Prescription.find({ emergencyId: emergency._id })
        .populate('doctorId', 'name specialization registrationNo')
        .sort({ createdAt: -1 }),
      AmbulanceDispatch.findOne({ emergencyId: emergency._id })
    ]);

    return res.json({ emergency, messages, prescriptions, ambulance });
  } catch (err) {
    console.error('Get emergency detail error:', err);
    return res.status(500).json({ message: 'Failed to load emergency details' });
  }
});

router.post('/:id/cancel', authenticate, async (req, res) => {
  try {
    const emergency = await Emergency.findById(req.params.id);
    if (!emergency) {
      return res.status(404).json({ message: 'Emergency not found' });
    }

    const userId = req.user._id.toString();
    const isOwner =
      (req.user.role === 'patient' && emergency.patientId?.toString() === userId) ||
      (req.user.role === 'worker' &&
        emergency.createdByRole === 'worker' &&
        emergency.createdById?.toString() === userId);
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({ message: 'Only the request owner or an Admin can cancel this emergency.' });
    }

    const cancelled = await Emergency.findOneAndUpdate(
      {
        _id: emergency._id,
        status: { $in: ['pending', 'alerted', 'escalated'] },
        assignedDoctorId: null
      },
      {
        $set: {
          status: 'cancelled',
          currentAlertedDoctorId: null,
          alertExpiresAt: null
        },
        $push: {
          auditTimeline: {
            event: 'CANCELLED',
            actorRole: req.user.role,
            actorName: req.user.name,
            note: `Emergency request cancelled by ${isAdmin ? 'Admin' : 'its owner'}.`,
            timestamp: new Date()
          }
        }
      },
      { new: true }
    );

    if (!cancelled) {
      return res.status(409).json({
        message: 'This request can no longer be cancelled because a doctor accepted it or its status changed.'
      });
    }

    const populated = await populateEmergency(cancelled._id);
    if (emergency.currentAlertedDoctorId) {
      emitToUser(emergency.currentAlertedDoctorId, 'emergency:updated', { emergency: populated });
    }
    broadcastEmergencyUpdate(populated);

    return res.json({ emergency: populated });
  } catch (err) {
    console.error('Cancel emergency error:', err);
    return res.status(500).json({ message: 'Failed to cancel emergency request' });
  }
});

/**
 * Atomic Doctor Claim: prevents double-booking via findOneAndUpdate condition.
 */
router.post('/:id/accept', authenticate, requireVerifiedDoctor, async (req, res) => {
  try {
    const { id } = req.params;
    const claimed = await Emergency.findOneAndUpdate(
      {
        _id: id,
        status: { $in: ['alerted', 'escalated'] },
        assignedDoctorId: null
      },
      {
        $set: {
          status: 'accepted',
          assignedDoctorId: req.user._id,
          currentAlertedDoctorId: req.user._id,
          acceptedAt: new Date(),
          alertExpiresAt: null
        },
        $push: {
          auditTimeline: {
            event: 'ACCEPTED',
            actorRole: 'doctor',
            actorName: `Dr. ${req.user.name}`,
            note: `Dr. ${req.user.name} (${req.user.specialization || 'Physician'}) accepted the case.`,
            timestamp: new Date()
          }
        }
      },
      { new: true }
    );

    if (!claimed) {
      const exists = await Emergency.findById(id);
      if (!exists) {
        return res.status(404).json({ message: 'Emergency not found' });
      }
      return res.status(409).json({
        code: 'ALREADY_CLAIMED',
        message: 'This emergency has already been accepted by another doctor or is no longer open.'
      });
    }

    const populated = await populateEmergency(claimed._id);
    emitToEmergency(populated._id, 'emergency:accepted', { emergency: populated });
    broadcastEmergencyUpdate(populated);

    return res.json({ emergency: populated });
  } catch (err) {
    console.error('Accept emergency error:', err);
    return res.status(500).json({ message: 'Failed to accept emergency' });
  }
});

router.post('/:id/decline', authenticate, requireVerifiedDoctor, async (req, res) => {
  try {
    const { id } = req.params;
    const updated = await Emergency.findOneAndUpdate(
      {
        _id: id,
        status: { $in: ['alerted', 'escalated'] },
        assignedDoctorId: null,
        currentAlertedDoctorId: req.user._id
      },
      {
        $set: { alertExpiresAt: null, currentAlertedDoctorId: null },
        $addToSet: { alertedDoctorIds: req.user._id },
        $push: {
          auditTimeline: {
            event: 'DECLINED',
            actorRole: 'doctor',
            actorName: `Dr. ${req.user.name}`,
            note: `Dr. ${req.user.name} declined alert; routing to next nearest verified doctor.`,
            timestamp: new Date()
          }
        }
      },
      { new: true }
    );

    if (!updated) {
      return res.status(409).json({ message: 'Emergency alert is no longer assigned to you.' });
    }

    const routed = await routeToNextDoctorOrFallback(updated._id, {
      isEscalation: true,
      actorRole: 'system',
      actorName: 'TeleCure Escalation Engine'
    });

    return res.json({ emergency: routed });
  } catch (err) {
    console.error('Decline emergency error:', err);
    return res.status(500).json({ message: 'Failed to decline emergency' });
  }
});

router.post('/:id/start-consultation', authenticate, requireVerifiedDoctor, async (req, res) => {
  try {
    const updated = await Emergency.findOneAndUpdate(
      {
        _id: req.params.id,
        assignedDoctorId: req.user._id,
        status: { $in: ['accepted', 'in_consultation'] }
      },
      {
        $set: { status: 'in_consultation' },
        $push: {
          auditTimeline: {
            event: 'CONSULTATION_STARTED',
            actorRole: 'doctor',
            actorName: `Dr. ${req.user.name}`,
            note: 'Audio-first consultation room opened.',
            timestamp: new Date()
          }
        }
      },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({ message: 'Assigned emergency not found' });
    }

    const populated = await populateEmergency(updated._id);
    broadcastEmergencyUpdate(populated);
    return res.json({ emergency: populated });
  } catch (err) {
    console.error('Start consultation error:', err);
    return res.status(500).json({ message: 'Failed to start consultation' });
  }
});

router.post('/:id/resolve', authenticate, requireRole('doctor', 'admin'), async (req, res) => {
  try {
    if (req.user.role === 'doctor' && !req.user.isVerified) {
      return res.status(403).json({ code: 'DOCTOR_NOT_VERIFIED', message: 'Doctor not verified' });
    }

    const filter =
      req.user.role === 'admin'
        ? { _id: req.params.id }
        : { _id: req.params.id, assignedDoctorId: req.user._id };

    const updated = await Emergency.findOneAndUpdate(
      filter,
      {
        $set: { status: 'resolved', resolvedAt: new Date(), alertExpiresAt: null },
        $push: {
          auditTimeline: {
            event: 'RESOLVED',
            actorRole: req.user.role,
            actorName: req.user.role === 'doctor' ? `Dr. ${req.user.name}` : req.user.name,
            note: req.body?.note || 'Emergency consultation completed and case resolved.',
            timestamp: new Date()
          }
        }
      },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({ message: 'Emergency not found or not assigned to you' });
    }

    const populated = await populateEmergency(updated._id);
    broadcastEmergencyUpdate(populated);
    return res.json({ emergency: populated });
  } catch (err) {
    console.error('Resolve emergency error:', err);
    return res.status(500).json({ message: 'Failed to resolve emergency' });
  }
});

router.post('/:id/messages', authenticate, async (req, res) => {
  try {
    const emergency = await Emergency.findById(req.params.id);
    if (!emergency) {
      return res.status(404).json({ message: 'Emergency not found' });
    }
    if (!canAccessEmergency(req.user, emergency)) {
      return res.status(403).json({ message: 'Not authorized to message in this case' });
    }

    const { text, isFirstAidCard = false, firstAidTitle = '' } = req.body;
    if (!text || !String(text).trim()) {
      return res.status(400).json({ message: 'Message text is required' });
    }

    const msg = await Message.create({
      emergencyId: emergency._id,
      senderId: req.user._id,
      senderName: req.user.role === 'doctor' ? `Dr. ${req.user.name}` : req.user.name,
      senderRole: req.user.role,
      text: String(text).trim(),
      isFirstAidCard: Boolean(isFirstAidCard),
      firstAidTitle: String(firstAidTitle || '')
    });

    emitToEmergency(emergency._id, 'consultation:message', { message: msg });
    return res.status(201).json({ message: msg });
  } catch (err) {
    console.error('Send message error:', err);
    return res.status(500).json({ message: 'Failed to send message' });
  }
});

router.post('/:id/ambulance', authenticate, requireRole('doctor', 'admin'), async (req, res) => {
  try {
    if (req.user.role === 'doctor' && !req.user.isVerified) {
      return res.status(403).json({ code: 'DOCTOR_NOT_VERIFIED', message: 'Doctor not verified' });
    }

    const emergency = await Emergency.findById(req.params.id);
    if (!emergency) {
      return res.status(404).json({ message: 'Emergency not found' });
    }

    let dispatch = await AmbulanceDispatch.findOne({ emergencyId: emergency._id });
    if (!dispatch) {
      const availableUnits = await AmbulanceDispatch.find({ status: 'available' });
      if (availableUnits.length > 0) {
        const nearest = sortByDistance(
          availableUnits,
          emergency.location.lat,
          emergency.location.lng,
          'currentLocation'
        )[0].item;

        dispatch = await AmbulanceDispatch.findOneAndUpdate(
          { _id: nearest._id, status: 'available' },
          {
            $set: {
              emergencyId: emergency._id,
              status: 'requested',
              updatedAt: new Date()
            }
          },
          { new: true }
        );
      }

      if (!dispatch) {
        // Create an overflow simulated regional 108 unit so demo dispatch always succeeds
        const suffix = Math.floor(1000 + Math.random() * 9000);
        dispatch = await AmbulanceDispatch.create({
          emergencyId: emergency._id,
          vehicleNumber: `KA-50-G-${suffix}`,
          driverName: 'Mahesh Gowda',
          driverPhone: '+91-9845112200',
          baseLocationName: 'Yelahanka 108 Standby',
          status: 'requested',
          currentLocation: {
            lat: emergency.location.lat + 0.025,
            lng: emergency.location.lng + 0.02
          },
          updatedAt: new Date()
        });
      }

      await Emergency.findByIdAndUpdate(emergency._id, {
        $push: {
          auditTimeline: {
            event: 'AMBULANCE_REQUESTED',
            actorRole: req.user.role,
            actorName: req.user.role === 'doctor' ? `Dr. ${req.user.name}` : req.user.name,
            note: `Dispatched ambulance ${dispatch.vehicleNumber} (Driver: ${dispatch.driverName}).`,
            timestamp: new Date()
          }
        }
      });
    }

    const populated = await populateEmergency(emergency._id);
    emitToEmergency(emergency._id, 'ambulance:updated', { ambulance: dispatch });
    emitToRole('admin', 'ambulance:updated', { ambulance: dispatch });
    if (populated.patientId) {
      emitToUser(populated.patientId._id || populated.patientId, 'ambulance:updated', {
        ambulance: dispatch
      });
    }
    if (populated.createdById) {
      emitToUser(populated.createdById._id || populated.createdById, 'ambulance:updated', {
        ambulance: dispatch
      });
    }
    broadcastEmergencyUpdate(populated);

    return res.status(201).json({ ambulance: dispatch, emergency: populated });
  } catch (err) {
    console.error('Dispatch ambulance error:', err);
    return res.status(500).json({ message: 'Failed to dispatch ambulance' });
  }
});

router.patch(
  '/:id/ambulance/status',
  authenticate,
  requireRole('doctor', 'admin'),
  async (req, res) => {
    try {
      if (req.user.role === 'doctor' && !req.user.isVerified) {
        return res.status(403).json({ code: 'DOCTOR_NOT_VERIFIED', message: 'Doctor not verified' });
      }
      const { status } = req.body;
      if (!['requested', 'en_route', 'arrived', 'available'].includes(status)) {
        return res.status(400).json({ message: 'Invalid ambulance status' });
      }

      const emergency = await Emergency.findById(req.params.id);
      if (!emergency) {
        return res.status(404).json({ message: 'Emergency not found' });
      }

      const dispatch = await AmbulanceDispatch.findOne({ emergencyId: emergency._id });
      if (!dispatch) {
        return res.status(404).json({ message: 'No ambulance assigned to this emergency' });
      }

      let nextLocation = dispatch.currentLocation;
      if (status === 'en_route') {
        nextLocation = {
          lat: (dispatch.currentLocation.lat + emergency.location.lat) / 2,
          lng: (dispatch.currentLocation.lng + emergency.location.lng) / 2
        };
      } else if (status === 'arrived') {
        nextLocation = {
          lat: emergency.location.lat,
          lng: emergency.location.lng
        };
      }

      dispatch.status = status;
      dispatch.currentLocation = nextLocation;
      dispatch.updatedAt = new Date();
      if (status === 'available') {
        dispatch.emergencyId = null;
      }
      await dispatch.save();

      await Emergency.findByIdAndUpdate(emergency._id, {
        $push: {
          auditTimeline: {
            event: `AMBULANCE_${status.toUpperCase()}`,
            actorRole: req.user.role,
            actorName: req.user.role === 'doctor' ? `Dr. ${req.user.name}` : req.user.name,
            note: `Ambulance ${dispatch.vehicleNumber} status updated to ${status.replace('_', ' ')}.`,
            timestamp: new Date()
          }
        }
      });

      const populated = await populateEmergency(emergency._id);
      emitToEmergency(emergency._id, 'ambulance:updated', { ambulance: dispatch });
      emitToRole('admin', 'ambulance:updated', { ambulance: dispatch });
      if (populated.patientId) {
        emitToUser(populated.patientId._id || populated.patientId, 'ambulance:updated', {
          ambulance: dispatch
        });
      }
      if (populated.createdById) {
        emitToUser(populated.createdById._id || populated.createdById, 'ambulance:updated', {
          ambulance: dispatch
        });
      }
      broadcastEmergencyUpdate(populated);

      return res.json({ ambulance: dispatch, emergency: populated });
    } catch (err) {
      console.error('Update ambulance status error:', err);
      return res.status(500).json({ message: 'Failed to update ambulance status' });
    }
  }
);

export default router;
