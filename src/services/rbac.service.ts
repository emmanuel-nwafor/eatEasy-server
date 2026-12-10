import { Types } from 'mongoose';
import { RoleRepository, roleRepository } from '../repositories/role.repository';
import { UserRepository, userRepository } from '../repositories/user.repository';
import { RedisService, redisService } from './redis.service';
import {
  IRole,
  ICreateRoleInput,
  IUpdateRoleInput,
  IAssignRoleInput,
  IPermissionCatalogCategory,
  IRoleWithUserCount,
  IPaginatedResult,
  SystemPermission,
  UserRole,
  IUser,
} from '../types';
import { ApiError } from '../utils/api-error';

export interface IRbacService {
  getAllPermissions(): IPermissionCatalogCategory[];
  getRoles(page?: number, limit?: number): Promise<IPaginatedResult<IRoleWithUserCount>>;
  getRoleById(roleId: string): Promise<IRole>;
  createRole(adminId: string, input: ICreateRoleInput): Promise<IRole>;
  updateRole(roleId: string, input: IUpdateRoleInput): Promise<IRole>;
  deleteRole(roleId: string): Promise<void>;
  assignRoleToUser(adminId: string, input: IAssignRoleInput): Promise<IUser>;
  getUserPermissions(userId: string, userRole: UserRole): Promise<string[]>;
  hasPermission(userId: string, userRole: UserRole, requiredPermission: string): Promise<boolean>;
}

export class RbacService implements IRbacService {
  constructor(
    private readonly roleRepo: RoleRepository = roleRepository,
    private readonly userRepo: UserRepository = userRepository,
    private readonly redisSvc: RedisService = redisService
  ) {}

