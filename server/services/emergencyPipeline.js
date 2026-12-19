import Emergency from '../models/Emergency.js';
import User from '../models/User.js';
import { evaluateTriage } from '../utils/triage.js';
import { sortByDistance } from '../utils/haversine.js';
import { emitToEmergency, emitToRole, emitToUser } from './socketRegistry.js';

const ESCALATION_TIMEOUT_MS = Number(process.env.ESCALATION_TIMEOUT_MS) || 20000;
const ESCALATION_SWEEP_MS = Number(process.env.ESCALATION_SWEEP_MS) || 3000;

let sweepIntervalHandle = null;
let isSweeping = false;

export async function findNearestEligibleDoctor(lat, lng, excludedDoctorIds = []) {
  const excludedStrings = new Set(excludedDoctorIds.map((id) => id.toString()));
  const onlineVerifiedDoctors = await User.find({
    role: 'doctor',
    isVerified: true,
    isOnline: true
  }).select('-passwordHash');

  const eligible = onlineVerifiedDoctors.filter((doc) => !excludedStrings.has(doc._id.toString()));
  if (eligible.length === 0) return null;

  const sorted = sortByDistance(eligible, lat, lng, 'location');
  return sorted[0];
}

export function broadcastEmergencyUpdate(emergency) {
  if (!emergency) return;
  const payload = { emergency };
  emitToEmergency(emergency._id, 'emergency:updated', payload);
  emitToRole('admin', 'emergency:updated', payload);
  emitToRole('worker', 'emergency:updated', payload);
  if (emergency.patientId) {
    emitToUser(emergency.patientId._id || emergency.patientId, 'emergency:updated', payload);
  }
  if (emergency.createdById) {
    emitToUser(emergency.createdById._id || emergency.createdById, 'emergency:updated', payload);
  }
  if (emergency.assignedDoctorId) {
    emitToUser(
      emergency.assignedDoctorId._id || emergency.assignedDoctorId,
      'emergency:updated',
      payload
    );
  }
}

export async function populateEmergency(emergencyId) {
  return Emergency.findById(emergencyId)
    .populate('patientId', 'name phone email location')
    .populate('assignedDoctorId', 'name phone email specialization registrationNo location')
    .populate('currentAlertedDoctorId', 'name phone specialization location');
}

/**
 * Route an emergency to the next nearest online verified doctor,
 * or transition to fallback_108 if no eligible doctors remain.
 */
export async function routeToNextDoctorOrFallback(
  emergencyId,
  { isEscalation = false, actorRole = 'system', actorName = 'TeleCure Escalation Engine' } = {}
) {
  const emergency = await Emergency.findById(emergencyId);
  if (!emergency) return null;
  if (
    ['accepted', 'in_consultation', 'resolved', 'cancelled', 'fallback_108'].includes(
      emergency.status
    )
  ) {
    return populateEmergency(emergencyId);
  }

  const candidate = await findNearestEligibleDoctor(
    emergency.location.lat,
    emergency.location.lng,
    emergency.alertedDoctorIds
  );

  if (candidate) {
    const { item: doctor, distanceKm } = candidate;
    const expiresAt = new Date(Date.now() + ESCALATION_TIMEOUT_MS);
    const nextStatus = isEscalation ? 'escalated' : 'alerted';

    const updated = await Emergency.findOneAndUpdate(
      {
        _id: emergency._id,
        assignedDoctorId: null,
        status: { $in: ['pending', 'alerted', 'escalated'] }
      },
      {
        $set: {
          status: nextStatus,
          currentAlertedDoctorId: doctor._id,
          alertExpiresAt: expiresAt
        },
        $addToSet: { alertedDoctorIds: doctor._id },
        $push: {
          auditTimeline: {
            event: isEscalation ? 'ESCALATED' : 'ALERTED',
            actorRole,
            actorName,
            note: `${isEscalation ? 'Escalated' : 'Alerted'} Dr. ${doctor.name} (${distanceKm} km away). 20s response window started.`,
            timestamp: new Date()
          }
        }
      },
      { new: true }
    );

    if (!updated) return populateEmergency(emergency._id);

    const populated = await populateEmergency(updated._id);

    emitToUser(doctor._id, 'emergency:alert', {
      emergency: populated,
      distanceKm,
      alertExpiresAt: expiresAt
    });
    broadcastEmergencyUpdate(populated);
    return populated;
  }

  // No online verified doctors left -> 108 Fallback
  const fallback = await Emergency.findOneAndUpdate(
    {
      _id: emergency._id,
      assignedDoctorId: null,
      status: { $in: ['pending', 'alerted', 'escalated'] }
    },
    {
      $set: {
        status: 'fallback_108',
        currentAlertedDoctorId: null,
        alertExpiresAt: null
      },
      $push: {
        auditTimeline: {
          event: 'FALLBACK_108',
          actorRole,
          actorName,
          note: 'No online verified doctors available. Activated 108 Emergency Fallback and First-Aid guidance.',
          timestamp: new Date()
        }
      }
    },
    { new: true }
  );

  if (!fallback) return populateEmergency(emergency._id);

  const populated = await populateEmergency(fallback._id);
  emitToRole('admin', 'emergency:fallback_108', { emergency: populated });
  if (populated?.patientId) {
    emitToUser(populated.patientId._id || populated.patientId, 'emergency:fallback_108', {
      emergency: populated
    });
  }
  if (populated?.createdById) {
    emitToUser(populated.createdById._id || populated.createdById, 'emergency:fallback_108', {
      emergency: populated
    });
  }
  emitToEmergency(populated?._id, 'emergency:fallback_108', { emergency: populated });
  broadcastEmergencyUpdate(populated);
  return populated;
}

