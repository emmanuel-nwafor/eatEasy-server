"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const upload_controller_1 = require("../controllers/upload.controller");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const router = (0, express_1.Router)();
router.use(auth_middleware_1.authenticate);
router.post('/image', upload_controller_1.uploadMiddleware.single('file'), upload_controller_1.uploadController.uploadImage);
router.post('/document', upload_controller_1.uploadMiddleware.single('file'), upload_controller_1.uploadController.uploadDocument);
router.get('/signature', upload_controller_1.uploadController.getSignature);
exports.default = router;
//# sourceMappingURL=upload.routes.js.map