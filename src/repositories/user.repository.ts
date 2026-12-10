import { BaseRepository } from '../core/base.repository';
import { User } from '../models/User';
import { IUser, IPaginatedResult, QueryFilter } from '../types';

export class UserRepository extends BaseRepository<IUser> {
  constructor() {
    super(User);
  }

  async findByEmail(email: string): Promise<IUser | null> {
    return this.findOne({ email: email.toLowerCase().trim() });
  }

  async findByEmailWithPassword(email: string): Promise<IUser | null> {
    return this.model.findOne({ email: email.toLowerCase().trim() }).select('+password').exec() as any;
  }

  async findByIdWithPin(userId: string): Promise<IUser | null> {
    return this.model.findById(userId).select('+transactionPin').exec() as any;
  }

  async findByGoogleId(googleId: string): Promise<IUser | null> {
    return this.findOne({ googleId });
  }

  async setOnlineStatus(userId: string, isOnline: boolean): Promise<IUser | null> {
    return this.updateById(userId, { $set: { isOnline } });
  }

  async updatePushToken(userId: string, pushToken: string): Promise<IUser | null> {
    return this.updateById(userId, { $set: { pushToken } });
  }

  async toggleBlockedStatus(userId: string, isBlocked: boolean): Promise<IUser | null> {
    return this.updateById(userId, { $set: { isBlocked } });
  }

  async findPaginatedUsers(filter: QueryFilter<IUser>, page = 1, limit = 20): Promise<IPaginatedResult<IUser>> {
    const skip = (page - 1) * limit;

    const [users, total] = await Promise.all([
      this.model
        .find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      this.count(filter),
    ]);

    return {
      data: users as any[],
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getUserCounts(): Promise<{ total: number; customers: number; restaurants: number; riders: number }> {
    const counts = await this.model.aggregate([
      {
        $group: {
          _id: '$role',
          count: { $sum: 1 },
        },
      },
    ]);

    const result = {
      total: 0,
      customers: 0,
      restaurants: 0,
      riders: 0,
    };

    for (const item of counts) {
      result.total += item.count;
      if (item._id === 'CUSTOMER') result.customers = item.count;
      if (item._id === 'RESTAURANT') result.restaurants = item.count;
      if (item._id === 'RIDER') result.riders = item.count;
    }

    return result;
  }

  async findByReferralCode(code: string): Promise<IUser | null> {
    return this.findOne({ referralCode: code.toUpperCase().trim() });
  }

  async updateCustomRole(userId: string, customRoleId?: any): Promise<IUser | null> {
    return this.updateById(userId, { $set: { customRoleId: customRoleId || null } });
  }
}

export const userRepository = new UserRepository();
