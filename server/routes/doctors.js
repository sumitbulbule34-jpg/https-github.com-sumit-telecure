import express from 'express';
import User from '../models/User.js';
import Emergency from '../models/Emergency.js';
import { authenticate, requireVerifiedDoctor } from '../middleware/auth.js';
import { haversineKm } from '../utils/haversine.js';
import { emitToRole } from '../services/socketRegistry.js';

const router = express.Router();

router.post('/status', authenticate, requireVerifiedDoctor, async (req, res) => {
  try {
    const { isOnline, location } = req.body;
    const update = {
      isOnline: Boolean(isOnline),
      lastSeen: new Date()
    };
    if (location && typeof location.lat === 'number' && typeof location.lng === 'number') {
      update.location = {
        lat: location.lat,
        lng: location.lng,
        address: location.address || req.user.location?.address || 'Rural Karnataka'
      };
    }

    const updated = await User.findByIdAndUpdate(req.user._id, update, { new: true }).select(
      '-passwordHash'
    );

    emitToRole('admin', 'doctor:presence', {
      doctorId: updated._id.toString(),
      isOnline: updated.isOnline,
      lastSeen: updated.lastSeen
    });

    return res.json({ user: updated });
  } catch (err) {
    console.error('Doctor status error:', err);
    return res.status(500).json({ message: 'Failed to update doctor status' });
  }
});

router.get('/alerts', authenticate, requireVerifiedDoctor, async (req, res) => {
  try {
    const activeAlerts = await Emergency.find({
      currentAlertedDoctorId: req.user._id,
      assignedDoctorId: null,
      status: { $in: ['alerted', 'escalated'] }
    })
      .populate('patientId', 'name phone email location')
      .sort({ createdAt: -1 });

    const enrichedAlerts = activeAlerts.map((em) => {
      const obj = em.toObject();
      obj.distanceKm = haversineKm(
        req.user.location?.lat,
        req.user.location?.lng,
        em.location?.lat,
        em.location?.lng
      );
      return obj;
    });

    const assignedCases = await Emergency.find({
      assignedDoctorId: req.user._id
    })
      .populate('patientId', 'name phone email location')
      .sort({ createdAt: -1 });

    return res.json({ alerts: enrichedAlerts, assignedCases });
  } catch (err) {
    console.error('Doctor alerts error:', err);
    return res.status(500).json({ message: 'Failed to load doctor alerts' });
  }
});

export default router;
