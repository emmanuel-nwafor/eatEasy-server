"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const chat_controller_1 = require("../controllers/chat.controller");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const validate_middleware_1 = require("../middlewares/validate.middleware");
const router = (0, express_1.Router)();
router.use(auth_middleware_1.authenticate);
router.post('/conversations', (0, validate_middleware_1.validate)(chat_controller_1.startConversationSchema), chat_controller_1.chatController.startConversation);
router.get('/conversations', chat_controller_1.chatController.getConversations);
router.get('/conversations/:id/messages', chat_controller_1.chatController.getMessages);
router.post('/conversations/:id/messages', (0, validate_middleware_1.validate)(chat_controller_1.sendMessageSchema), chat_controller_1.chatController.sendMessage);
router.post('/conversations/:id/read', chat_controller_1.chatController.markAsRead);
exports.default = router;
//# sourceMappingURL=chat.routes.js.map