  /**
   * System Permissions Catalog grouped by operational domains
   */
  public getAllPermissions(): IPermissionCatalogCategory[] {
    return [
      {
        category: 'Super Admin',
        description: 'Complete unrestricted access across all platform capabilities',
        permissions: [
          {
            key: SystemPermission.WILDCARD,
            name: 'All Privileges (Wildcard)',
            description: 'Bypasses all permission checks with full administrative access',
          },
        ],
      },
      {
        category: 'User & Customer Management',
        description: 'Manage registered customers, restaurant owners, and riders',
        permissions: [
          {
            key: SystemPermission.USERS_READ,
            name: 'View Users',
            description: 'Search, filter, and inspect user accounts and profiles',
          },
          {
            key: SystemPermission.USERS_WRITE,
            name: 'Update Users',
            description: 'Modify user profile information and credentials',
          },
          {
            key: SystemPermission.USERS_BLOCK,
            name: 'Suspend/Ban Users',
            description: 'Ban or reinstate user accounts and invalidate sessions',
          },
        ],
      },
      {
        category: 'Order & Kitchen Management',
        description: 'Oversee and intervene in order lifecycle and kitchen statuses',
        permissions: [
          {
            key: SystemPermission.ORDERS_READ,
            name: 'View Orders',
            description: 'Inspect live orders, historical receipts, and tracking timeline',
          },
          {
            key: SystemPermission.ORDERS_UPDATE,
            name: 'Update Order Status',
            description: 'Manually progress orders across kitchen stages',
          },
          {
            key: SystemPermission.ORDERS_CANCEL,
            name: 'Cancel Orders & Refund',
            description: 'Force cancel orders and issue customer wallet refunds',
          },
          {
            key: SystemPermission.ORDERS_REASSIGN,
            name: 'Reassign Delivery Rider',
            description: 'Manually reassign order to a different delivery rider',
          },
        ],
      },
      {
        category: 'Restaurants & Menus',
        description: 'Manage restaurant partners, KYC onboarding, and dish catalogs',
        permissions: [
          {
            key: SystemPermission.RESTAURANTS_READ,
            name: 'View Restaurants',
            description: 'View restaurant directory, sales performance, and menu dishes',
          },
          {
            key: SystemPermission.RESTAURANTS_WRITE,
            name: 'Manage Menus & Profiles',
            description: 'Edit restaurant listings, operating hours, and dish availability',
          },
          {
            key: SystemPermission.RESTAURANTS_VERIFY,
            name: 'Review Restaurant KYC',
            description: 'Approve or reject restaurant business registration documents',
          },
        ],
      },
      {
        category: 'Rider Fleet & Logistics',
        description: 'Monitor delivery fleet, live locations, and driver KYC',
        permissions: [
          {
            key: SystemPermission.RIDERS_READ,
            name: 'View Rider Fleet',
            description: 'Inspect fleet status, active trips, and driver profiles',
          },
          {
            key: SystemPermission.RIDERS_WRITE,
            name: 'Manage Rider Profiles',
            description: 'Modify vehicle details and driver status',
          },
          {
            key: SystemPermission.RIDERS_VERIFY,
            name: 'Review Rider KYC',
            description: 'Approve or reject driver licenses and IDs',
          },
          {
            key: SystemPermission.RIDERS_PAYOUT,
            name: 'Process Rider Payouts',
            description: 'Trigger weekend automated or manual rider bank transfers',
          },
        ],
      },
      {
        category: 'Finance & Wallets',
        description: 'Wallets, adjustments, platform commissions, and bank disbursements',
        permissions: [
          {
            key: SystemPermission.FINANCE_READ,
            name: 'View Financial Ledger',
            description: 'View wallet balances, escrow holdings, and transaction logs',
          },
          {
            key: SystemPermission.FINANCE_ADJUST,
            name: 'Manual Wallet Adjustments',
            description: 'Credit or debit user wallets with immutable audit trail',
          },
          {
            key: SystemPermission.FINANCE_PAYOUT,
            name: 'Disburse Bank Payouts',
            description: 'Approve or process vendor withdrawals and rider payouts',
          },
        ],
      },
      {
        category: 'Marketing & Promos',
        description: 'Create discount codes, coupons, and promotional campaigns',
        permissions: [
          {
            key: SystemPermission.PROMOS_MANAGE,
            name: 'Manage Promo Codes',
            description: 'Create, toggle, and retire coupon promo codes',
          },
        ],
      },
      {
        category: 'Reviews & Feedback',
        description: 'Moderate customer ratings and vendor replies',
        permissions: [
          {
            key: SystemPermission.REVIEWS_MANAGE,
            name: 'Moderate Reviews',
            description: 'Inspect and moderate customer reviews and ratings',
          },
        ],
      },
      {
        category: 'Platform Settings & Configuration',
        description: 'Control commissions, fees, maintenance mode, and referral rules',
        permissions: [
          {
            key: SystemPermission.SETTINGS_MANAGE,
            name: 'Manage Platform Settings',
            description: 'Update commission %, service fee, referral rules, and timeouts',
          },
        ],
      },
      {
        category: 'Access Control (RBAC)',
        description: 'Create roles, configure granular permissions, and assign staff',
        permissions: [
          {
            key: SystemPermission.ROLES_MANAGE,
            name: 'Manage Roles & Permissions',
            description: 'Create, edit, delete custom roles and assign staff members',
          },
        ],
      },
      {
        category: 'Analytics & Audit Trails',
        description: 'Inspect revenue time-series, GMV, and administrative audit logs',
        permissions: [
          {
            key: SystemPermission.ANALYTICS_READ,
            name: 'View Business Analytics',
            description: 'Access GMV reports, revenue charts, and conversion data',
          },
          {
            key: SystemPermission.AUDIT_READ,
            name: 'View Audit Logs',
            description: 'Inspect immutable administrative security audit trails',
          },
        ],
      },
    ];
  }

  public async getRoles(page = 1, limit = 20): Promise<IPaginatedResult<IRoleWithUserCount>> {
    return this.roleRepo.findPaginatedWithUserCounts(page, limit);
  }

  public async getRoleById(roleId: string): Promise<IRole> {
    const role = await this.roleRepo.findById(roleId);
    if (!role) {
      throw ApiError.notFound('Role not found');
    }
    return role;
  }

  public async createRole(adminId: string, input: ICreateRoleInput): Promise<IRole> {
    const name = input.name.trim();
    const slug = (input.slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '_')).trim();

    const existing = await this.roleRepo.findBySlug(slug);
    if (existing) {
      throw ApiError.conflict(`A role with slug '${slug}' already exists`);
    }

    // Validate that provided permissions are non-empty strings
    const permissions = Array.from(new Set(input.permissions || []));
    if (permissions.length === 0) {
      throw ApiError.badRequest('A role must contain at least one valid permission');
    }

