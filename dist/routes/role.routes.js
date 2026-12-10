"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const role_controller_1 = require("../controllers/role.controller");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const rbac_middleware_1 = require("../middlewares/rbac.middleware");
const validate_middleware_1 = require("../middlewares/validate.middleware");
const types_1 = require("../types");
const router = (0, express_1.Router)();
// Retrieve all system permissions
router.get('/permissions', auth_middleware_1.authenticate, (0, rbac_middleware_1.requirePermission)(types_1.SystemPermission.ROLES_MANAGE), role_controller_1.roleController.getPermissionsCatalog);
// List custom administrative roles
router.get('/', auth_middleware_1.authenticate, (0, rbac_middleware_1.requirePermission)(types_1.SystemPermission.ROLES_MANAGE), role_controller_1.roleController.getRoles);
// Create a new role
router.post('/', auth_middleware_1.authenticate, (0, rbac_middleware_1.requirePermission)(types_1.SystemPermission.ROLES_MANAGE), (0, validate_middleware_1.validate)(role_controller_1.createRoleSchema), role_controller_1.roleController.createRole);
// Assign or unassign role to user
router.post('/assign', auth_middleware_1.authenticate, (0, rbac_middleware_1.requirePermission)(types_1.SystemPermission.ROLES_MANAGE), (0, validate_middleware_1.validate)(role_controller_1.assignRoleSchema), role_controller_1.roleController.assignRole);
// Get role details
router.get('/:id', auth_middleware_1.authenticate, (0, rbac_middleware_1.requirePermission)(types_1.SystemPermission.ROLES_MANAGE), role_controller_1.roleController.getRoleById);
// Update role permissions or details
router.put('/:id', auth_middleware_1.authenticate, (0, rbac_middleware_1.requirePermission)(types_1.SystemPermission.ROLES_MANAGE), (0, validate_middleware_1.validate)(role_controller_1.updateRoleSchema), role_controller_1.roleController.updateRole);
// Delete custom role
router.delete('/:id', auth_middleware_1.authenticate, (0, rbac_middleware_1.requirePermission)(types_1.SystemPermission.ROLES_MANAGE), role_controller_1.roleController.deleteRole);
exports.default = router;
//# sourceMappingURL=role.routes.js.map