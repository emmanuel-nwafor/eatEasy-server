"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requirePermission = void 0;
const rbac_service_1 = require("../services/rbac.service");
const api_error_1 = require("../utils/api-error");
const types_1 = require("../types");
/**
 * Dynamic RBAC Guard: Ensures the authenticated user possesses the specified system permission(s)
 */
const requirePermission = (...requiredPermissions) => {
    return async (req, res, next) => {
        try {
            if (!req.user) {
                return next(api_error_1.ApiError.unauthorized('Authentication required'));
            }
            const { userId, role } = req.user;
            // Access is strictly restricted to administrative staff
            if (role !== types_1.UserRole.ADMIN) {
                return next(api_error_1.ApiError.forbidden('Administrative privileges are required to access this resource'));
            }
            // Check each required permission
            for (const perm of requiredPermissions) {
                const hasAccess = await rbac_service_1.rbacService.hasPermission(userId, role, perm);
                if (!hasAccess) {
                    return next(api_error_1.ApiError.forbidden(`Access denied: Your account lacks the required '${perm}' permission`));
                }
            }
            next();
        }
        catch (err) {
            next(err);
        }
    };
};
exports.requirePermission = requirePermission;
//# sourceMappingURL=rbac.middleware.js.map