import mongoose, { Schema } from 'mongoose';
import { IConversation, IConversationParticipant, ConversationType, UserRole } from '../types';

const ParticipantSchema = new Schema<IConversationParticipant>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: Object.values(UserRole), required: true },
    unreadCount: { type: Number, default: 0 },
  },
  { _id: false }
);

const ConversationSchema = new Schema<IConversation>(
  {
    type: {
      type: String,
      enum: Object.values(ConversationType),
      required: true,
    },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', index: true },
    participants: [ParticipantSchema],
    lastMessage: {
      text: { type: String },
      senderId: { type: Schema.Types.ObjectId, ref: 'User' },
      timestamp: { type: Date },
    },
  },
  {
    timestamps: true,
  }
);

ConversationSchema.index({ 'participants.userId': 1 });

export const Conversation = mongoose.model<IConversation>('Conversation', ConversationSchema);
