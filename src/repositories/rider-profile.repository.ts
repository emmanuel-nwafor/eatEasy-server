import { Types } from 'mongoose';
import { BaseRepository } from '../core/base.repository';
import { RiderProfile } from '../models/RiderProfile';
import { IRiderProfile } from '../types';

export class RiderProfileRepository extends BaseRepository<IRiderProfile> {
  constructor() {
    super(RiderProfile);
  }

  async findByUserId(userId: string | Types.ObjectId): Promise<IRiderProfile | null> {
    const userObjectId = typeof userId === 'string' ? new Types.ObjectId(userId) : userId;
    return this.findOne({ userId: userObjectId });
  }

  async updateLocation(
    userId: string,
    longitude: number,
    latitude: number
  ): Promise<IRiderProfile | null> {
    return this.model
      .findOneAndUpdate(
        { userId: new Types.ObjectId(userId) },
        {
          $set: {
            currentLocation: {
              type: 'Point',
              coordinates: [longitude, latitude],
            },
          },
        },
        { new: true, upsert: true }
      )
      .exec();
  }

  async toggleAvailability(userId: string): Promise<IRiderProfile | null> {
    const profile = await this.findByUserId(userId);
    if (!profile) return null;
    profile.isAvailable = !profile.isAvailable;
    return profile.save();
  }

  async findAllWithUser(): Promise<any[]> {
    return this.model
      .find()
      .populate('userId', 'name phone avatar isOnline isBlocked')
      .lean()
      .exec();
  }

  async clearActiveOrder(userId: string | Types.ObjectId): Promise<IRiderProfile | null> {
    const userObjectId = typeof userId === 'string' ? new Types.ObjectId(userId) : userId;
    return this.model
      .findOneAndUpdate(
        { userId: userObjectId },
        { $set: { activeOrderId: null, isAvailable: true } },
        { new: true }
      )
      .exec();
  }

  async assignActiveOrder(
    userId: string | Types.ObjectId,
    orderId: string | Types.ObjectId
  ): Promise<IRiderProfile | null> {
    const userObjectId = typeof userId === 'string' ? new Types.ObjectId(userId) : userId;
    const orderObjectId = typeof orderId === 'string' ? new Types.ObjectId(orderId) : orderId;
    return this.model
      .findOneAndUpdate(
        { userId: userObjectId },
        { $set: { activeOrderId: orderObjectId, isAvailable: false } },
        { new: true }
      )
      .exec();
  }

  async updateRating(userId: string | Types.ObjectId, rating: number, ratingCount: number): Promise<IRiderProfile | null> {
    const userObjectId = typeof userId === 'string' ? new Types.ObjectId(userId) : userId;
    return this.model
      .findOneAndUpdate(
        { userId: userObjectId },
        { $set: { rating, ratingCount } },
        { new: true }
      )
      .exec();
  }
}

export const riderProfileRepository = new RiderProfileRepository();