/**
 * Shared creator used by web SOS, assisted worker SOS, SMS simulator, and missed-call simulator.
 */
export async function createEmergencyPipeline({
  patientId = null,
  createdById = null,
  createdByRole = 'patient',
  actorName = 'Patient',
  assistedPatientInfo = { name: '', phone: '', village: '' },
  symptoms,
  symptomTags = [],
  requestedUrgency = 'moderate',
  source = 'web',
  location
}) {
  const triage = evaluateTriage({ symptoms, symptomTags, requestedUrgency });

  const initialTimeline = [
    {
      event: 'CREATED',
      actorRole: createdByRole,
      actorName,
      note: `SOS submitted via ${source.toUpperCase()} (${triage.urgency.toUpperCase()}). ${triage.triageReason}`,
      timestamp: new Date()
    }
  ];

  const emergency = await Emergency.create({
    patientId,
    createdById,
    createdByRole,
    assistedPatientInfo,
    symptoms,
    symptomTags,
    urgency: triage.urgency,
    triageReason: triage.triageReason,
    source,
    location: {
      lat: Number(location.lat),
      lng: Number(location.lng),
      address: location.address || 'Rural Karnataka'
    },
    status: 'pending',
    auditTimeline: initialTimeline
  });

  return routeToNextDoctorOrFallback(emergency._id, {
    isEscalation: false,
    actorRole: 'system',
    actorName: 'TeleCure Triage & Matcher'
  });
}

/**
 * DB-backed escalation sweep running every 3 seconds (survives restarts, no lost setTimeout).
 */
export async function runEscalationSweepOnce() {
  const now = new Date();
  const expiredCases = await Emergency.find({
    status: { $in: ['alerted', 'escalated'] },
    assignedDoctorId: null,
    alertExpiresAt: { $lte: now }
  }).select('_id currentAlertedDoctorId alertExpiresAt');

  for (const item of expiredCases) {
    // Atomically consume this expired window so no duplicate timeout entry can occur
    const claimedTimeout = await Emergency.findOneAndUpdate(
      {
        _id: item._id,
        status: { $in: ['alerted', 'escalated'] },
        assignedDoctorId: null,
        alertExpiresAt: { $lte: now }
      },
      {
        $set: { alertExpiresAt: null },
        $push: {
          auditTimeline: {
            event: 'ALERT_TIMEOUT',
            actorRole: 'system',
            actorName: 'Escalation Sweep',
            note: item.currentAlertedDoctorId
              ? `Doctor (${item.currentAlertedDoctorId}) did not respond within 20s window.`
              : 'Alert response window expired.',
            timestamp: new Date()
          }
        }
      },
      { new: true }
    );

    if (claimedTimeout) {
      await routeToNextDoctorOrFallback(claimedTimeout._id, {
        isEscalation: true,
        actorRole: 'system',
        actorName: 'Escalation Sweep'
      });
    }
  }
}

export function startEscalationSweep() {
  if (sweepIntervalHandle) return;
  sweepIntervalHandle = setInterval(async () => {
    if (isSweeping) return;
    isSweeping = true;
    try {
      await runEscalationSweepOnce();
    } catch (err) {
      console.error('Escalation sweep error:', err.message);
    } finally {
      isSweeping = false;
    }
  }, ESCALATION_SWEEP_MS);
  console.log(`Escalation sweep active (every ${ESCALATION_SWEEP_MS}ms, timeout ${ESCALATION_TIMEOUT_MS}ms)`);
}
