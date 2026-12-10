import mongoose, { Schema } from 'mongoose';
import { IReview } from '../types';

const ReviewSchema = new Schema<IReview>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, unique: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    restaurantId: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
    riderId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    restaurantRating: { type: Number, required: true, min: 1, max: 5 },
    restaurantReview: { type: String, trim: true },
    riderRating: { type: Number, min: 1, max: 5 },
    riderReview: { type: String, trim: true },
    vendorReply: { type: String, trim: true },
    vendorRepliedAt: { type: Date },
  },
  {
    timestamps: true,
  }
);

ReviewSchema.index({ restaurantId: 1, createdAt: -1 });
ReviewSchema.index({ riderId: 1, createdAt: -1 });

export const Review = mongoose.model<IReview>('Review', ReviewSchema);
