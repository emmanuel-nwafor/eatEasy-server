import { Router } from 'express';
import {
  roleController,
  createRoleSchema,
  updateRoleSchema,
  assignRoleSchema,
} from '../controllers/role.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { requirePermission } from '../middlewares/rbac.middleware';
import { validate } from '../middlewares/validate.middleware';
import { SystemPermission } from '../types';

const router = Router();

// Retrieve all system permissions
router.get(
  '/permissions',
  authenticate,
  requirePermission(SystemPermission.ROLES_MANAGE),
  roleController.getPermissionsCatalog
);

// List custom administrative roles
router.get(
  '/',
  authenticate,
  requirePermission(SystemPermission.ROLES_MANAGE),
  roleController.getRoles
);

// Create a new role
router.post(
  '/',
  authenticate,
  requirePermission(SystemPermission.ROLES_MANAGE),
  validate(createRoleSchema),
  roleController.createRole
);

// Assign or unassign role to user
router.post(
  '/assign',
  authenticate,
  requirePermission(SystemPermission.ROLES_MANAGE),
  validate(assignRoleSchema),
  roleController.assignRole
);

// Get role details
router.get(
  '/:id',
  authenticate,
  requirePermission(SystemPermission.ROLES_MANAGE),
  roleController.getRoleById
);

// Update role permissions or details
router.put(
  '/:id',
  authenticate,
  requirePermission(SystemPermission.ROLES_MANAGE),
  validate(updateRoleSchema),
  roleController.updateRole
);

// Delete custom role
router.delete(
  '/:id',
  authenticate,
  requirePermission(SystemPermission.ROLES_MANAGE),
  roleController.deleteRole
);

export default router;
