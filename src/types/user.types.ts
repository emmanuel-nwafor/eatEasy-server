import { Types, Document } from 'mongoose';
import { IGeoPoint, UserRole } from './common.types';

export interface IAddress {
  label: string;
  street: string;
  city: string;
  state: string;
  postalCode?: string;
  location?: IGeoPoint;
  isDefault?: boolean;
}

export interface IUser extends Document {
  name: string;
  email: string;
  password?: string;
  phone?: string;
  role: UserRole;
  avatar?: string;
  addresses: IAddress[];
  isOnline: boolean;
  isVerified: boolean;
  isBlocked: boolean;
  googleId?: string;
  pushToken?: string;
  transactionPin?: string;
  hasSetPin?: boolean;
  referralCode?: string;
  referredBy?: Types.ObjectId;
  customRoleId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export interface ICreateUserInput {
  name: string;
  email: string;
  password?: string;
  phone?: string;
  role?: UserRole;
  avatar?: string;
  googleId?: string;
  referralCode?: string;
}

export interface IGoogleAuthInput {
  idToken: string;
  role?: UserRole;
}

export interface IGooglePayload {
  email: string;
  name: string;
  picture?: string;
  sub: string;
  email_verified?: boolean;
}

export interface IAuthResponse {
  user: {
    id: Types.ObjectId | string;
    name: string;
    email: string;
    phone?: string;
    role: UserRole;
    avatar?: string;
  };
  token: string;
  refreshToken?: string;
}

export interface IRefreshTokenInput {
  refreshToken: string;
}

export interface IRefreshTokenResponse {
  token: string;
  refreshToken: string;
}

export interface ISetPinInput {
  pin: string;
}

export interface IVerifyPinInput {
  pin: string;
}

export interface IUpdateProfileInput {
  name?: string;
  phone?: string;
  avatar?: string;
}
