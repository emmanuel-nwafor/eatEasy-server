import { BaseRepository } from '../core/base.repository';
import { Restaurant } from '../models/Restaurant';
import { escapeRegex } from '../utils/security.util';
import { IRestaurant, IRestaurantFilterQuery, IPaginatedResult } from '../types';

export class RestaurantRepository extends BaseRepository<IRestaurant> {
  constructor() {
    super(Restaurant);
  }

  async findByOwnerId(ownerId: string): Promise<IRestaurant | null> {
    return this.findOne({ ownerId });
  }

  async searchRestaurants(filter: IRestaurantFilterQuery): Promise<IPaginatedResult<IRestaurant>> {
    const page = filter.page || 1;
    const limit = filter.limit || 20;
    const skip = (page - 1) * limit;

    const query: any = {};
    if (filter.search) {
      query.name = { $regex: escapeRegex(filter.search), $options: 'i' };
    }
    if (filter.cuisine) {
      query.cuisines = { $in: [filter.cuisine] };
    }
    if (typeof filter.isOpen === 'boolean') {
      query.isOpen = filter.isOpen;
    }

    const [restaurants, total] = await Promise.all([
      this.model.find(query).sort({ isFeatured: -1, rating: -1 }).skip(skip).limit(limit).lean().exec(),
      this.count(query),
    ]);

    return {
      data: restaurants as any[],
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async toggleOpenStatus(restaurantId: string): Promise<IRestaurant | null> {
    const restaurant = await this.findById(restaurantId);
    if (!restaurant) return null;
    restaurant.isOpen = !restaurant.isOpen;
    return restaurant.save();
  }

  async toggleFeatured(restaurantId: string): Promise<IRestaurant | null> {
    const restaurant = await this.findById(restaurantId);
    if (!restaurant) return null;
    restaurant.isFeatured = !restaurant.isFeatured;
    return restaurant.save();
  }

  async findPaginatedWithOwners(page = 1, limit = 20, search?: string): Promise<IPaginatedResult<IRestaurant>> {
    const skip = (page - 1) * limit;
    const query: any = {};
    if (search) {
      query.name = { $regex: escapeRegex(search), $options: 'i' };
    }

    const [restaurants, total] = await Promise.all([
      this.model
        .find(query)
        .populate('ownerId', 'name email phone avatar')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      this.count(query),
    ]);

    return {
      data: restaurants as any[],
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async updateRating(restaurantId: string, rating: number, ratingCount: number): Promise<IRestaurant | null> {
    return this.model.findByIdAndUpdate(
      restaurantId,
      { $set: { rating, ratingCount } },
      { new: true }
    ).exec();
  }
}

export const restaurantRepository = new RestaurantRepository();
