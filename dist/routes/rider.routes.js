"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const rider_controller_1 = require("../controllers/rider.controller");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const validate_middleware_1 = require("../middlewares/validate.middleware");
const types_1 = require("../types");
const router = (0, express_1.Router)();
router.use(auth_middleware_1.authenticate);
router.get('/profile', (0, auth_middleware_1.authorize)(types_1.UserRole.RIDER, types_1.UserRole.ADMIN), rider_controller_1.riderController.getOrCreateProfile);
router.get('/earnings', (0, auth_middleware_1.authorize)(types_1.UserRole.RIDER, types_1.UserRole.ADMIN), rider_controller_1.riderController.getRiderEarnings);
router.get('/trips', (0, auth_middleware_1.authorize)(types_1.UserRole.RIDER, types_1.UserRole.ADMIN), rider_controller_1.riderController.getRiderTripHistory);
router.post('/location', (0, auth_middleware_1.authorize)(types_1.UserRole.RIDER), (0, validate_middleware_1.validate)(rider_controller_1.updateLocationSchema), rider_controller_1.riderController.updateLocation);
router.patch('/toggle-availability', (0, auth_middleware_1.authorize)(types_1.UserRole.RIDER), rider_controller_1.riderController.toggleAvailability);
router.get('/available-deliveries', (0, auth_middleware_1.authorize)(types_1.UserRole.RIDER, types_1.UserRole.ADMIN), rider_controller_1.riderController.getAvailableDeliveries);
exports.default = router;
//# sourceMappingURL=rider.routes.js.map