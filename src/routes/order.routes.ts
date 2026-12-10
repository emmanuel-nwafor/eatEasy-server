import { Router } from 'express';
import {
  orderController,
  createOrderSchema,
  updateOrderStatusSchema,
} from '../controllers/order.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { UserRole } from '../types';

const router = Router();

router.use(authenticate);

router.post('/', validate(createOrderSchema), orderController.placeOrder);
router.get('/', orderController.getOrders);
router.get('/:id', orderController.getOrderById);

router.patch(
  '/:id/status',
  validate(updateOrderStatusSchema),
  orderController.updateStatus
);

router.post(
  '/:id/assign-rider',
  authorize(UserRole.RIDER, UserRole.ADMIN, UserRole.RESTAURANT),
  orderController.assignRider
);

export default router;
