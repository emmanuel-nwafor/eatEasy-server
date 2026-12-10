"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.CallSession = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const types_1 = require("../types");
const CallSessionSchema = new mongoose_1.Schema({
    callId: { type: String, required: true, unique: true, index: true },
    roomId: { type: String, required: true, index: true },
    callerId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    callerRole: { type: String, enum: Object.values(types_1.UserRole), required: true },
    receiverId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    receiverRole: { type: String, enum: Object.values(types_1.UserRole), required: true },
    orderId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Order', index: true },
    callType: {
        type: String,
        enum: Object.values(types_1.CallType),
        default: types_1.CallType.AUDIO,
    },
    status: {
        type: String,
        enum: Object.values(types_1.CallStatus),
        default: types_1.CallStatus.INITIATED,
        index: true,
    },
    startedAt: { type: Date },
    endedAt: { type: Date },
    durationSeconds: { type: Number, default: 0 },
    zegoToken: { type: String },
}, {
    timestamps: true,
});
CallSessionSchema.index({ callerId: 1, createdAt: -1 });
CallSessionSchema.index({ receiverId: 1, createdAt: -1 });
exports.CallSession = mongoose_1.default.model('CallSession', CallSessionSchema);
//# sourceMappingURL=CallSession.js.map