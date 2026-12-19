import express from 'express';
import User from '../models/User.js';
import Emergency from '../models/Emergency.js';
import AmbulanceDispatch from '../models/AmbulanceDispatch.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import {
  broadcastEmergencyUpdate,
  populateEmergency,
  runEscalationSweepOnce
} from '../services/emergencyPipeline.js';
import { emitToEmergency, emitToRole, emitToUser } from '../services/socketRegistry.js';

const router = express.Router();

router.use(authenticate, requireRole('admin'));

function computeAnalytics(emergencies) {
  const total = emergencies.length;
  const resolvedList = emergencies.filter((e) => e.status === 'resolved');
  const fallbackList = emergencies.filter((e) => e.status === 'fallback_108');
  const activeList = emergencies.filter(
    (e) => !['resolved', 'cancelled', 'fallback_108'].includes(e.status)
  );

  const acceptedDurationsSec = emergencies
    .filter((e) => e.acceptedAt && e.createdAt)
    .map((e) => Math.max(0, (new Date(e.acceptedAt) - new Date(e.createdAt)) / 1000));

  const avgResponseTimeSec =
    acceptedDurationsSec.length > 0
      ? Math.round(
          (acceptedDurationsSec.reduce((acc, v) => acc + v, 0) / acceptedDurationsSec.length) * 10
        ) / 10
      : 0;

  const alertedCount = emergencies.filter(
    (e) => (e.alertedDoctorIds && e.alertedDoctorIds.length > 0) || e.status !== 'pending'
  ).length;

  const alertDeliveryRatePct = total > 0 ? Math.round((alertedCount / total) * 1000) / 10 : 0;
  const resolutionRatePct = total > 0 ? Math.round((resolvedList.length / total) * 1000) / 10 : 0;

  const byUrgency = {
    critical: emergencies.filter((e) => e.urgency === 'critical').length,
    high: emergencies.filter((e) => e.urgency === 'high').length,
    moderate: emergencies.filter((e) => e.urgency === 'moderate').length
  };

  const bySource = {
    web: emergencies.filter((e) => e.source === 'web').length,
    sms: emergencies.filter((e) => e.source === 'sms').length,
    missed_call: emergencies.filter((e) => e.source === 'missed_call').length
  };

  return {
    totalEmergencies: total,
    activeEmergencies: activeList.length,
    resolvedEmergencies: resolvedList.length,
    fallback108Count: fallbackList.length,
    avgResponseTimeSec,
    alertDeliveryRatePct,
    resolutionRatePct,
    byUrgency,
    bySource
  };
}

function escapeCsvCell(val) {
  const str = String(val ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

router.get('/doctors', async (req, res) => {
  try {
    const doctors = await User.find({ role: 'doctor' })
      .select('-passwordHash')
      .sort({ isVerified: 1, createdAt: -1 });
    return res.json({ doctors });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to load doctors' });
  }
});

router.patch('/doctors/:id/verify', async (req, res) => {
  try {
    const { isVerified } = req.body;
    const update = {
      isVerified: Boolean(isVerified)
    };
    if (!update.isVerified) {
      update.isOnline = false;
    }

    const doctor = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'doctor' },
      update,
      { new: true }
    ).select('-passwordHash');

    if (!doctor) {
      return res.status(404).json({ message: 'Doctor not found' });
    }

    emitToUser(doctor._id, 'doctor:verified', {
      isVerified: doctor.isVerified,
      isOnline: doctor.isOnline
    });
    emitToRole('admin', 'doctor:presence', {
      doctorId: doctor._id.toString(),
      isOnline: doctor.isOnline,
      isVerified: doctor.isVerified
    });

    return res.json({ doctor });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to update doctor verification' });
  }
});

router.get('/ambulances', async (req, res) => {
  try {
    const ambulances = await AmbulanceDispatch.find()
      .populate('emergencyId', 'status urgency location assistedPatientInfo')
      .sort({ vehicleNumber: 1 });
    return res.json({ ambulances });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to load ambulances' });
  }
});

router.patch('/ambulances/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    if (!['available', 'requested', 'en_route', 'arrived'].includes(status)) {
      return res.status(400).json({ message: 'Invalid ambulance status' });
    }

    const dispatch = await AmbulanceDispatch.findById(req.params.id);
    if (!dispatch) {
      return res.status(404).json({ message: 'Ambulance unit not found' });
    }

    let emergency = null;
    if (dispatch.emergencyId) {
      emergency = await Emergency.findById(dispatch.emergencyId);
    }

    if (emergency && status === 'en_route') {
      dispatch.currentLocation = {
        lat: (dispatch.currentLocation.lat + emergency.location.lat) / 2,
        lng: (dispatch.currentLocation.lng + emergency.location.lng) / 2
      };
    } else if (emergency && status === 'arrived') {
      dispatch.currentLocation = {
        lat: emergency.location.lat,
        lng: emergency.location.lng
      };
    }

    dispatch.status = status;
    dispatch.updatedAt = new Date();
    if (status === 'available') {
      dispatch.emergencyId = null;
    }
    await dispatch.save();

    if (emergency) {
      await Emergency.findByIdAndUpdate(emergency._id, {
        $push: {
          auditTimeline: {
            event: `AMBULANCE_${status.toUpperCase()}`,
            actorRole: 'admin',
            actorName: req.user.name,
            note: `Admin updated ambulance ${dispatch.vehicleNumber} to ${status.replace('_', ' ')}.`,
            timestamp: new Date()
          }
        }
      });
      const populated = await populateEmergency(emergency._id);
      emitToEmergency(emergency._id, 'ambulance:updated', { ambulance: dispatch });
      if (populated.patientId) {
        emitToUser(populated.patientId._id || populated.patientId, 'ambulance:updated', {
          ambulance: dispatch
        });
      }
      broadcastEmergencyUpdate(populated);
    }

    emitToRole('admin', 'ambulance:updated', { ambulance: dispatch });
    return res.json({ ambulance: dispatch });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to update ambulance status' });
  }
});

