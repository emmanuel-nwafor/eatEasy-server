"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.roleController = exports.RoleController = exports.assignRoleSchema = exports.updateRoleSchema = exports.createRoleSchema = void 0;
const zod_1 = require("zod");
const base_controller_1 = require("../core/base.controller");
const rbac_service_1 = require("../services/rbac.service");
exports.createRoleSchema = zod_1.z.object({
    name: zod_1.z.string().min(2, 'Role name must be at least 2 characters').max(50),
    slug: zod_1.z.string().min(2).max(50).optional(),
    description: zod_1.z.string().max(250).optional(),
    permissions: zod_1.z.array(zod_1.z.string()).min(1, 'At least one permission is required'),
});
exports.updateRoleSchema = zod_1.z.object({
    name: zod_1.z.string().min(2).max(50).optional(),
    description: zod_1.z.string().max(250).optional(),
    permissions: zod_1.z.array(zod_1.z.string()).min(1).optional(),
});
exports.assignRoleSchema = zod_1.z.object({
    userId: zod_1.z.string().min(1, 'Target user ID is required'),
    roleId: zod_1.z.string().nullable().optional(),
});
class RoleController extends base_controller_1.BaseController {
    rbacSvc;
    constructor(rbacSvc = rbac_service_1.rbacService) {
        super();
        this.rbacSvc = rbacSvc;
        this.getPermissionsCatalog = this.getPermissionsCatalog.bind(this);
        this.getRoles = this.getRoles.bind(this);
        this.getRoleById = this.getRoleById.bind(this);
        this.createRole = this.createRole.bind(this);
        this.updateRole = this.updateRole.bind(this);
        this.deleteRole = this.deleteRole.bind(this);
        this.assignRole = this.assignRole.bind(this);
    }
    getPermissionsCatalog(req, res, next) {
        try {
            const catalog = this.rbacSvc.getAllPermissions();
            this.sendSuccess(res, catalog, 'System permissions catalog retrieved successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async getRoles(req, res, next) {
        try {
            const page = req.query.page ? parseInt(req.query.page, 10) : 1;
            const limit = req.query.limit ? parseInt(req.query.limit, 10) : 20;
            const roles = await this.rbacSvc.getRoles(page, limit);
            this.sendSuccess(res, roles, 'Custom administrative roles retrieved successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async getRoleById(req, res, next) {
        try {
            const id = req.params.id;
            const role = await this.rbacSvc.getRoleById(id);
            this.sendSuccess(res, role, 'Role details retrieved successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async createRole(req, res, next) {
        try {
            const adminId = req.user.userId;
            const role = await this.rbacSvc.createRole(adminId, req.body);
            this.sendCreated(res, role, 'Administrative role created successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async updateRole(req, res, next) {
        try {
            const id = req.params.id;
            const role = await this.rbacSvc.updateRole(id, req.body);
            this.sendSuccess(res, role, 'Role updated successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async deleteRole(req, res, next) {
        try {
            const id = req.params.id;
            await this.rbacSvc.deleteRole(id);
            this.sendSuccess(res, null, 'Role deleted successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async assignRole(req, res, next) {
        try {
            const adminId = req.user.userId;
            const user = await this.rbacSvc.assignRoleToUser(adminId, req.body);
            this.sendSuccess(res, { userId: user._id, customRoleId: user.customRoleId }, 'Role assignment updated successfully');
        }
        catch (error) {
            next(error);
        }
    }
}
exports.RoleController = RoleController;
exports.roleController = new RoleController();
//# sourceMappingURL=role.controller.js.map