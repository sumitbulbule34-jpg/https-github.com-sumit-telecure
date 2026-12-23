import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import User from '../models/User.js';
import { seedDatabase } from '../seed.js';

let memoryServer = null;

export async function connectDatabase(mongoUri) {
  if (!mongoUri) {
    throw new Error('MONGODB_URI must be configured.');
  }

  let mode = 'external';
  try {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 2500 });
    console.log('Connected to MongoDB:', mongoUri);
  } catch (err) {
    if (process.env.NODE_ENV === 'production') {
      throw err;
    }
    console.warn(`Local MongoDB at ${mongoUri} unreachable (${err.message}).`);
    console.log('Starting embedded local MongoDB via mongodb-memory-server...');

    const dbPath = path.resolve(process.cwd(), '.mongo-data');
    if (!fs.existsSync(dbPath)) {
      fs.mkdirSync(dbPath, { recursive: true });
    }

    memoryServer = await MongoMemoryServer.create({
      instance: {
        dbName: 'telecure',
        dbPath,
        storageEngine: 'wiredTiger'
      }
    });

    const memUri = memoryServer.getUri();
    await mongoose.connect(memUri);
    console.log('Connected to embedded local MongoDB:', memUri);
    mode = 'embedded';
  }

  const userCount = await User.countDocuments();
  if (userCount === 0 && process.env.NODE_ENV !== 'production') {
    await seedDatabase();
  } else if (userCount === 0) {
    console.warn('No users found. Create the first admin account using `npm run create-admin`.');
  }

  return { mode, uri: mongoose.connection.host };
}
