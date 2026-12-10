export enum OtpPurpose {
  REGISTRATION = 'REGISTRATION',
  LOGIN = 'LOGIN',
  PASSWORD_RESET = 'PASSWORD_RESET',
  PHONE_VERIFICATION = 'PHONE_VERIFICATION',
}

export interface ISendOtpInput {
  destination: string; // Email address or Phone number
  purpose: OtpPurpose;
}

export interface IVerifyOtpInput {
  destination: string;
  code: string;
  purpose: OtpPurpose;
}

export interface IOtpVerificationResponse {
  verified: boolean;
  message: string;
  destination: string;
  purpose: OtpPurpose;
}

export interface IOtpRecord {
  code: string;
  attempts: number;
  maxAttempts: number;
  purpose: OtpPurpose;
  createdAt: number;
  expiresAt: number;
}
