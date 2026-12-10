import { Types, Document } from 'mongoose';

export enum SystemPermission {
  // Wildcard for Super Admins
  WILDCARD = '*',

  // Users & Customers
  USERS_READ = 'users:read',
  USERS_WRITE = 'users:write',
  USERS_BLOCK = 'users:block',

  // Orders & Kitchen Operations
  ORDERS_READ = 'orders:read',
  ORDERS_UPDATE = 'orders:update',
  ORDERS_CANCEL = 'orders:cancel',
  ORDERS_REASSIGN = 'orders:reassign',

  // Restaurants & Menus
  RESTAURANTS_READ = 'restaurants:read',
  RESTAURANTS_WRITE = 'restaurants:write',
  RESTAURANTS_VERIFY = 'restaurants:verify',

  // Rider Fleet
  RIDERS_READ = 'riders:read',
  RIDERS_WRITE = 'riders:write',
  RIDERS_VERIFY = 'riders:verify',
  RIDERS_PAYOUT = 'riders:payout',

  // Finances & Wallets
  FINANCE_READ = 'finance:read',
  FINANCE_ADJUST = 'finance:adjust',
  FINANCE_PAYOUT = 'finance:payout',

  // Marketing, Promos & Discounts
  PROMOS_MANAGE = 'promos:manage',

  // Reviews & Moderation
  REVIEWS_MANAGE = 'reviews:manage',

  // Platform Configuration & Settings
  SETTINGS_MANAGE = 'settings:manage',

  // Role-Based Access Control (RBAC) Management
  ROLES_MANAGE = 'roles:manage',

  // Analytics & Audit Trail
  ANALYTICS_READ = 'analytics:read',
  AUDIT_READ = 'audit:read',
}

export interface IRole extends Document {
  name: string;
  slug: string;
  description?: string;
  permissions: string[];
  isSystem: boolean; // Protects root roles like super-admin
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export interface ICreateRoleInput {
  name: string;
  slug?: string;
  description?: string;
  permissions: string[];
}

export interface IUpdateRoleInput {
  name?: string;
  description?: string;
  permissions?: string[];
}

export interface IAssignRoleInput {
  userId: string;
  roleId?: string | null; // null or undefined to unassign
}

export interface IPermissionItem {
  key: string;
  name: string;
  description: string;
}

export interface IPermissionCatalogCategory {
  category: string;
  description: string;
  permissions: IPermissionItem[];
}

export interface IRoleWithUserCount {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  permissions: string[];
  isSystem: boolean;
  assignedUsersCount: number;
  createdAt: Date;
  updatedAt: Date;
}
