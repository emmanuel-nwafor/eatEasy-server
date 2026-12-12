import { Types, Document } from 'mongoose';
import { IGeoPoint } from './common.types';

export interface IRestaurantAddress {
  street: string;
  city: string;
  state: string;
  postalCode?: string;
  location: IGeoPoint;
}

export interface IRestaurantMenuCategory {
  label: string;
  imageUrl?: string;
}

export interface IRestaurantPayoutAccount {
  _id?: Types.ObjectId;
  bankName: string;
  bankCode?: string;
  accountNumber: string;
  accountName: string;
  isDefault: boolean;
}

export interface IRestaurantOpeningHours {
  open: string;
  close: string;
}

export interface IRestaurant extends Document {
  ownerId: Types.ObjectId;
  name: string;
  description: string;
  logo?: string;
  banner?: string;
  cuisines: string[];
  address: IRestaurantAddress;
  rating: number;
  ratingCount: number;
  isOpen: boolean;
  openingHours: IRestaurantOpeningHours;
  estimatedDeliveryTimeMin: number;
  deliveryFee: number;
  minimumOrder: number;
  isFeatured: boolean;
  menuCategories?: IRestaurantMenuCategory[];
  payoutAccounts?: IRestaurantPayoutAccount[];
  createdAt: Date;
  updatedAt: Date;
}

export interface ISizeVariant {
  id?: string;
  name: string;
  servings?: string;
  price: number;
}

export interface ITopUpOption {
  id?: string;
  name: string;
  description?: string;
  price: number;
  imageUrl?: string;
  category?: 'Proteins' | 'Drinks' | string;
}

export interface ICategorySummary {
  name: string;
  count: number;
  imageUrl?: string;
}

export interface IMenuItem extends Document {
  restaurantId: Types.ObjectId;
  name: string;
  description: string;
  price: number;
  originalPrice?: number;
  image?: string;
  category: string;
  isAvailable: boolean;
  preparationTimeMin: number;
  tags: string[];
  rating?: number;
  reviewsCount?: number;
  isPopular?: boolean;
  isJustForYou?: boolean;
  sizeVariants?: ISizeVariant[];
  topUps?: ITopUpOption[];
  createdAt: Date;
  updatedAt: Date;
}

export interface ICreateRestaurantInput {
  name: string;
  description?: string;
  logo?: string;
  banner?: string;
  cuisines?: string[];
  address: {
    street: string;
    city: string;
    state: string;
    postalCode?: string;
    location?: {
      type: 'Point';
      coordinates: [number, number];
    };
  };
  openingHours?: {
    open: string;
    close: string;
  };
  deliveryFee?: number;
  minimumOrder?: number;
  estimatedDeliveryTimeMin?: number;
}

export interface ICreateMenuItemInput {
  name: string;
  description?: string;
  price: number;
  originalPrice?: number;
  image?: string;
  category: string;
  preparationTimeMin?: number;
  tags?: string[];
  rating?: number;
  reviewsCount?: number;
  isPopular?: boolean;
  isJustForYou?: boolean;
  sizeVariants?: ISizeVariant[];
  topUps?: ITopUpOption[];
}

export interface IRestaurantFilterQuery {
  search?: string;
  cuisine?: string;
  isOpen?: boolean;
  page?: number;
  limit?: number;
}

export interface ITopSellingDish {
  menuItemId: string;
  name: string;
  quantitySold: number;
  totalRevenue: number;
  image?: string;
}

export interface ISalesTimeSeriesPoint {
  date: string;
  revenue: number;
  orderCount: number;
}

export interface IVendorAnalytics {
  period: string;
  startDate: Date;
  endDate: Date;
  totalOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  inProgressOrders: number;
  grossRevenue: number; // in Kobo
  netEarnings: number; // in Kobo (gross - commission)
  platformCommissionPaid: number; // in Kobo
  averageOrderValue: number; // in Kobo
  averagePrepTimeMinutes: number;
  topSellingDishes: ITopSellingDish[];
  salesTimeSeries: ISalesTimeSeriesPoint[];
  statusBreakdown: Record<string, number>;
}

export interface IUpdateRestaurantInput {
  name?: string;
  description?: string;
  logo?: string;
  banner?: string;
  cuisines?: string[];
  address?: {
    street: string;
    city: string;
    state: string;
    postalCode?: string;
    location?: {
      type: 'Point';
      coordinates: [number, number];
    };
  };
  openingHours?: {
    open: string;
    close: string;
  };
  deliveryFee?: number;
  minimumOrder?: number;
  estimatedDeliveryTimeMin?: number;
  isOpen?: boolean;
}

export interface IUpdateMenuItemInput {
  name?: string;
  description?: string;
  price?: number;
  originalPrice?: number;
  image?: string;
  category?: string;
  preparationTimeMin?: number;
  tags?: string[];
  isAvailable?: boolean;
  rating?: number;
  reviewsCount?: number;
  isPopular?: boolean;
  isJustForYou?: boolean;
  sizeVariants?: ISizeVariant[];
  topUps?: ITopUpOption[];
}
