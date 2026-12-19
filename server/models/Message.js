import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema({
  emergencyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Emergency',
    required: true,
    index: true
  },
  senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  senderName: { type: String, default: 'Clinician' },
  senderRole: {
    type: String,
    enum: ['patient', 'doctor', 'worker', 'admin', 'system'],
    required: true
  },
  text: { type: String, required: true },
  isFirstAidCard: { type: Boolean, default: false },
  firstAidTitle: { type: String, default: '' },
  timestamp: { type: Date, default: Date.now }
});

export default mongoose.model('Message', messageSchema);
