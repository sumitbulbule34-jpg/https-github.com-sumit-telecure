import User from '../models/User.js';

let ioInstance = null;

// Map<userIdString, Set<socketId>>
export const doctorSocketMap = new Map();
export const userSocketMap = new Map();
const disconnectTimers = new Map();

const DISCONNECT_GRACE_MS = 5000;

export function setSocketIO(io) {
  ioInstance = io;
}

export function getSocketIO() {
  return ioInstance;
}

export function registerSocketPresence(user, socket) {
  const userId = user._id.toString();

  if (!userSocketMap.has(userId)) {
    userSocketMap.set(userId, new Set());
  }
  userSocketMap.get(userId).add(socket.id);

  socket.join(`user:${userId}`);
  socket.join(`role:${user.role}`);

  if (user.role === 'doctor') {
    if (!doctorSocketMap.has(userId)) {
      doctorSocketMap.set(userId, new Set());
    }
    doctorSocketMap.get(userId).add(socket.id);

    // Cancel any pending offline grace timer if doctor reconnected quickly
    if (disconnectTimers.has(userId)) {
      clearTimeout(disconnectTimers.get(userId));
      disconnectTimers.delete(userId);
    }

    User.findByIdAndUpdate(userId, { lastSeen: new Date() }).catch(() => {});
  }
}

export function handleSocketDisconnect(user, socketId) {
  if (!user) return;
  const userId = user._id.toString();

  const uSockets = userSocketMap.get(userId);
  if (uSockets) {
    uSockets.delete(socketId);
    if (uSockets.size === 0) {
      userSocketMap.delete(userId);
    }
  }

  if (user.role === 'doctor') {
    const dSockets = doctorSocketMap.get(userId);
    if (dSockets) {
      dSockets.delete(socketId);
      if (dSockets.size === 0) {
        doctorSocketMap.delete(userId);
      }
    }

    // Start 5-second grace window before marking disconnected doctor offline
    if (!doctorSocketMap.has(userId) || doctorSocketMap.get(userId).size === 0) {
      if (disconnectTimers.has(userId)) {
        clearTimeout(disconnectTimers.get(userId));
      }
      const timer = setTimeout(async () => {
        disconnectTimers.delete(userId);
        const stillDisconnected =
          !doctorSocketMap.has(userId) || doctorSocketMap.get(userId).size === 0;
        if (stillDisconnected) {
          try {
            const updated = await User.findByIdAndUpdate(
              userId,
              { isOnline: false, lastSeen: new Date() },
              { new: true }
            ).select('-passwordHash');
            if (updated && ioInstance) {
              ioInstance.to('role:admin').emit('doctor:presence', {
                doctorId: userId,
                isOnline: false,
                lastSeen: updated.lastSeen
              });
            }
          } catch (err) {
            console.error('Error marking doctor offline after grace window:', err.message);
          }
        }
      }, DISCONNECT_GRACE_MS);

      disconnectTimers.set(userId, timer);
    }
  }
}

export function emitToUser(userId, event, payload) {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${userId.toString()}`).emit(event, payload);
}

export function emitToRole(role, event, payload) {
  if (!ioInstance || !role) return;
  ioInstance.to(`role:${role}`).emit(event, payload);
}

export function emitToEmergency(emergencyId, event, payload) {
  if (!ioInstance || !emergencyId) return;
  ioInstance.to(`emergency:${emergencyId.toString()}`).emit(event, payload);
}
