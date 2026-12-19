import mongoose from 'mongoose';

const auditEntrySchema = new mongoose.Schema(
  {
    event: { type: String, required: true },
    actorRole: { type: String, required: true },
    actorName: { type: String, required: true },
    note: { type: String, default: '' },
    timestamp: { type: Date, default: Date.now }
  },
  { _id: false }
);

const emergencySchema = new mongoose.Schema({
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  createdById: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  createdByRole: {
    type: String,
    enum: ['patient', 'worker', 'admin', 'system'],
    required: true
  },
  assistedPatientInfo: {
    name: { type: String, default: '' },
    phone: { type: String, default: '' },
    village: { type: String, default: '' }
  },
  symptoms: { type: String, required: true, trim: true },
  symptomTags: [{ type: String }],
  urgency: {
    type: String,
    enum: ['critical', 'high', 'moderate'],
    default: 'moderate'
  },
  triageReason: { type: String, default: '' },
  source: {
    type: String,
    enum: ['web', 'sms', 'missed_call'],
    default: 'web'
  },
  location: {
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    address: { type: String, default: 'Rural Karnataka' }
  },
  status: {
    type: String,
    enum: [
      'pending',
      'alerted',
      'escalated',
      'accepted',
      'in_consultation',
      'resolved',
      'cancelled',
      'fallback_108'
    ],
    default: 'pending'
  },
  assignedDoctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  currentAlertedDoctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  alertedDoctorIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  alertExpiresAt: { type: Date, default: null },
  auditTimeline: { type: [auditEntrySchema], default: [] },
  createdAt: { type: Date, default: Date.now },
  acceptedAt: { type: Date, default: null },
  resolvedAt: { type: Date, default: null }
});

emergencySchema.index({ status: 1, alertExpiresAt: 1 });
emergencySchema.index({ createdAt: -1 });

export default mongoose.model('Emergency', emergencySchema);
