import http from 'http';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';

import User from './models/User.js';
import authRoutes from './routes/auth.js';
import emergencyRoutes from './routes/emergencies.js';
import doctorRoutes from './routes/doctors.js';
import simulateRoutes from './routes/simulate.js';
import prescriptionRoutes from './routes/prescriptions.js';
import adminRoutes from './routes/admin.js';
import {
  handleSocketDisconnect,
  registerSocketPresence,
  setSocketIO
} from './services/socketRegistry.js';
import { startEscalationSweep } from './services/emergencyPipeline.js';
import { connectDatabase } from './utils/connectDb.js';

dotenv.config();

const app = express();
const server = http.createServer(app);

const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';
const allowedOrigins = [CLIENT_URL, 'http://localhost:5173', 'http://127.0.0.1:5173'];

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true
  })
);
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    service: 'TeleCure API',
    mongoState: mongoose.connection.readyState,
    timestamp: new Date().toISOString()
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/emergencies', emergencyRoutes);
app.use('/api/doctors', doctorRoutes);
app.use('/api/simulate', simulateRoutes);
app.use('/api/prescriptions', prescriptionRoutes);
app.use('/api/admin', adminRoutes);

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PATCH'],
    credentials: true
  }
});

setSocketIO(io);

io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) {
      return next(new Error('Authentication required'));
    }
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'telecure_dev_secret');
    const user = await User.findById(decoded.id).select('-passwordHash');
    if (!user) {
      return next(new Error('User not found'));
    }
    socket.user = user;
    next();
  } catch (err) {
    next(new Error('Invalid token'));
  }
});

io.on('connection', (socket) => {
  const user = socket.user;
  registerSocketPresence(user, socket);

  socket.on('doctor:heartbeat', async () => {
    if (user.role !== 'doctor') return;
    await User.findByIdAndUpdate(user._id, { lastSeen: new Date() }).catch(() => {});
  });

  socket.on('doctor:online', async (payload = {}) => {
    if (user.role !== 'doctor') return;
    const fresh = await User.findById(user._id);
    if (!fresh || !fresh.isVerified) {
      socket.emit('doctor:error', { message: 'Account not verified by Admin' });
      return;
    }
    const update = { isOnline: true, lastSeen: new Date() };
    if (payload.location && typeof payload.location.lat === 'number') {
      update.location = payload.location;
    }
    await User.findByIdAndUpdate(user._id, update);
    io.to('role:admin').emit('doctor:presence', {
      doctorId: user._id.toString(),
      isOnline: true,
      lastSeen: update.lastSeen
    });
  });

  socket.on('doctor:offline', async () => {
    if (user.role !== 'doctor') return;
    await User.findByIdAndUpdate(user._id, { isOnline: false, lastSeen: new Date() });
    io.to('role:admin').emit('doctor:presence', {
      doctorId: user._id.toString(),
      isOnline: false,
      lastSeen: new Date()
    });
  });

  socket.on('consultation:join', (emergencyId) => {
    if (!emergencyId) return;
    socket.join(`emergency:${emergencyId}`);
  });

  socket.on('consultation:leave', (emergencyId) => {
    if (!emergencyId) return;
    socket.leave(`emergency:${emergencyId}`);
  });

  socket.on('audio:state', ({ emergencyId, active, muted }) => {
    if (!emergencyId) return;
    socket.to(`emergency:${emergencyId}`).emit('audio:state', {
      userId: user._id.toString(),
      role: user.role,
      name: user.name,
      active,
      muted
    });
  });

  socket.on('disconnect', () => {
    handleSocketDisconnect(user, socket.id);
  });
});

const PORT = Number(process.env.PORT) || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/telecure';

connectDatabase(MONGODB_URI)
  .then(() => {
    startEscalationSweep();
    server.listen(PORT, () => {
      console.log(`TeleCure backend running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('MongoDB connection failed:', err.message);
    process.exit(1);
  });
