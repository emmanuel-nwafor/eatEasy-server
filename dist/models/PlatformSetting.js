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
exports.PlatformSetting = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const PlatformSettingSchema = new mongoose_1.Schema({
    platformCommissionPercent: { type: Number, required: true, default: 15, min: 0, max: 100 },
    serviceFeePercent: { type: Number, required: true, default: 5, min: 0, max: 50 },
    minWithdrawalThreshold: { type: Number, required: true, default: 200000 }, // ₦2,000 in Kobo
    orderTimeoutMinutes: { type: Number, required: true, default: 10, min: 1, max: 60 },
    maintenanceMode: { type: Boolean, required: true, default: false },
    supportPhone: { type: String, default: '+234 800 EAT EASY' },
    supportEmail: { type: String, default: 'support@eateasy.ng' },
    referralProgram: {
        isActive: { type: Boolean, required: true, default: true },
        rewardAmount: { type: Number, required: true, default: 10000 }, // ₦100.00 in Kobo
        threshold: { type: Number, required: true, default: 5 }, // 5 invites
        milestoneTrigger: { type: String, enum: ['FIRST_ORDER', 'REGISTRATION'], default: 'FIRST_ORDER' },
    },
    updatedBy: { type: String },
}, {
    timestamps: true,
});
exports.PlatformSetting = mongoose_1.default.model('PlatformSetting', PlatformSettingSchema);
//# sourceMappingURL=PlatformSetting.js.map