import mongoose, { Schema } from 'mongoose';
import { IMenuItem } from '../types';

const MenuItemSchema = new Schema<IMenuItem>(
  {
    restaurantId: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    price: { type: Number, required: true, min: 0 },
    originalPrice: { type: Number },
    image: { type: String },
    category: { type: String, required: true, trim: true, index: true },
    isAvailable: { type: Boolean, default: true, index: true },
    preparationTimeMin: { type: Number, default: 15 },
    tags: [{ type: String, trim: true }],
    rating: { type: Number, default: 4.5, min: 0, max: 5 },
    reviewsCount: { type: Number, default: 0 },
    isPopular: { type: Boolean, default: false, index: true },
    isJustForYou: { type: Boolean, default: false, index: true },
    sizeVariants: [
      {
        name: { type: String, required: true },
        servings: { type: String, default: '1 Person' },
        price: { type: Number, required: true },
      },
    ],
    topUps: [
      {
        name: { type: String, required: true },
        description: { type: String, default: '' },
        price: { type: Number, required: true },
        imageUrl: { type: String, default: '' },
        category: { type: String, default: 'Proteins' },
      },
    ],
  },
  {
    timestamps: true,
  }
);

MenuItemSchema.index({ restaurantId: 1, category: 1 });

export const MenuItem = mongoose.model<IMenuItem>('MenuItem', MenuItemSchema);
