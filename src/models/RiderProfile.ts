import mongoose, { Schema } from 'mongoose';
import { IRiderProfile } from '../types';

const RiderProfileSchema = new Schema<IRiderProfile>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    vehicleType: { type: String, default: 'MOTORCYCLE' },
    vehiclePlate: { type: String, default: '' },
    isAvailable: { type: Boolean, default: true, index: true },
    activeOrderId: { type: Schema.Types.ObjectId, ref: 'Order' },
    currentLocation: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], default: [0, 0] },
    },
    rating: { type: Number, default: 5.0 },
    ratingCount: { type: Number, default: 0 },
    totalDeliveries: { type: Number, default: 0 },
  },
  {
    timestamps: true,
  }
);

RiderProfileSchema.index({ currentLocation: '2dsphere' });

export const RiderProfile = mongoose.model<IRiderProfile>('RiderProfile', RiderProfileSchema);
