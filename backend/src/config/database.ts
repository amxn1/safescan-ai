import mongoose from 'mongoose';
import { env } from './env.js';

let memoryServer: { stop: () => Promise<boolean>; getUri: () => string } | null = null;
let dbMode: 'mongodb' | 'in_memory' = 'mongodb';

export function getDatabaseMode(): 'mongodb' | 'in_memory' {
  return dbMode;
}

export async function connectDatabase(): Promise<void> {
  mongoose.set('strictQuery', true);

  try {
    await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 2500,
    });
    dbMode = 'mongodb';
    console.log(`[DB] Connected to MongoDB at ${env.MONGODB_URI}`);
    return;
  } catch (err) {
    if (!env.ALLOW_IN_MEMORY_DB || env.NODE_ENV === 'production') {
      console.error('[DB] Failed to connect to MongoDB:', err);
      throw err;
    }

    console.warn(
      '[DB] Local MongoDB unavailable; starting ephemeral mongodb-memory-server for development...'
    );
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const ms = await MongoMemoryServer.create();
    memoryServer = ms;
    const uri = ms.getUri();
    await mongoose.connect(uri);
    dbMode = 'in_memory';
    console.log('[DB] Connected to ephemeral in-memory MongoDB instance');
  }
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
