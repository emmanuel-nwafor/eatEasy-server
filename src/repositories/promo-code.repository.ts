import { Types } from 'mongoose';
import { BaseRepository } from '../core/base.repository';
import { PromoCode } from '../models/PromoCode';
import { IPromoCode, IPaginatedResult } from '../types';

export class PromoCodeRepository extends BaseRepository<IPromoCode> {
  constructor() {
    super(PromoCode);
  }

  async findByCode(code: string): Promise<IPromoCode | null> {
    return this.findOne({ code: code.toUpperCase().trim() });
  }

  async incrementUsage(promoId: string | Types.ObjectId): Promise<IPromoCode | null> {
    return this.model.findByIdAndUpdate(
      promoId,
      { $inc: { usedCount: 1 } },
      { new: true }
    ).exec();
  }

  async findPaginatedPromos(
    page = 1,
    limit = 20,
    isActive?: boolean
  ): Promise<IPaginatedResult<IPromoCode>> {
    const query: any = {};
    if (typeof isActive === 'boolean') {
      query.isActive = isActive;
    }

    const skip = (page - 1) * limit;
    const [promos, total] = await Promise.all([
      this.model
        .find(query)
        .populate('createdBy', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      this.count(query),
    ]);

    return {
      data: promos as any[],
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}

export const promoCodeRepository = new PromoCodeRepository();
