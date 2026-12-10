"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.verificationService = exports.VerificationService = void 0;
const crypto_1 = __importDefault(require("crypto"));
const mongoose_1 = require("mongoose");
const env_1 = require("../config/env");
const verification_repository_1 = require("../repositories/verification.repository");
const user_repository_1 = require("../repositories/user.repository");
const types_1 = require("../types");
const api_error_1 = require("../utils/api-error");
class VerificationService {
    verifyRepo;
    userRepo;
    constructor(verifyRepo = verification_repository_1.verificationRepository, userRepo = user_repository_1.userRepository) {
        this.verifyRepo = verifyRepo;
        this.userRepo = userRepo;
    }
    async uploadDocument(userId, role, input) {
        if (role !== types_1.UserRole.RESTAURANT && role !== types_1.UserRole.RIDER) {
            throw api_error_1.ApiError.badRequest('Document verification is only required for Restaurant Partners and Delivery Riders');
        }
        const verification = await this.verifyRepo.addOrUpdateDocument(userId, role, {
            documentType: input.documentType,
            documentUrl: input.documentUrl,
            publicId: input.publicId,
            status: types_1.VerificationStatus.PENDING_REVIEW,
            uploadedAt: new Date(),
        });
        return verification;
    }
    async getVerificationStatus(userId) {
        return this.verifyRepo.findByUserId(userId);
    }
    async getPendingVerifications(page = 1, limit = 20) {
        return this.verifyRepo.findPendingVerifications(page, limit);
    }
    async reviewPartner(verificationId, adminId, input) {
        const verification = await this.verifyRepo.findById(verificationId);
        if (!verification) {
            throw api_error_1.ApiError.notFound('Verification record not found');
        }
        verification.status = input.status;
        verification.reviewedBy = new mongoose_1.Types.ObjectId(adminId);
        verification.reviewedAt = new Date();
        if (input.status === types_1.VerificationStatus.REJECTED) {
            verification.rejectionReason = input.rejectionReason || 'Documents did not satisfy verification criteria';
        }
        else {
            verification.rejectionReason = undefined;
            // Mark user as verified
            await this.userRepo.updateById(verification.userId.toString(), {
                $set: { isVerified: true },
            });
        }
        await verification.save();
        return verification;
    }
    /**
     * MetaMap Webhook Handler
     */
    async handleMetaMapWebhook(payload, signatureHeader) {
        console.log('[MetaMap Webhook Received]', payload.eventName, payload.status);
        if (!signatureHeader) {
            throw api_error_1.ApiError.unauthorized('Missing MetaMap webhook signature header');
        }
        const secret = env_1.config.metamap.webhookSecret || env_1.config.metamap.clientSecret;
        if (!secret) {
            throw api_error_1.ApiError.internal('MetaMap webhook secret is not configured');
        }
        const payloadString = typeof payload === 'string' ? payload : JSON.stringify(payload);
        const expectedSignature = crypto_1.default.createHmac('sha256', secret).update(payloadString).digest('hex');
        const cleanSig = signatureHeader.replace(/^sha256=/, '').trim();
        const sigBuf = Buffer.from(cleanSig.toLowerCase(), 'utf8');
        const expBuf = Buffer.from(expectedSignature.toLowerCase(), 'utf8');
        if (sigBuf.length !== expBuf.length || !crypto_1.default.timingSafeEqual(sigBuf, expBuf)) {
            throw api_error_1.ApiError.unauthorized('Invalid MetaMap webhook signature');
        }
        const { eventName, status, identityId, metadata } = payload;
        const userId = metadata?.userId;
        if (!userId) {
            return { handled: false, message: 'No userId attached in MetaMap metadata' };
        }
        let verificationStatus = types_1.VerificationStatus.PENDING_REVIEW;
        if (eventName === 'verification_completed' || status === 'verified') {
            verificationStatus = types_1.VerificationStatus.VERIFIED;
            await this.userRepo.updateById(userId, { $set: { isVerified: true } });
        }
        else if (eventName === 'verification_failed' || status === 'rejected') {
            verificationStatus = types_1.VerificationStatus.REJECTED;
        }
        await this.verifyRepo.updateOne({ userId: new mongoose_1.Types.ObjectId(userId) }, {
            $set: {
                status: verificationStatus,
                metamapVerificationId: identityId,
                reviewedAt: new Date(),
            },
        });
        return {
            handled: true,
            message: `Partner verification status updated to ${verificationStatus} via MetaMap`,
        };
    }
}
exports.VerificationService = VerificationService;
exports.verificationService = new VerificationService();
//# sourceMappingURL=verification.service.js.map