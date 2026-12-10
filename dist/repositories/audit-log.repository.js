"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.auditLogRepository = exports.AuditLogRepository = void 0;
const mongoose_1 = require("mongoose");
const base_repository_1 = require("../core/base.repository");
const AuditLog_1 = require("../models/AuditLog");
class AuditLogRepository extends base_repository_1.BaseRepository {
    constructor() {
        super(AuditLog_1.AuditLog);
    }
    async findPaginatedLogs(filter) {
        const { page = 1, limit = 20, adminId, action, targetEntity, startDate, endDate } = filter;
        const query = {};
        if (adminId) {
            query.adminId = new mongoose_1.Types.ObjectId(adminId);
        }
        if (action) {
            query.action = action;
        }
        if (targetEntity) {
            query.targetEntity = targetEntity;
        }
        if (startDate || endDate) {
            query.createdAt = {};
            if (startDate)
                query.createdAt.$gte = new Date(startDate);
            if (endDate)
                query.createdAt.$lte = new Date(endDate);
        }
        const skip = (page - 1) * limit;
        const [logs, total] = await Promise.all([
            this.model
                .find(query)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean()
                .exec(),
            this.count(query),
        ]);
        return {
            data: logs,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        };
    }
}
exports.AuditLogRepository = AuditLogRepository;
exports.auditLogRepository = new AuditLogRepository();
//# sourceMappingURL=audit-log.repository.js.map