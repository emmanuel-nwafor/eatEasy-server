import { Types } from 'mongoose';
import { BaseRepository } from '../core/base.repository';
import { AuditLog } from '../models/AuditLog';
import { IAuditLog, IAuditLogFilter, IPaginatedResult } from '../types';

export class AuditLogRepository extends BaseRepository<IAuditLog> {
  constructor() {
    super(AuditLog);
  }

  async findPaginatedLogs(
    filter: IAuditLogFilter
  ): Promise<IPaginatedResult<IAuditLog>> {
    const { page = 1, limit = 20, adminId, action, targetEntity, startDate, endDate } = filter;
    const query: any = {};

    if (adminId) {
      query.adminId = new Types.ObjectId(adminId);
    }
    if (action) {
      query.action = action;
    }
    if (targetEntity) {
      query.targetEntity = targetEntity;
    }
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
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
      data: logs as any[],
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}

export const auditLogRepository = new AuditLogRepository();
