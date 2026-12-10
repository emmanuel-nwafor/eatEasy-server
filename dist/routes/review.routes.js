"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const review_controller_1 = require("../controllers/review.controller");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const validate_middleware_1 = require("../middlewares/validate.middleware");
const types_1 = require("../types");
const router = (0, express_1.Router)();
// Public: View reviews for a restaurant
router.get('/restaurant/:restaurantId', review_controller_1.reviewController.getRestaurantReviews);
// Authenticated: Submit a review for an order
router.post('/', auth_middleware_1.authenticate, (0, auth_middleware_1.authorize)(types_1.UserRole.CUSTOMER, types_1.UserRole.ADMIN), (0, validate_middleware_1.validate)(review_controller_1.createReviewSchema), review_controller_1.reviewController.createReview);
// Authenticated: View reviews for a rider
router.get('/rider/:riderId', auth_middleware_1.authenticate, (0, auth_middleware_1.authorize)(types_1.UserRole.RIDER, types_1.UserRole.ADMIN), review_controller_1.reviewController.getRiderReviews);
// Vendor: Reply to customer review
router.post('/:id/reply', auth_middleware_1.authenticate, (0, auth_middleware_1.authorize)(types_1.UserRole.RESTAURANT, types_1.UserRole.ADMIN), (0, validate_middleware_1.validate)(review_controller_1.replyReviewSchema), review_controller_1.reviewController.replyToReview);
exports.default = router;
//# sourceMappingURL=review.routes.js.map