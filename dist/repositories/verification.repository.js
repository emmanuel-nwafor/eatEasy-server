"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.verificationRepository = exports.VerificationRepository = void 0;
const mongoose_1 = require("mongoose");
const base_repository_1 = require("../core/base.repository");
const PartnerVerification_1 = require("../models/PartnerVerification");
const types_1 = require("../types");
class VerificationRepository extends base_repository_1.BaseRepository {
    constructor() {
        super(PartnerVerification_1.PartnerVerification);
    }
    async findByUserId(userId) {
        const userObjectId = typeof userId === 'string' ? new mongoose_1.Types.ObjectId(userId) : userId;
        return this.findOne({ userId: userObjectId });
    }
    async findByMetaMapId(metamapVerificationId) {
        return this.findOne({ metamapVerificationId });
    }
    async addOrUpdateDocument(userId, role, docData) {
        const userObjectId = typeof userId === 'string' ? new mongoose_1.Types.ObjectId(userId) : userId;
        let verification = await this.findByUserId(userObjectId);
        if (!verification) {
            verification = await this.create({
                userId: userObjectId,
                role,
                status: types_1.VerificationStatus.PENDING_REVIEW,
                documents: [docData],
            });
            return verification;
        }
        // Replace if documentType already exists, or append
        const existingIndex = verification.documents.findIndex((d) => d.documentType === docData.documentType);
        if (existingIndex > -1) {
            verification.documents[existingIndex] = docData;
        }
        else {
            verification.documents.push(docData);
        }
        verification.status = types_1.VerificationStatus.PENDING_REVIEW;
        await verification.save();
        return verification;
    }
    async updateVerificationStatus(userId, status, adminId, rejectionReason) {
        const userObjectId = typeof userId === 'string' ? new mongoose_1.Types.ObjectId(userId) : userId;
        return this.model
            .findOneAndUpdate({ userId: userObjectId }, {
            $set: {
                status,
                reviewedBy: adminId ? new mongoose_1.Types.ObjectId(adminId) : undefined,
                reviewedAt: new Date(),
                rejectionReason: status === types_1.VerificationStatus.REJECTED ? rejectionReason : undefined,
            },
        }, { new: true })
            .exec();
    }
    async findPendingVerifications(page = 1, limit = 20) {
        const skip = (page - 1) * limit;
        const [verifications, total] = await Promise.all([
            this.model
                .find({ status: types_1.VerificationStatus.PENDING_REVIEW })
                .populate('userId', 'name email phone avatar role')
                .sort({ updatedAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean()
                .exec(),
            this.count({ status: types_1.VerificationStatus.PENDING_REVIEW }),
        ]);
        return {
            data: verifications,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        };
    }
}
exports.VerificationRepository = VerificationRepository;
exports.verificationRepository = new VerificationRepository();
//# sourceMappingURL=verification.repository.js.map