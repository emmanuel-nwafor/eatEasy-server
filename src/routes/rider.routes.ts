import { Router } from 'express';
import {
  riderController,
  updateLocationSchema,
} from '../controllers/rider.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { UserRole } from '../types';

const router = Router();

router.use(authenticate);

router.get('/profile', authorize(UserRole.RIDER, UserRole.ADMIN), riderController.getOrCreateProfile);
router.get('/earnings', authorize(UserRole.RIDER, UserRole.ADMIN), riderController.getRiderEarnings);
router.get('/trips', authorize(UserRole.RIDER, UserRole.ADMIN), riderController.getRiderTripHistory);
router.post(
  '/location',
  authorize(UserRole.RIDER),
  validate(updateLocationSchema),
  riderController.updateLocation
);
router.patch(
  '/toggle-availability',
  authorize(UserRole.RIDER),
  riderController.toggleAvailability
);
router.get(
  '/available-deliveries',
  authorize(UserRole.RIDER, UserRole.ADMIN),
  riderController.getAvailableDeliveries
);

export default router;
