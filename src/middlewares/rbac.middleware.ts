import { Request, Response, NextFunction } from 'express';
import { rbacService } from '../services/rbac.service';
import { ApiError } from '../utils/api-error';
import { UserRole } from '../types';

/**
 * Dynamic RBAC Guard: Ensures the authenticated user possesses the specified system permission(s)
 */
export const requirePermission = (...requiredPermissions: string[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        return next(ApiError.unauthorized('Authentication required'));
      }

      const { userId, role } = req.user;

      // Access is strictly restricted to administrative staff
      if (role !== UserRole.ADMIN) {
        return next(
          ApiError.forbidden('Administrative privileges are required to access this resource')
        );
      }

      // Check each required permission
      for (const perm of requiredPermissions) {
        const hasAccess = await rbacService.hasPermission(userId, role, perm);
        if (!hasAccess) {
          return next(
            ApiError.forbidden(
              `Access denied: Your account lacks the required '${perm}' permission`
            )
          );
        }
      }

      next();
    } catch (err) {
      next(err);
    }
  };
};
