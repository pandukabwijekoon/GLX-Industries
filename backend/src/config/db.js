import mongoose from 'mongoose';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let embeddedMongoServer = null;

const dropLegacySkuIndex = async () => {
    try {
        await mongoose.connection.db.collection('products').dropIndex('sku_1');
        console.log('✓ Successfully dropped old non-sparse sku_1 index');
    } catch (_) {
        // Index doesn't exist or already dropped
    }
};

const connectDB = async () => {
    if (mongoose.connection.readyState === 1) {
        return mongoose.connection;
    }

    const primaryUri = process.env.MONGO_URI;

    if (primaryUri) {
        try {
            const conn = await mongoose.connect(primaryUri, {
                serverSelectionTimeoutMS: 6000,
            });
            console.log(`✓ MongoDB Connected: ${conn.connection.host}`);
            await dropLegacySkuIndex();
            return conn;
        } catch (error) {
            console.warn(`⚠ Primary MONGO_URI connection failed: ${error.message}`);
            if (process.env.VERCEL) {
                throw error;
            }
            if (process.env.NODE_ENV === 'production') {
                process.exit(1);
            }
        }
    } else if (process.env.VERCEL) {
        throw new Error('MONGO_URI environment variable is not configured on Vercel');
    }

    // Development fallback: start embedded local MongoDB server persisted in backend/.data/mongodb
    try {
        console.log('⟳ Starting embedded local MongoDB server for development...');
        const { MongoMemoryServer } = await import('mongodb-memory-server');
        const dbPath = path.join(__dirname, '../../.data/mongodb');
        fs.mkdirSync(dbPath, { recursive: true });

        try {
            embeddedMongoServer = await MongoMemoryServer.create({
                instance: {
                    dbPath,
                    storageEngine: 'wiredTiger',
                },
            });
        } catch (_) {
            embeddedMongoServer = await MongoMemoryServer.create();
        }

        const localUri = embeddedMongoServer.getUri('glx_erp');
        const conn = await mongoose.connect(localUri);
        console.log(`✓ Embedded Local MongoDB Connected: ${localUri}`);
        await dropLegacySkuIndex();
        return conn;
    } catch (fallbackErr) {
        console.error(`✗ Embedded MongoDB Startup Error: ${fallbackErr.message}`);
        process.exit(1);
    }
};

export default connectDB;
