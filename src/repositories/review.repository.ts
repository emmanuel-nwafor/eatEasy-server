import { Types } from 'mongoose';
import { BaseRepository } from '../core/base.repository';
import { Review } from '../models/Review';
import { IReview, IPaginatedResult, IReviewFilter } from '../types';

export class ReviewRepository extends BaseRepository<IReview> {
  constructor() {
    super(Review);
  }

  async findByOrderId(orderId: string | Types.ObjectId): Promise<IReview | null> {
    return this.findOne({ orderId: new Types.ObjectId(orderId.toString()) });
  }

  async findPaginatedReviews(
    filter: IReviewFilter,
    page = 1,
    limit = 20
  ): Promise<IPaginatedResult<IReview>> {
    const query: any = {};
    if (filter.restaurantId) {
      query.restaurantId = new Types.ObjectId(filter.restaurantId);
    }
    if (filter.riderId) {
      query.riderId = new Types.ObjectId(filter.riderId);
    }

    const skip = (page - 1) * limit;
    const [reviews, total] = await Promise.all([
      this.model
        .find(query)
        .populate('customerId', 'name avatar')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      this.count(query),
    ]);

    return {
      data: reviews as any[],
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getRestaurantRatingStats(restaurantId: string | Types.ObjectId): Promise<{ average: number; count: number }> {
    const result = await this.model.aggregate([
      { $match: { restaurantId: new Types.ObjectId(restaurantId.toString()) } },
      {
        $group: {
          _id: null,
          avgRating: { $avg: '$restaurantRating' },
          count: { $sum: 1 },
        },
      },
    ]);

    if (!result || result.length === 0) {
      return { average: 5.0, count: 0 };
    }

    return {
      average: Math.round(result[0].avgRating * 10) / 10,
      count: result[0].count,
    };
  }

  async getRiderRatingStats(riderId: string | Types.ObjectId): Promise<{ average: number; count: number }> {
    const result = await this.model.aggregate([
      { $match: { riderId: new Types.ObjectId(riderId.toString()), riderRating: { $exists: true, $ne: null } } },
      {
        $group: {
          _id: null,
          avgRating: { $avg: '$riderRating' },
          count: { $sum: 1 },
        },
      },
    ]);

    if (!result || result.length === 0) {
      return { average: 5.0, count: 0 };
    }

    return {
      average: Math.round(result[0].avgRating * 10) / 10,
      count: result[0].count,
    };
  }
}

export const reviewRepository = new ReviewRepository();