router.get('/analytics', async (req, res) => {
  try {
    const emergencies = await Emergency.find().sort({ createdAt: -1 });
    const analytics = computeAnalytics(emergencies);
    return res.json({ analytics });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to compute pilot analytics' });
  }
});

router.get('/analytics/export', async (req, res) => {
  try {
    const emergencies = await Emergency.find()
      .populate('assignedDoctorId', 'name')
      .sort({ createdAt: -1 });
    const analytics = computeAnalytics(emergencies);

    const lines = [];
    lines.push('TeleCure Pilot Evaluation Summary');
    lines.push(`Generated At,${escapeCsvCell(new Date().toISOString())}`);
    lines.push(`Total Emergencies,${analytics.totalEmergencies}`);
    lines.push(`Active Emergencies,${analytics.activeEmergencies}`);
    lines.push(`Resolved Emergencies,${analytics.resolvedEmergencies}`);
    lines.push(`Fallback 108 Cases,${analytics.fallback108Count}`);
    lines.push(`Avg Response Time (sec),${analytics.avgResponseTimeSec}`);
    lines.push(`Alert Delivery Rate (%),${analytics.alertDeliveryRatePct}`);
    lines.push(`Resolution Rate (%),${analytics.resolutionRatePct}`);
    lines.push('');
    lines.push(
      'Emergency ID,Created At,Source,Urgency,Status,Location,Doctor,Response Time (sec),Triage Reason'
    );

    for (const em of emergencies) {
      const respSec =
        em.acceptedAt && em.createdAt
          ? Math.round(((new Date(em.acceptedAt) - new Date(em.createdAt)) / 1000) * 10) / 10
          : '';
      lines.push(
        [
          em._id,
          em.createdAt ? new Date(em.createdAt).toISOString() : '',
          em.source,
          em.urgency,
          em.status,
          em.location?.address || '',
          em.assignedDoctorId?.name || 'Unassigned',
          respSec,
          em.triageReason || ''
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="telecure-pilot-summary.csv"');
    return res.send(lines.join('\n'));
  } catch (err) {
    console.error('CSV export error:', err);
    return res.status(500).json({ message: 'Failed to export pilot CSV' });
  }
});

/**
 * Review Demo Control: Fast-forward escalation timer on the latest active alerted/escalated case.
 */
router.post('/demo/fast-forward', async (req, res) => {
  try {
    const { emergencyId } = req.body || {};
    const filter = emergencyId
      ? { _id: emergencyId, status: { $in: ['alerted', 'escalated'] }, assignedDoctorId: null }
      : { status: { $in: ['alerted', 'escalated'] }, assignedDoctorId: null };

    const target = await Emergency.findOne(filter).sort({ createdAt: -1 });
    if (!target) {
      return res.status(404).json({
        message: 'No active alerted/escalated emergency awaiting doctor response to fast-forward.'
      });
    }

    target.alertExpiresAt = new Date(Date.now() - 1000);
    await target.save();
    await runEscalationSweepOnce();

    const updated = await populateEmergency(target._id);
    return res.json({ message: 'Escalation sweep triggered immediately', emergency: updated });
  } catch (err) {
    console.error('Demo fast-forward error:', err);
    return res.status(500).json({ message: 'Failed to fast-forward escalation' });
  }
});

/**
 * Review Demo Control: Trigger 108 Fallback view on an emergency (or latest open case).
 */
router.post('/demo/trigger-fallback', async (req, res) => {
  try {
    const { emergencyId } = req.body || {};
    const filter = emergencyId
      ? { _id: emergencyId }
      : { status: { $in: ['pending', 'alerted', 'escalated', 'accepted'] } };

    const target = await Emergency.findOne(filter).sort({ createdAt: -1 });
    if (!target) {
      return res.status(404).json({
        message: 'No active emergency found to demonstrate 108 Fallback.'
      });
    }

    const updated = await Emergency.findByIdAndUpdate(
      target._id,
      {
        $set: {
          status: 'fallback_108',
          assignedDoctorId: null,
          currentAlertedDoctorId: null,
          alertExpiresAt: null
        },
        $push: {
          auditTimeline: {
            event: 'DEMO_FALLBACK_108',
            actorRole: 'admin',
            actorName: `${req.user.name} (Demo Control)`,
            note: '108 Fallback triggered via Review Demo Controls.',
            timestamp: new Date()
          }
        }
      },
      { new: true }
    );

    const populated = await populateEmergency(updated._id);
    emitToRole('admin', 'emergency:fallback_108', { emergency: populated });
    if (populated.patientId) {
      emitToUser(populated.patientId._id || populated.patientId, 'emergency:fallback_108', {
        emergency: populated
      });
    }
    if (populated.createdById) {
      emitToUser(populated.createdById._id || populated.createdById, 'emergency:fallback_108', {
        emergency: populated
      });
    }
    emitToEmergency(populated._id, 'emergency:fallback_108', { emergency: populated });
    broadcastEmergencyUpdate(populated);

    return res.json({ message: '108 Fallback activated for review demo', emergency: populated });
  } catch (err) {
    console.error('Demo fallback error:', err);
    return res.status(500).json({ message: 'Failed to trigger 108 fallback' });
  }
});

export default router;
