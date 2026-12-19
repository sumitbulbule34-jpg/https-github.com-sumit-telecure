import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import User from '../models/User.js';
import { seedDatabase } from '../seed.js';

let memoryServer = null;

export async function connectDatabase(mongoUri) {
  try {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 2500 });
    console.log('Connected to MongoDB:', mongoUri);
    const count = await User.countDocuments();
    if (count === 0) {
      await seedDatabase();
    }
    return { mode: 'external', uri: mongoUri };
  } catch (err) {
    console.warn(`Local MongoDB at ${mongoUri} unreachable (${err.message}).`);
    console.log('Starting embedded local MongoDB via mongodb-memory-server...');

    const dbPath = path.resolve(process.cwd(), '.mongo-data');
    if (!fs.existsSync(dbPath)) {
      fs.mkdirSync(dbPath, { recursive: true });
    }

    try {
      memoryServer = await MongoMemoryServer.create({
        instance: {
          dbName: 'telecure',
          dbPath,
          storageEngine: 'wiredTiger'
        }
      });
    } catch {
      memoryServer = await MongoMemoryServer.create({
        instance: { dbName: 'telecure' }
      });
    }

    const memUri = memoryServer.getUri();
    await mongoose.connect(memUri);
    console.log('Connected to embedded local MongoDB:', memUri);

    const count = await User.countDocuments();
    if (count === 0) {
      await seedDatabase();
    }
    return { mode: 'embedded', uri: memUri };
  }
}
