"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const restaurant_controller_1 = require("../controllers/restaurant.controller");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const validate_middleware_1 = require("../middlewares/validate.middleware");
const types_1 = require("../types");
const router = (0, express_1.Router)();
// Public restaurant browsing
router.get('/', restaurant_controller_1.restaurantController.getAllRestaurants);
router.get('/mine', auth_middleware_1.authenticate, (0, auth_middleware_1.authorize)(types_1.UserRole.RESTAURANT, types_1.UserRole.ADMIN), restaurant_controller_1.restaurantController.getMyRestaurant);
router.get('/:id', restaurant_controller_1.restaurantController.getRestaurantById);
// Restaurant management
router.post('/', auth_middleware_1.authenticate, (0, auth_middleware_1.authorize)(types_1.UserRole.RESTAURANT, types_1.UserRole.ADMIN), (0, validate_middleware_1.validate)(restaurant_controller_1.createRestaurantSchema), restaurant_controller_1.restaurantController.createRestaurant);
router.put('/:id', auth_middleware_1.authenticate, (0, auth_middleware_1.authorize)(types_1.UserRole.RESTAURANT, types_1.UserRole.ADMIN), (0, validate_middleware_1.validate)(restaurant_controller_1.updateRestaurantSchema), restaurant_controller_1.restaurantController.updateRestaurant);
router.patch('/:id/toggle-status', auth_middleware_1.authenticate, (0, auth_middleware_1.authorize)(types_1.UserRole.RESTAURANT, types_1.UserRole.ADMIN), restaurant_controller_1.restaurantController.toggleOpenStatus);
// Vendor Live Orders Queue (Kitchen Display)
router.get('/:id/orders', auth_middleware_1.authenticate, (0, auth_middleware_1.authorize)(types_1.UserRole.RESTAURANT, types_1.UserRole.ADMIN), restaurant_controller_1.restaurantController.getVendorOrders);
// Vendor Financial & Performance Analytics
router.get('/:id/analytics', auth_middleware_1.authenticate, (0, auth_middleware_1.authorize)(types_1.UserRole.RESTAURANT, types_1.UserRole.ADMIN), restaurant_controller_1.restaurantController.getVendorAnalytics);
// Menu item management
router.post('/:id/menu', auth_middleware_1.authenticate, (0, auth_middleware_1.authorize)(types_1.UserRole.RESTAURANT, types_1.UserRole.ADMIN), (0, validate_middleware_1.validate)(restaurant_controller_1.createMenuItemSchema), restaurant_controller_1.restaurantController.addMenuItem);
router.put('/:id/menu/:itemId', auth_middleware_1.authenticate, (0, auth_middleware_1.authorize)(types_1.UserRole.RESTAURANT, types_1.UserRole.ADMIN), (0, validate_middleware_1.validate)(restaurant_controller_1.updateMenuItemSchema), restaurant_controller_1.restaurantController.updateMenuItem);
router.patch('/:id/menu/:itemId/availability', auth_middleware_1.authenticate, (0, auth_middleware_1.authorize)(types_1.UserRole.RESTAURANT, types_1.UserRole.ADMIN), restaurant_controller_1.restaurantController.toggleMenuItemAvailability);
router.delete('/:id/menu/:itemId', auth_middleware_1.authenticate, (0, auth_middleware_1.authorize)(types_1.UserRole.RESTAURANT, types_1.UserRole.ADMIN), restaurant_controller_1.restaurantController.deleteMenuItem);
exports.default = router;
//# sourceMappingURL=restaurant.routes.js.map