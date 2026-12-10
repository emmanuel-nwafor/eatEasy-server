"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.promoCodeRepository = exports.PromoCodeRepository = void 0;
const base_repository_1 = require("../core/base.repository");
const PromoCode_1 = require("../models/PromoCode");
class PromoCodeRepository extends base_repository_1.BaseRepository {
    constructor() {
        super(PromoCode_1.PromoCode);
    }
    async findByCode(code) {
        return this.findOne({ code: code.toUpperCase().trim() });
    }
    async incrementUsage(promoId) {
        return this.model.findByIdAndUpdate(promoId, { $inc: { usedCount: 1 } }, { new: true }).exec();
    }
    async findPaginatedPromos(page = 1, limit = 20, isActive) {
        const query = {};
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
            data: promos,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        };
    }
}
exports.PromoCodeRepository = PromoCodeRepository;
exports.promoCodeRepository = new PromoCodeRepository();
//# sourceMappingURL=promo-code.repository.js.map