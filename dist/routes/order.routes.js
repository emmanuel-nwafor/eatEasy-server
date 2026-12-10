"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const order_controller_1 = require("../controllers/order.controller");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const validate_middleware_1 = require("../middlewares/validate.middleware");
const types_1 = require("../types");
const router = (0, express_1.Router)();
router.use(auth_middleware_1.authenticate);
router.post('/', (0, validate_middleware_1.validate)(order_controller_1.createOrderSchema), order_controller_1.orderController.placeOrder);
router.get('/', order_controller_1.orderController.getOrders);
router.get('/:id', order_controller_1.orderController.getOrderById);
router.patch('/:id/status', (0, validate_middleware_1.validate)(order_controller_1.updateOrderStatusSchema), order_controller_1.orderController.updateStatus);
router.post('/:id/assign-rider', (0, auth_middleware_1.authorize)(types_1.UserRole.RIDER, types_1.UserRole.ADMIN, types_1.UserRole.RESTAURANT), order_controller_1.orderController.assignRider);
exports.default = router;
//# sourceMappingURL=order.routes.js.map