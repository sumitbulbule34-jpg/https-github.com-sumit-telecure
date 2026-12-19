import mongoose from 'mongoose';

const ambulanceDispatchSchema = new mongoose.Schema({
  emergencyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Emergency', default: null },
  vehicleNumber: { type: String, required: true, unique: true },
  driverName: { type: String, required: true },
  driverPhone: { type: String, required: true },
  baseLocationName: { type: String, default: 'Bengaluru Rural Base' },
  status: {
    type: String,
    enum: ['available', 'requested', 'en_route', 'arrived'],
    default: 'available'
  },
  currentLocation: {
    lat: { type: Number, required: true },
    lng: { type: Number, required: true }
  },
  updatedAt: { type: Date, default: Date.now }
});

export default mongoose.model('AmbulanceDispatch', ambulanceDispatchSchema);
