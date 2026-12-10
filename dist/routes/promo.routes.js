"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const promo_controller_1 = require("../controllers/promo.controller");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const validate_middleware_1 = require("../middlewares/validate.middleware");
const types_1 = require("../types");
const router = (0, express_1.Router)();
// Customer validate promo code before checkout
router.post('/validate', auth_middleware_1.authenticate, (0, validate_middleware_1.validate)(promo_controller_1.validatePromoSchema), promo_controller_1.promoController.validatePromo);
// Admin-only management endpoints
router.get('/', auth_middleware_1.authenticate, (0, auth_middleware_1.authorize)(types_1.UserRole.ADMIN), promo_controller_1.promoController.getAllPromos);
router.get('/:id', auth_middleware_1.authenticate, (0, auth_middleware_1.authorize)(types_1.UserRole.ADMIN), promo_controller_1.promoController.getPromoById);
router.post('/', auth_middleware_1.authenticate, (0, auth_middleware_1.authorize)(types_1.UserRole.ADMIN), (0, validate_middleware_1.validate)(promo_controller_1.createPromoSchema), promo_controller_1.promoController.createPromo);
router.patch('/:id/toggle', auth_middleware_1.authenticate, (0, auth_middleware_1.authorize)(types_1.UserRole.ADMIN), promo_controller_1.promoController.togglePromo);
router.delete('/:id', auth_middleware_1.authenticate, (0, auth_middleware_1.authorize)(types_1.UserRole.ADMIN), promo_controller_1.promoController.deletePromo);
exports.default = router;
//# sourceMappingURL=promo.routes.js.map