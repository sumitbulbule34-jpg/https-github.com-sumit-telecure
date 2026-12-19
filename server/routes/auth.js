import express from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { authenticate, signToken } from '../middleware/auth.js';

const router = express.Router();

function sanitizeUser(user) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    specialization: user.specialization,
    registrationNo: user.registrationNo,
    isVerified: user.isVerified,
    isOnline: user.isOnline,
    lastSeen: user.lastSeen,
    location: user.location
  };
}

router.post('/register', async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      role = 'patient',
      phone = '',
      specialization = '',
      registrationNo = '',
      location
    } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }
    if (!['patient', 'doctor', 'worker'].includes(role)) {
      return res.status(400).json({ message: 'Invalid role selected for registration' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      passwordHash,
      role,
      phone,
      specialization: role === 'doctor' ? specialization || 'General Medicine' : '',
      registrationNo: role === 'doctor' ? registrationNo || 'KMC-PENDING' : '',
      isVerified: role !== 'doctor',
      isOnline: false,
      location: location && typeof location.lat === 'number' ? location : undefined
    });

    const token = signToken(user);
    return res.status(201).json({ token, user: sanitizeUser(user) });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({ message: 'Registration failed' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    user.lastSeen = new Date();
    await user.save();

    const token = signToken(user);
    return res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ message: 'Login failed' });
  }
});

router.get('/me', authenticate, async (req, res) => {
  return res.json({ user: sanitizeUser(req.user) });
});

export default router;
