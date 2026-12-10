import rateLimit from 'express-rate-limit';
import { Request, Response, NextFunction } from 'express';
import { ApiError } from '../utils/api-error';

const defaultHandler = (message: string) => {
  return (req: Request, res: Response, next: NextFunction) => {
    next(ApiError.tooManyRequests(message));
  };
};

/**
 * General API Limiter: 120 requests per minute
 */
export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: defaultHandler('Too many requests from this IP, please try again after a minute.'),
});

/**
 * Strict Auth Limiter: 5 attempts per 15 minutes
 * Protects login, registration, and OAuth endpoints against credential stuffing and brute force
 */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: defaultHandler('Too many authentication attempts. Please try again after 15 minutes.'),
});

/**
 * OTP Request Limiter: Maximum 5 requests per 10 minutes
 * Enforces strict quota on SMS/Email verification codes to prevent abuse and toll fraud
 */
export const otpRequestLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: defaultHandler('Too many OTP requests. Maximum 5 requests per 10 minutes allowed. Please try again later.'),
});

/**
 * Wallet Financial Transactions Limiter: 10 operations per minute
 * Prevents race-condition hammering on wallet ledgers
 */
export const walletLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: defaultHandler('Too many wallet operations. Please wait a moment before trying again.'),
});
