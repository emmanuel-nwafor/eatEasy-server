"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.verificationController = exports.VerificationController = exports.reviewPartnerSchema = exports.submitDocumentSchema = void 0;
const zod_1 = require("zod");
const base_controller_1 = require("../core/base.controller");
const verification_service_1 = require("../services/verification.service");
const types_1 = require("../types");
exports.submitDocumentSchema = zod_1.z.object({
    documentType: zod_1.z.nativeEnum(types_1.DocumentType),
    documentUrl: zod_1.z.string().url('Valid document URL is required'),
    publicId: zod_1.z.string().min(1, 'Cloudinary publicId is required'),
});
exports.reviewPartnerSchema = zod_1.z.object({
    status: zod_1.z.enum([types_1.VerificationStatus.VERIFIED, types_1.VerificationStatus.REJECTED]),
    rejectionReason: zod_1.z.string().optional(),
});
class VerificationController extends base_controller_1.BaseController {
    verifySvc;
    constructor(verifySvc = verification_service_1.verificationService) {
        super();
        this.verifySvc = verifySvc;
        this.uploadDocument = this.uploadDocument.bind(this);
        this.getStatus = this.getStatus.bind(this);
        this.getPending = this.getPending.bind(this);
        this.reviewPartner = this.reviewPartner.bind(this);
        this.handleMetaMapWebhook = this.handleMetaMapWebhook.bind(this);
    }
    async uploadDocument(req, res, next) {
        try {
            const user = req.user;
            const result = await this.verifySvc.uploadDocument(user.userId, user.role, req.body);
            this.sendCreated(res, result, 'Document submitted for verification review');
        }
        catch (error) {
            next(error);
        }
    }
    async getStatus(req, res, next) {
        try {
            const user = req.user;
            const status = await this.verifySvc.getVerificationStatus(user.userId);
            this.sendSuccess(res, status || { status: types_1.VerificationStatus.UNVERIFIED, documents: [] }, 'Verification status retrieved');
        }
        catch (error) {
            next(error);
        }
    }
    async getPending(req, res, next) {
        try {
            const page = parseInt(req.query.page, 10) || 1;
            const limit = parseInt(req.query.limit, 10) || 20;
            const result = await this.verifySvc.getPendingVerifications(page, limit);
            this.sendPaginated(res, result, 'Pending partner verifications retrieved');
        }
        catch (error) {
            next(error);
        }
    }
    async reviewPartner(req, res, next) {
        try {
            const adminId = req.user.userId;
            const verificationId = req.params.id;
            const result = await this.verifySvc.reviewPartner(verificationId, adminId, req.body);
            this.sendSuccess(res, result, `Partner verification status set to ${req.body.status}`);
        }
        catch (error) {
            next(error);
        }
    }
    async handleMetaMapWebhook(req, res, next) {
        try {
            const signatureHeader = (req.headers['x-signature'] ||
                req.headers['metamap-signature'] ||
                req.headers['authorization']);
            const result = await this.verifySvc.handleMetaMapWebhook(req.body, signatureHeader);
            this.sendSuccess(res, result, 'MetaMap webhook processed');
        }
        catch (error) {
            next(error);
        }
    }
}
exports.VerificationController = VerificationController;
exports.verificationController = new VerificationController();
//# sourceMappingURL=verification.controller.js.map