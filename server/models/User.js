import mongoose from 'mongoose';

const locationSchema = new mongoose.Schema(
  {
    lat: { type: Number, default: 13.1007 },
    lng: { type: Number, default: 77.5963 },
    address: { type: String, default: 'Yelahanka, Bengaluru Rural, Karnataka' }
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    authProvider: { type: String, enum: ['local', 'google'], default: 'local' },
    googleId: { type: String, default: null },
    passwordHash: {
      type: String,
      required: function () {
        return this.authProvider !== 'google';
      }
    },
    role: {
      type: String,
      enum: ['patient', 'doctor', 'worker', 'admin'],
      required: true,
      default: 'patient'
    },
    phone: { type: String, default: '' },
    specialization: { type: String, default: '' },
    registrationNo: { type: String, default: '' },
    isVerified: {
      type: Boolean,
      default: function () {
        return this.role !== 'doctor';
      }
    },
    isOnline: { type: Boolean, default: false },
    lastSeen: { type: Date, default: null },
    location: { type: locationSchema, default: () => ({}) }
  },
  { timestamps: true }
);

userSchema.index({ role: 1, isVerified: 1, isOnline: 1 });

export default mongoose.model('User', userSchema);
