import { Router } from 'express';
import {
  restaurantController,
  createRestaurantSchema,
  updateRestaurantSchema,
  createMenuItemSchema,
  updateMenuItemSchema,
} from '../controllers/restaurant.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { UserRole } from '../types';

const router = Router();

// Public restaurant browsing
router.get('/', restaurantController.getAllRestaurants);
router.get('/mine', authenticate, authorize(UserRole.RESTAURANT, UserRole.ADMIN), restaurantController.getMyRestaurant);
router.get('/dishes/popular', restaurantController.getPopularDishes);
router.get('/dishes/just-for-you', restaurantController.getJustForYouDishes);
router.get('/categories', restaurantController.getCategories);
router.get('/menu/:itemId', restaurantController.getMenuItemById);
router.get('/:id', restaurantController.getRestaurantById);

// Restaurant management
router.post(
  '/',
  authenticate,
  authorize(UserRole.RESTAURANT, UserRole.ADMIN),
  validate(createRestaurantSchema),
  restaurantController.createRestaurant
);

router.put(
  '/:id',
  authenticate,
  authorize(UserRole.RESTAURANT, UserRole.ADMIN),
  validate(updateRestaurantSchema),
  restaurantController.updateRestaurant
);

router.patch(
  '/:id/toggle-status',
  authenticate,
  authorize(UserRole.RESTAURANT, UserRole.ADMIN),
  restaurantController.toggleOpenStatus
);

// Vendor Live Orders Queue (Kitchen Display)
router.get(
  '/:id/orders',
  authenticate,
  authorize(UserRole.RESTAURANT, UserRole.ADMIN),
  restaurantController.getVendorOrders
);

// Vendor Financial & Performance Analytics
router.get(
  '/:id/analytics',
  authenticate,
  authorize(UserRole.RESTAURANT, UserRole.ADMIN),
  restaurantController.getVendorAnalytics
);

// Menu item management
router.post(
  '/:id/menu',
  authenticate,
  authorize(UserRole.RESTAURANT, UserRole.ADMIN),
  validate(createMenuItemSchema),
  restaurantController.addMenuItem
);

router.put(
  '/:id/menu/:itemId',
  authenticate,
  authorize(UserRole.RESTAURANT, UserRole.ADMIN),
  validate(updateMenuItemSchema),
  restaurantController.updateMenuItem
);

router.patch(
  '/:id/menu/:itemId/availability',
  authenticate,
  authorize(UserRole.RESTAURANT, UserRole.ADMIN),
  restaurantController.toggleMenuItemAvailability
);

router.delete(
  '/:id/menu/:itemId',
  authenticate,
  authorize(UserRole.RESTAURANT, UserRole.ADMIN),
  restaurantController.deleteMenuItem
);

export default router;
