import { Types, Document } from 'mongoose';

export interface IReview extends Document {
  orderId: Types.ObjectId;
  customerId: Types.ObjectId;
  restaurantId: Types.ObjectId;
  riderId?: Types.ObjectId;
  restaurantRating: number; // 1 to 5
  restaurantReview?: string;
  riderRating?: number; // 1 to 5
  riderReview?: string;
  vendorReply?: string;
  vendorRepliedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface ICreateReviewInput {
  orderId: string;
  restaurantRating: number;
  restaurantReview?: string;
  riderRating?: number;
  riderReview?: string;
}

export interface IReplyReviewInput {
  reply: string;
}

export interface IReviewFilter {
  restaurantId?: string;
  riderId?: string;
  page?: number;
  limit?: number;
}
