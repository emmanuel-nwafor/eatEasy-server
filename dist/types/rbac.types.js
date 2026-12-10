"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SystemPermission = void 0;
var SystemPermission;
(function (SystemPermission) {
    // Wildcard for Super Admins
    SystemPermission["WILDCARD"] = "*";
    // Users & Customers
    SystemPermission["USERS_READ"] = "users:read";
    SystemPermission["USERS_WRITE"] = "users:write";
    SystemPermission["USERS_BLOCK"] = "users:block";
    // Orders & Kitchen Operations
    SystemPermission["ORDERS_READ"] = "orders:read";
    SystemPermission["ORDERS_UPDATE"] = "orders:update";
    SystemPermission["ORDERS_CANCEL"] = "orders:cancel";
    SystemPermission["ORDERS_REASSIGN"] = "orders:reassign";
    // Restaurants & Menus
    SystemPermission["RESTAURANTS_READ"] = "restaurants:read";
    SystemPermission["RESTAURANTS_WRITE"] = "restaurants:write";
    SystemPermission["RESTAURANTS_VERIFY"] = "restaurants:verify";
    // Rider Fleet
    SystemPermission["RIDERS_READ"] = "riders:read";
    SystemPermission["RIDERS_WRITE"] = "riders:write";
    SystemPermission["RIDERS_VERIFY"] = "riders:verify";
    SystemPermission["RIDERS_PAYOUT"] = "riders:payout";
    // Finances & Wallets
    SystemPermission["FINANCE_READ"] = "finance:read";
    SystemPermission["FINANCE_ADJUST"] = "finance:adjust";
    SystemPermission["FINANCE_PAYOUT"] = "finance:payout";
    // Marketing, Promos & Discounts
    SystemPermission["PROMOS_MANAGE"] = "promos:manage";
    // Reviews & Moderation
    SystemPermission["REVIEWS_MANAGE"] = "reviews:manage";
    // Platform Configuration & Settings
    SystemPermission["SETTINGS_MANAGE"] = "settings:manage";
    // Role-Based Access Control (RBAC) Management
    SystemPermission["ROLES_MANAGE"] = "roles:manage";
    // Analytics & Audit Trail
    SystemPermission["ANALYTICS_READ"] = "analytics:read";
    SystemPermission["AUDIT_READ"] = "audit:read";
})(SystemPermission || (exports.SystemPermission = SystemPermission = {}));
//# sourceMappingURL=rbac.types.js.map