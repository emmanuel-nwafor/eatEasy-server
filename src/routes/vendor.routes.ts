import { Router } from 'express';
import {
  vendorController,
  updateVendorStoreSchema,
  createVendorMenuItemSchema,
  updateVendorMenuItemSchema,
  setAvailabilitySchema,
  createVendorCategorySchema,
  updateVendorCategorySchema,
  declineOrderSchema,
  replyReviewSchema,
  payoutAccountSchema,
} from '../controllers/vendor.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { UserRole } from '../types';

const router = Router();

// Only vendors and admins reach the vendor namespace.
router.use(authenticate, authorize(UserRole.RESTAURANT, UserRole.ADMIN));

// Store profile
router.get('/store', vendorController.getStore);
router.put('/store', validate(updateVendorStoreSchema), vendorController.updateStore);
router.patch('/store/status', vendorController.toggleStore);

// Menu items
router.get('/menu', vendorController.listMenu);
router.post('/menu', validate(createVendorMenuItemSchema), vendorController.createMenuItem);

// Categories must be declared before the ":itemId" route.
router.get('/menu/categories', vendorController.listCategories);
router.post(
  '/menu/categories',
  validate(createVendorCategorySchema),
  vendorController.createCategory
);
router.patch(
  '/menu/categories/:label',
  validate(updateVendorCategorySchema),
  vendorController.updateCategory
);
router.delete('/menu/categories/:label', vendorController.deleteCategory);

router.put(
  '/menu/:itemId',
  validate(updateVendorMenuItemSchema),
  vendorController.updateMenuItem
);
router.delete('/menu/:itemId', vendorController.deleteMenuItem);
router.patch(
  '/menu/:itemId/availability',
  validate(setAvailabilitySchema),
  vendorController.setAvailability
);

// Orders
router.get('/orders', vendorController.listOrders);
router.get('/orders/:orderId', vendorController.getOrder);
router.post('/orders/:orderId/accept', vendorController.acceptOrder);
router.post(
  '/orders/:orderId/decline',
  validate(declineOrderSchema),
  vendorController.declineOrder
);
router.post('/orders/:orderId/ready', vendorController.markReady);
router.post('/orders/:orderId/hand-over', vendorController.handOver);

// Reviews
router.get('/reviews', vendorController.listReviews);
router.post(
  '/reviews/:reviewId/reply',
  validate(replyReviewSchema),
  vendorController.replyReview
);

// Earnings
router.get('/earnings/summary', vendorController.getEarningsSummary);
router.get('/earnings/breakdown', vendorController.getEarningsBreakdown);

// Payout accounts
router.get('/payout-accounts', vendorController.listPayoutAccounts);
router.post(
  '/payout-accounts',
  validate(payoutAccountSchema),
  vendorController.addPayoutAccount
);
router.put(
  '/payout-accounts/default',
  validate(payoutAccountSchema),
  vendorController.replaceDefaultPayoutAccount
);
router.get('/payout-accounts/history', vendorController.getPayoutHistory);
router.patch('/payout-accounts/:accountId/default', vendorController.setDefaultPayoutAccount);

export default router;
