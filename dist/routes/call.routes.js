"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const call_controller_1 = require("../controllers/call.controller");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const validate_middleware_1 = require("../middlewares/validate.middleware");
const router = (0, express_1.Router)();
router.use(auth_middleware_1.authenticate);
router.post('/initiate', (0, validate_middleware_1.validate)(call_controller_1.initiateCallSchema), call_controller_1.callController.initiateCall);
router.post('/token', (0, validate_middleware_1.validate)(call_controller_1.callTokenSchema), call_controller_1.callController.getZegoToken);
router.post('/:callId/respond', (0, validate_middleware_1.validate)(call_controller_1.respondCallSchema), call_controller_1.callController.respondToCall);
router.post('/:callId/end', call_controller_1.callController.endCall);
router.get('/history', call_controller_1.callController.getCallHistory);
exports.default = router;
//# sourceMappingURL=call.routes.js.map