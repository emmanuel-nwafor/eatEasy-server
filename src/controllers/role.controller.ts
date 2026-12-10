import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../core/base.controller';
import { RbacService, rbacService } from '../services/rbac.service';

export const createRoleSchema = z.object({
  name: z.string().min(2, 'Role name must be at least 2 characters').max(50),
  slug: z.string().min(2).max(50).optional(),
  description: z.string().max(250).optional(),
  permissions: z.array(z.string()).min(1, 'At least one permission is required'),
});

export const updateRoleSchema = z.object({
  name: z.string().min(2).max(50).optional(),
  description: z.string().max(250).optional(),
  permissions: z.array(z.string()).min(1).optional(),
});

export const assignRoleSchema = z.object({
  userId: z.string().min(1, 'Target user ID is required'),
  roleId: z.string().nullable().optional(),
});

export class RoleController extends BaseController {
  constructor(private readonly rbacSvc: RbacService = rbacService) {
    super();
    this.getPermissionsCatalog = this.getPermissionsCatalog.bind(this);
    this.getRoles = this.getRoles.bind(this);
    this.getRoleById = this.getRoleById.bind(this);
    this.createRole = this.createRole.bind(this);
    this.updateRole = this.updateRole.bind(this);
    this.deleteRole = this.deleteRole.bind(this);
    this.assignRole = this.assignRole.bind(this);
  }

  public getPermissionsCatalog(req: Request, res: Response, next: NextFunction): void {
    try {
      const catalog = this.rbacSvc.getAllPermissions();
      this.sendSuccess(res, catalog, 'System permissions catalog retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getRoles(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 20;

      const roles = await this.rbacSvc.getRoles(page, limit);
      this.sendSuccess(res, roles, 'Custom administrative roles retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getRoleById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const role = await this.rbacSvc.getRoleById(id);
      this.sendSuccess(res, role, 'Role details retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async createRole(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminId = req.user!.userId;
      const role = await this.rbacSvc.createRole(adminId, req.body);
      this.sendCreated(res, role, 'Administrative role created successfully');
    } catch (error) {
      next(error);
    }
  }

  public async updateRole(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const role = await this.rbacSvc.updateRole(id, req.body);
      this.sendSuccess(res, role, 'Role updated successfully');
    } catch (error) {
      next(error);
    }
  }

  public async deleteRole(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      await this.rbacSvc.deleteRole(id);
      this.sendSuccess(res, null, 'Role deleted successfully');
    } catch (error) {
      next(error);
    }
  }

  public async assignRole(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminId = req.user!.userId;
      const user = await this.rbacSvc.assignRoleToUser(adminId, req.body);
      this.sendSuccess(
        res,
        { userId: user._id, customRoleId: user.customRoleId },
        'Role assignment updated successfully'
      );
    } catch (error) {
      next(error);
    }
  }
}

export const roleController = new RoleController();
