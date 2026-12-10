"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const verification_controller_1 = require("../controllers/verification.controller");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const validate_middleware_1 = require("../middlewares/validate.middleware");
const types_1 = require("../types");
const router = (0, express_1.Router)();
// Public webhook for MetaMap callbacks
router.post('/webhook/metamap', verification_controller_1.verificationController.handleMetaMapWebhook);
// Protected routes
router.use(auth_middleware_1.authenticate);
// Partner endpoints (Vendors & Riders)
router.post('/document', (0, auth_middleware_1.authorize)(types_1.UserRole.RESTAURANT, types_1.UserRole.RIDER), (0, validate_middleware_1.validate)(verification_controller_1.submitDocumentSchema), verification_controller_1.verificationController.uploadDocument);
router.get('/status', (0, auth_middleware_1.authorize)(types_1.UserRole.RESTAURANT, types_1.UserRole.RIDER, types_1.UserRole.ADMIN), verification_controller_1.verificationController.getStatus);
// Admin review endpoints
router.get('/pending', (0, auth_middleware_1.authorize)(types_1.UserRole.ADMIN), verification_controller_1.verificationController.getPending);
router.patch('/:id/review', (0, auth_middleware_1.authorize)(types_1.UserRole.ADMIN), (0, validate_middleware_1.validate)(verification_controller_1.reviewPartnerSchema), verification_controller_1.verificationController.reviewPartner);
exports.default = router;
//# sourceMappingURL=verification.routes.js.map