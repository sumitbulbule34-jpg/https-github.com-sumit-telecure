import express from 'express';
import bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import User from '../models/User.js';
import { authenticate, signToken } from '../middleware/auth.js';

const router = express.Router();
const googleClient = new OAuth2Client();

const GOOGLE_PATIENT_ONLY_MESSAGE =
  'Google Sign-In is only available for patient accounts. Use email and password to sign in to staff or doctor accounts.';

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

    const valid = user.passwordHash && (await bcrypt.compare(password, user.passwordHash));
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

router.post('/google', async (req, res) => {
  const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim();
  if (!googleClientId) {
    return res.status(503).json({
      message: 'Google Sign-In is not configured. Set GOOGLE_CLIENT_ID on the server.'
    });
  }

  const { credential } = req.body || {};
  if (typeof credential !== 'string' || !credential.trim()) {
    return res.status(401).json({ message: 'A valid Google credential is required.' });
  }

  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: googleClientId
    });
    payload = ticket.getPayload();
  } catch {
    return res.status(401).json({ message: 'Google credential is invalid or expired.' });
  }

  if (
    typeof payload?.sub !== 'string' ||
    typeof payload.email !== 'string' ||
    payload.email_verified !== true
  ) {
    return res.status(401).json({
      message: 'Google credential must include a verified email address.'
    });
  }

  const email = payload.email.toLowerCase().trim();

  try {
    let user = await User.findOne({ email });
    if (user) {
      if (user.role !== 'patient') {
        return res.status(403).json({ message: GOOGLE_PATIENT_ONLY_MESSAGE });
      }

      user.lastSeen = new Date();
      await user.save();
      const token = signToken(user);
      return res.json({ token, user: sanitizeUser(user) });
    }

    const name =
      (typeof payload.name === 'string' && payload.name.trim()) ||
      [payload.given_name, payload.family_name]
        .filter((part) => typeof part === 'string')
        .join(' ')
        .trim() ||
      email.split('@')[0];

    let responseStatus = 201;
    try {
      user = await User.create({
        name,
        email,
        role: 'patient',
        authProvider: 'google',
        googleId: payload.sub,
        lastSeen: new Date()
      });
    } catch (err) {
      if (err.code !== 11000) throw err;
      user = await User.findOne({ email });
      if (!user) throw err;
      if (user.role !== 'patient') {
        return res.status(403).json({ message: GOOGLE_PATIENT_ONLY_MESSAGE });
      }
      user.lastSeen = new Date();
      await user.save();
      responseStatus = 200;
    }

    const token = signToken(user);
    return res.status(responseStatus).json({ token, user: sanitizeUser(user) });
  } catch (err) {
    console.error('Google login error:', err);
    return res.status(500).json({ message: 'Google Sign-In failed' });
  }
});

router.get('/me', authenticate, async (req, res) => {
  return res.json({ user: sanitizeUser(req.user) });
});

export default router;
