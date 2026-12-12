import mongoose, { Schema } from 'mongoose';
import { IRestaurant } from '../types';

const RestaurantSchema = new Schema<IRestaurant>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, index: true },
    description: { type: String, default: '' },
    logo: { type: String },
    banner: { type: String },
    cuisines: [{ type: String, trim: true }],
    address: {
      street: { type: String, required: true },
      city: { type: String, required: true },
      state: { type: String, required: true },
      postalCode: { type: String },
      location: {
        type: { type: String, enum: ['Point'], default: 'Point' },
        coordinates: { type: [Number], required: true, default: [0, 0] },
      },
    },
    rating: { type: Number, default: 4.5, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0 },
    isOpen: { type: Boolean, default: true, index: true },
    openingHours: {
      open: { type: String, default: '08:00' },
      close: { type: String, default: '22:00' },
    },
    estimatedDeliveryTimeMin: { type: Number, default: 30 },
    deliveryFee: { type: Number, default: 500 },
    minimumOrder: { type: Number, default: 1000 },
    isFeatured: { type: Boolean, default: false },
    menuCategories: [
      {
        label: { type: String, required: true, trim: true },
        imageUrl: { type: String },
      },
    ],
    payoutAccounts: [
      {
        bankName: { type: String, required: true },
        bankCode: { type: String },
        accountNumber: { type: String, required: true },
        accountName: { type: String, required: true },
        isDefault: { type: Boolean, default: false },
      },
    ],
  },
  {
    timestamps: true,
  }
);

RestaurantSchema.index({ 'address.location': '2dsphere' });

export const Restaurant = mongoose.model<IRestaurant>('Restaurant', RestaurantSchema);
