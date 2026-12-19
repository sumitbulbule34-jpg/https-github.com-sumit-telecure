import express from 'express';
import { authenticate, requireRole } from '../middleware/auth.js';
import { createEmergencyPipeline } from '../services/emergencyPipeline.js';

const router = express.Router();

const KARNATAKA_PRESETS = {
  yelahanka: { lat: 13.1007, lng: 77.5963, address: 'Yelahanka, Bengaluru Rural' },
  devanahalli: { lat: 13.2473, lng: 77.7131, address: 'Devanahalli, Bengaluru Rural' },
  doddaballapura: { lat: 13.2927, lng: 77.5389, address: 'Doddaballapura, Bengaluru Rural' }
};

function parseSmsPayload(rawMessage = '') {
  const trimmed = String(rawMessage).trim();
  // Match pattern: SOS <lat> <lng> <symptoms...>
  const coordRegex = /^(?:SOS\s+)?(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(.+)$/i;
  const match = trimmed.match(coordRegex);

  if (match) {
    const lat = parseFloat(match[1]);
    const lng = parseFloat(match[2]);
    const symptoms = match[3].trim();
    if (!Number.isNaN(lat) && !Number.isNaN(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return {
        lat,
        lng,
        address: `SMS GPS (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
        symptoms
      };
    }
  }

  // Fallback if SMS contains preset village name or plain symptom text
  const lower = trimmed.toLowerCase();
  let preset = KARNATAKA_PRESETS.yelahanka;
  if (lower.includes('devanahalli')) preset = KARNATAKA_PRESETS.devanahalli;
  else if (lower.includes('doddaballapura')) preset = KARNATAKA_PRESETS.doddaballapura;

  const cleaned = trimmed.replace(/^SOS\s+/i, '').trim() || 'Urgent SMS medical request';
  return {
    lat: preset.lat,
    lng: preset.lng,
    address: `${preset.address} (SMS Fallback Coords)`,
    symptoms: cleaned
  };
}

router.post('/sms', authenticate, requireRole('worker', 'admin'), async (req, res) => {
  try {
    const { phone = '+91-9845000000', message, patientName = 'SMS Caller', village = '' } = req.body;
    if (!message || !String(message).trim()) {
      return res.status(400).json({ message: 'SMS message body is required (e.g., SOS 13.112 77.601 CHEST PAIN)' });
    }

    const parsed = parseSmsPayload(message);

    const emergency = await createEmergencyPipeline({
      createdById: req.user._id,
      createdByRole: req.user.role,
      actorName: `${req.user.name} (SMS Gateway)`,
      assistedPatientInfo: {
        name: patientName,
        phone,
        village: village || 'SMS Rural Relay'
      },
      symptoms: parsed.symptoms,
      symptomTags: ['sms-gateway'],
      requestedUrgency: 'high',
      source: 'sms',
      location: {
        lat: parsed.lat,
        lng: parsed.lng,
        address: parsed.address
      }
    });

    return res.status(201).json({
      message: 'SMS emergency parsed and dispatched',
      parsed,
      emergency
    });
  } catch (err) {
    console.error('SMS simulate error:', err);
    return res.status(500).json({ message: 'Failed to simulate SMS emergency' });
  }
});

router.post('/missed-call', authenticate, requireRole('worker', 'admin'), async (req, res) => {
  try {
    const {
      phone = '+91-9900112233',
      patientName = 'Missed-Call Caller',
      village = 'Devanahalli',
      lat,
      lng,
      notes = 'Missed call SOS alert — patient unable to speak or low balance'
    } = req.body;

    const presetKey = String(village || '').toLowerCase();
    const preset = KARNATAKA_PRESETS[presetKey] || KARNATAKA_PRESETS.devanahalli;

    const finalLat = typeof lat === 'number' ? lat : preset.lat;
    const finalLng = typeof lng === 'number' ? lng : preset.lng;

    const emergency = await createEmergencyPipeline({
      createdById: req.user._id,
      createdByRole: req.user.role,
      actorName: `${req.user.name} (Missed-Call IVR)`,
      assistedPatientInfo: {
        name: patientName,
        phone,
        village: village || preset.address
      },
      symptoms: notes,
      symptomTags: ['missed-call'],
      requestedUrgency: 'high',
      source: 'missed_call',
      location: {
        lat: finalLat,
        lng: finalLng,
        address: `${village || preset.address} (Missed-Call Beacon)`
      }
    });

    return res.status(201).json({
      message: 'Missed-call emergency beacon created and dispatched',
      emergency
    });
  } catch (err) {
    console.error('Missed-call simulate error:', err);
    return res.status(500).json({ message: 'Failed to simulate missed-call emergency' });
  }
});

export default router;
