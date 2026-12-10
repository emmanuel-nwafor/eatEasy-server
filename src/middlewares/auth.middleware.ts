import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/env';
import { redisService } from '../services/redis.service';
import { ApiError } from '../utils/api-error';
import { IJwtPayload, UserRole } from '../types';

declare global {
  namespace Express {
    interface Request {
      user?: IJwtPayload;
      token?: string;
    }
  }
}

export const authenticate = async (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(ApiError.unauthorized('Authentication token is missing'));
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, config.jwt.secret) as IJwtPayload;

    // 1. Real-time Token Revocation Check (Blacklisted upon logout)
    const isRevoked = await redisService.isTokenBlacklisted(token);
    if (isRevoked) {
      return next(ApiError.unauthorized('Authentication session has been revoked. Please log in again.'));
    }

    // 2. Real-time Account Suspension Check
    const isSuspended = await redisService.isUserBlockedInCache(decoded.userId);
    if (isSuspended) {
      return next(ApiError.forbidden('Your account has been suspended by administration.'));
    }

    req.user = decoded;
    req.token = token;
    next();
  } catch (err: any) {
    if (err.name === 'TokenExpiredError') {
      return next(ApiError.unauthorized('Authentication token has expired'));
    }
    return next(ApiError.unauthorized('Invalid authentication token'));
  }
};

export const authorize = (...allowedRoles: UserRole[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        ApiError.forbidden(`Access restricted to: ${allowedRoles.join(', ')}`)
      );
    }

    next();
  };
};
