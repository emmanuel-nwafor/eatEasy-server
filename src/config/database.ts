import mongoose from 'mongoose';
import { config } from './env';
import { resolveMongoUri } from '../utils/mongo-uri';

export const connectDatabase = async (): Promise<void> => {
  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(await resolveMongoUri(config.mongo.uri));
    console.log(`[MongoDB] Connected successfully to database: ${mongoose.connection.name}`);
  } catch (error) {
    console.error('[MongoDB] Connection error:', error);
    // In production we may want to exit, but in dev we log and retry or let caller handle
    if (config.isProduction) {
      process.exit(1);
    }
  }

  mongoose.connection.on('disconnected', () => {
    console.warn('[MongoDB] Disconnected. Attempting reconnection...');
  });

  mongoose.connection.on('error', (err) => {
    console.error('[MongoDB] Connection error event:', err);
  });
};

export const disconnectDatabase = async (): Promise<void> => {
  await mongoose.disconnect();
  console.log('[MongoDB] Disconnected gracefully');
};
