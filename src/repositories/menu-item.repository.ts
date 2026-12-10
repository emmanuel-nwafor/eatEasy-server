import { Types } from 'mongoose';
import { BaseRepository } from '../core/base.repository';
import { MenuItem } from '../models/MenuItem';
import { IMenuItem } from '../types';

export class MenuItemRepository extends BaseRepository<IMenuItem> {
  constructor() {
    super(MenuItem);
  }

  async findByRestaurantId(restaurantId: string, onlyAvailable = true): Promise<IMenuItem[]> {
    const filter: any = { restaurantId: new Types.ObjectId(restaurantId) };
    if (onlyAvailable) {
      filter.isAvailable = true;
    }
    return this.find(filter);
  }

  async findAvailableItemsByIds(itemIds: string[], restaurantId: string): Promise<IMenuItem[]> {
    const objectIds = itemIds.map((id) => new Types.ObjectId(id));
    return this.find({
      _id: { $in: objectIds },
      restaurantId: new Types.ObjectId(restaurantId),
      isAvailable: true,
    });
  }

  async findByIdAndRestaurantId(menuItemId: string, restaurantId: string): Promise<IMenuItem | null> {
    return this.findOne({
      _id: new Types.ObjectId(menuItemId),
      restaurantId: new Types.ObjectId(restaurantId),
    });
  }

  async findPopular(limit = 20): Promise<IMenuItem[]> {
    return MenuItem.find({ isAvailable: true })
      .sort({ isPopular: -1, rating: -1, reviewsCount: -1 })
      .limit(limit)
      .populate('restaurantId', 'name logo banner deliveryFee estimatedDeliveryTimeMin rating')
      .lean() as unknown as IMenuItem[];
  }

  async findJustForYou(limit = 10): Promise<IMenuItem[]> {
    return MenuItem.find({ isAvailable: true })
      .sort({ isJustForYou: -1, rating: -1 })
      .limit(limit)
      .populate('restaurantId', 'name logo banner deliveryFee estimatedDeliveryTimeMin rating')
      .lean() as unknown as IMenuItem[];
  }

  async findByIdWithRestaurant(id: string): Promise<IMenuItem | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    return MenuItem.findById(new Types.ObjectId(id))
      .populate('restaurantId', 'name logo banner deliveryFee estimatedDeliveryTimeMin rating isOpen address')
      .lean() as unknown as (IMenuItem | null);
  }

  async getCategoriesWithCounts(): Promise<{ name: string; count: number; imageUrl?: string }[]> {
    const results = await MenuItem.aggregate([
      { $match: { isAvailable: true } },
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 },
          firstImage: { $first: '$image' },
        },
      },
      { $sort: { count: -1 } },
    ]);

    return results.map((r) => ({
      name: r._id,
      count: r.count,
      imageUrl: r.firstImage,
    }));
  }
}

export const menuItemRepository = new MenuItemRepository();
