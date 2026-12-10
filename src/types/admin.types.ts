import { OrderStatus, UserRole } from './common.types';
import { IUser } from './user.types';
import { IOrder } from './order.types';
import { IRestaurant } from './restaurant.types';

export interface IDashboardMetrics {
  revenue: {
    totalVolume: number;
    platformCommission: number;
    deliveryFees: number;
  };
  orders: {
    total: number;
    delivered: number;
    cancelled: number;
    pending: number;
    scheduled: number;
    inProgress: number;
  };
  users: {
    total: number;
    customers: number;
    restaurants: number;
    riders: number;
  };
  finances: {
    totalWalletBalances: number;
  };
}

export interface IAdminUserFilter {
  role?: UserRole;
  search?: string;
  isVerified?: boolean;
  isBlocked?: boolean;
  page?: number;
  limit?: number;
}

export interface IAdminOrderFilter {
  status?: OrderStatus;
  restaurantId?: string;
  riderId?: string;
  isGift?: boolean;
  isScheduled?: boolean;
  page?: number;
  limit?: number;
}

export interface IManualWalletAdjustmentInput {
  userId: string;
  amount: number;
  reason: string;
  type: 'CREDIT' | 'DEBIT';
}

export interface IRiderLiveLocationItem {
  riderId: string;
  name: string;
  phone?: string;
  vehicleType: string;
  vehiclePlate: string;
  isAvailable: boolean;
  coordinates: [number, number];
  isOnline: boolean;
  activeOrderId?: string;
}

export interface IAdminReviewVerificationInput {
  userId: string;
  approved: boolean;
  rejectionReason?: string;
}

export interface IAdminRevenuePoint {
  date: string;
  gmv: number;
  commission: number;
  deliveryFees: number;
  orders: number;
}

export interface IAdminRevenueAnalytics {
  interval: 'daily' | 'weekly' | 'monthly';
  startDate: Date;
  endDate: Date;
  summary: {
    totalGmv: number;
    totalCommission: number;
    totalDeliveryFees: number;
    totalOrders: number;
    growthPercentage: number;
  };
  timeSeries: IAdminRevenuePoint[];
}

export interface IVendorPerformanceItem {
  restaurantId: string;
  name: string;
  ownerName: string;
  ownerEmail: string;
  totalOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  gmv: number;
  commissionPaid: number;
  rating: number;
  ratingCount: number;
  isOpen: boolean;
}

export interface IRiderPerformanceItem {
  riderId: string;
  name: string;
  phone?: string;
  vehicleType: string;
  vehiclePlate: string;
  completedDeliveries: number;
  totalEarnings: number;
  rating: number;
  totalDeliveries: number;
  isAvailable: boolean;
  isOnline: boolean;
}

export interface IReferralSettings {
  isActive: boolean;
  rewardAmount: number; // in Kobo, e.g. 10000 = ₦100.00
  threshold: number; // e.g. 5 invited friends
  milestoneTrigger: 'FIRST_ORDER' | 'REGISTRATION';
}

export interface IPlatformSettings {
  platformCommissionPercent: number; // default 15
  serviceFeePercent: number; // default 5
  minWithdrawalThreshold: number; // in Kobo, e.g. 200000
  orderTimeoutMinutes: number; // default 10
  maintenanceMode: boolean;
  supportPhone?: string;
  supportEmail?: string;
  referralProgram: IReferralSettings;
  updatedAt?: Date;
  updatedBy?: string;
}

export interface IUpdatePlatformSettingsInput {
  platformCommissionPercent?: number;
  serviceFeePercent?: number;
  minWithdrawalThreshold?: number;
  orderTimeoutMinutes?: number;
  maintenanceMode?: boolean;
  supportPhone?: string;
  supportEmail?: string;
  referralProgram?: Partial<IReferralSettings>;
}

