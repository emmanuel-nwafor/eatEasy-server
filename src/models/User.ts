import mongoose, { Schema } from 'mongoose';
import { IUser, IAddress, UserRole } from '../types';

const AddressSchema = new Schema<IAddress>(
  {
    label: { type: String, default: 'Home' },
    street: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    postalCode: { type: String },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number],
        default: [0, 0],
      },
    },
    isDefault: { type: Boolean, default: false },
  },
  { _id: true }
);

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    password: { type: String, select: false },
    phone: { type: String, trim: true },
    role: {
      type: String,
      enum: Object.values(UserRole),
      default: UserRole.CUSTOMER,
      index: true,
    },
    avatar: { type: String },
    addresses: [AddressSchema],
    isOnline: { type: Boolean, default: false },
    isVerified: { type: Boolean, default: false },
    isBlocked: { type: Boolean, default: false, index: true },
    googleId: { type: String, sparse: true, index: true },
    pushToken: { type: String },
    transactionPin: { type: String, select: false },
    hasSetPin: { type: Boolean, default: false },
    referralCode: { type: String, uppercase: true, trim: true, sparse: true, index: true },
    referredBy: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    customRoleId: { type: Schema.Types.ObjectId, ref: 'Role', index: true },
  },
  {
    timestamps: true,
  }
);

export const User = mongoose.model<IUser>('User', UserSchema);
