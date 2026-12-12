import crypto from 'crypto';
import { EmailService, emailService } from './email.service';
import { RedisService, redisService } from './redis.service';
import { UserRepository, userRepository } from '../repositories/user.repository';
import { ApiError } from '../utils/api-error';
import {
  ISendOtpInput,
  IVerifyOtpInput,
  IOtpVerificationResponse,
  IOtpRecord,
  OtpPurpose,
} from '../types';

export interface IOtpService {
  sendOtp(input: ISendOtpInput): Promise<{ message: string; destination: string; expiresInSeconds: number; devCode?: string }>;
  verifyOtp(input: IVerifyOtpInput): Promise<IOtpVerificationResponse>;
}

export class OtpService implements IOtpService {
  private readonly OTP_EXPIRY_SECONDS = 300; // 5 minutes
  private readonly MAX_REQUESTS_PER_WINDOW = 5; // 5 requests per 10 minutes
  private readonly RATE_WINDOW_SECONDS = 600; // 10 minutes
  private readonly MAX_VERIFY_ATTEMPTS = 5;

  constructor(
    private readonly redisSvc: RedisService = redisService,
    private readonly userRepo: UserRepository = userRepository,
    private readonly mailer: EmailService = emailService
  ) {}

  public async sendOtp(
    input: ISendOtpInput
  ): Promise<{ message: string; destination: string; expiresInSeconds: number; devCode?: string }> {
    const destination = input.destination.toLowerCase().trim();

    // 1. Sliding window rate limit: max 5 requests per 10 minutes per destination
    const rateLimitKey = `otp:rate:${destination}`;
    const requestCount = await this.redisSvc.incrementRateCounter(
      rateLimitKey,
      this.RATE_WINDOW_SECONDS
    );

    if (requestCount > this.MAX_REQUESTS_PER_WINDOW) {
      throw ApiError.tooManyRequests(
        `Too many OTP requests. Maximum ${this.MAX_REQUESTS_PER_WINDOW} requests per 10 minutes allowed. Please try again later.`
      );
    }

    // 2. Generate cryptographically strong 6-digit numeric OTP
    const code = crypto.randomInt(100000, 999999).toString();

    const otpDataKey = `otp:data:${destination}`;
    const record: IOtpRecord = {
      code,
      attempts: 0,
      maxAttempts: this.MAX_VERIFY_ATTEMPTS,
      purpose: input.purpose,
      createdAt: Date.now(),
      expiresAt: Date.now() + this.OTP_EXPIRY_SECONDS * 1000,
    };

    await this.redisSvc.setJson(otpDataKey, record, this.OTP_EXPIRY_SECONDS);

    // Email destinations are delivered through Brevo. Phone destinations keep
    // the existing SMS path.
    const isEmail = destination.includes('@');
    if (isEmail) {
      try {
        await this.mailer.sendOtp({
          to: destination,
          code,
          purpose: input.purpose,
          expiresInMinutes: Math.round(this.OTP_EXPIRY_SECONDS / 60),
        });
      } catch (error: any) {
        console.error('[Email] OTP delivery failed:', error?.message);
        throw ApiError.internal('Unable to send the verification email. Please try again.');
      }
    }

    // In non-production, log and return dev code for automated/sandbox testing
    const isDev = process.env.NODE_ENV !== 'production';
    if (isDev) {
      console.log(`[OTP DISPATCH] Destination: ${destination} | Purpose: ${input.purpose} | Code: ${code}`);
    }

    return {
      message: `OTP sent successfully to ${destination}`,
      destination,
      expiresInSeconds: this.OTP_EXPIRY_SECONDS,
      devCode: isDev ? code : undefined,
    };
  }

  public async verifyOtp(input: IVerifyOtpInput): Promise<IOtpVerificationResponse> {
    const destination = input.destination.toLowerCase().trim();
    const otpDataKey = `otp:data:${destination}`;

    const record = await this.redisSvc.getJson<IOtpRecord>(otpDataKey);
    if (!record) {
      throw ApiError.badRequest('OTP code has expired or was never requested');
    }

    // 1. Check purpose match
    if (record.purpose !== input.purpose) {
      throw ApiError.badRequest(`OTP code was issued for ${record.purpose}, not ${input.purpose}`);
    }

    // 2. Increment and check verification attempt limit
    record.attempts += 1;
    if (record.attempts > record.maxAttempts) {
      // Invalidate code immediately upon exceeding max attempts to halt brute force
      await this.redisSvc.del(otpDataKey);
      throw ApiError.badRequest('Maximum verification attempts exceeded. This OTP has been invalidated. Please request a new code.');
    }

    // 3. Constant-time secure string comparison
    const expectedBuffer = Buffer.from(record.code);
    const providedBuffer = Buffer.from(input.code);

    let isMatch = false;
    if (expectedBuffer.length === providedBuffer.length) {
      isMatch = crypto.timingSafeEqual(expectedBuffer, providedBuffer);
    }

    if (!isMatch) {
      const remaining = record.maxAttempts - record.attempts;
      const ttlRemaining = Math.max(1, Math.floor((record.expiresAt - Date.now()) / 1000));
      await this.redisSvc.setJson(otpDataKey, record, ttlRemaining);
      throw ApiError.badRequest(`Invalid OTP code. ${remaining} attempt(s) remaining.`);
    }

    // 4. Invalidate single-use code immediately upon successful verification
    await this.redisSvc.del(otpDataKey);

    return {
      verified: true,
      message: 'OTP verified successfully',
      destination,
      purpose: input.purpose,
    };
  }
}

export const otpService = new OtpService();
