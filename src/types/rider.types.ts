import { Types, Document } from 'mongoose';
import { IGeoPoint } from './common.types';

export interface IRiderProfile extends Document {
  userId: Types.ObjectId;
  vehicleType: string;
  vehiclePlate: string;
  isAvailable: boolean;
  activeOrderId?: Types.ObjectId;
  currentLocation: IGeoPoint;
  rating: number;
  ratingCount: number;
  totalDeliveries: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface IUpdateLocationInput {
  longitude: number;
  latitude: number;
}

export interface IRiderTripItem {
  orderId: string;
  orderNumber: string;
  restaurantName: string;
  restaurantAddress: string;
  deliveryAddress: string;
  deliveryFee: number;
  tip: number;
  totalEarned: number;
  deliveredAt: Date;
}

export interface IRiderEarningsSummary {
  walletBalance: number; // in Kobo
  todayEarnings: number; // in Kobo
  todayDeliveries: number;
  thisWeekEarnings: number; // in Kobo
  thisWeekDeliveries: number;
  totalDeliveries: number;
  rating: number;
  ratingCount: number;
  recentTrips: IRiderTripItem[];
}