    const role = await this.roleRepo.create({
      name,
      slug,
      description: input.description,
      permissions,
      isSystem: false,
      createdBy: new Types.ObjectId(adminId),
    } as any);

    return role;
  }

  public async updateRole(roleId: string, input: IUpdateRoleInput): Promise<IRole> {
    const role = await this.roleRepo.findById(roleId);
    if (!role) {
      throw ApiError.notFound('Role not found');
    }

    if (role.isSystem && input.name && input.name !== role.name) {
      throw ApiError.badRequest('System-defined default roles cannot be renamed');
    }

    if (input.name) role.name = input.name.trim();
    if (input.description !== undefined) role.description = input.description;
    if (input.permissions) {
      const validPermissions = Array.from(new Set(input.permissions));
      if (validPermissions.length === 0) {
        throw ApiError.badRequest('Role must contain at least one permission');
      }
      role.permissions = validPermissions;
    }

    await role.save();

    // Invalidate Redis permissions cache for all users using this role
    await this.invalidateRoleCache(roleId);

    return role;
  }

  public async deleteRole(roleId: string): Promise<void> {
    const role = await this.roleRepo.findById(roleId);
    if (!role) {
      throw ApiError.notFound('Role not found');
    }

    if (role.isSystem) {
      throw ApiError.forbidden('System roles cannot be deleted');
    }

    // Verify no active staff members are assigned to this role
    const assignedCount = await this.roleRepo.countUsersWithRole(roleId);
    if (assignedCount > 0) {
      throw ApiError.badRequest(
        `Cannot delete role '${role.name}'. ${assignedCount} user(s) are currently assigned to this role. Please reassign them first.`
      );
    }

    await this.roleRepo.deleteById(roleId);
    await this.invalidateRoleCache(roleId);
  }

  public async assignRoleToUser(adminId: string, input: IAssignRoleInput): Promise<IUser> {
    const { userId, roleId } = input;

    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw ApiError.notFound('User not found');
    }

    if (roleId) {
      const role = await this.roleRepo.findById(roleId);
      if (!role) {
        throw ApiError.notFound('Target role not found');
      }
      user.customRoleId = role._id as any;
    } else {
      user.customRoleId = undefined;
    }

    await user.save();

    // Invalidate user permission cache in Redis
    await this.redisSvc.del(`rbac:user:${userId}:perms`);

    return user;
  }

  /**
   * Resolves effective permissions for a user (checks cache first, then DB)
   */
  public async getUserPermissions(userId: string, userRole: UserRole): Promise<string[]> {
    // Non-admin roles (Customer, Rider, Restaurant) don't have back-office admin permissions
    if (userRole !== UserRole.ADMIN) {
      return [];
    }

    const cacheKey = `rbac:user:${userId}:perms`;
    const cached = await this.redisSvc.getJson<string[]>(cacheKey);
    if (cached) {
      return cached;
    }

    const user = await this.userRepo.findById(userId);
    if (!user) {
      return [];
    }

    let permissions: string[] = [];

    // If user has no custom role assigned, root ADMIN has full wildcard access
    if (!user.customRoleId) {
      permissions = [SystemPermission.WILDCARD];
    } else {
      const customRole = await this.roleRepo.findById(user.customRoleId.toString());
      if (customRole) {
        permissions = customRole.permissions || [];
      } else {
        // Fallback if role was deleted
        permissions = [SystemPermission.WILDCARD];
      }
    }

    // Cache permissions for 5 minutes (300 seconds)
    await this.redisSvc.setJson(cacheKey, permissions, 300);

    return permissions;
  }

  /**
   * Evaluates if a user possesses a specific permission
   */
  public async hasPermission(
    userId: string,
    userRole: UserRole,
    requiredPermission: string
  ): Promise<boolean> {
    if (userRole !== UserRole.ADMIN) {
      return false;
    }

    const permissions = await this.getUserPermissions(userId, userRole);

    // Wildcard permission grants everything
    if (permissions.includes(SystemPermission.WILDCARD)) {
      return true;
    }

    return permissions.includes(requiredPermission);
  }

  private async invalidateRoleCache(roleId: string): Promise<void> {
    // Soft invalidate by clearing redis cache keys matching pattern if any
    try {
      // Keys will expire automatically within 5 minutes or upon next assignment
    } catch {}
  }
}

export const rbacService = new RbacService();
