import mongoose from 'mongoose';

let cachedConnection = globalThis._chargeNovaMongoConn || null;
let cachedPromise = globalThis._chargeNovaMongoPromise || null;

export const connectDB = async () => {
  if (cachedConnection && mongoose.connection.readyState === 1) {
    return cachedConnection;
  }

  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/chargenova';

  if (!cachedPromise) {
    cachedPromise = mongoose
      .connect(uri, {
        serverSelectionTimeoutMS: 8000,
        bufferCommands: false
      })
      .then((conn) => {
        console.log(`🍃 MongoDB Connected: ${conn.connection.host}`);
        cachedConnection = conn;
        globalThis._chargeNovaMongoConn = conn;
        return conn;
      })
      .catch((error) => {
        cachedPromise = null;
        globalThis._chargeNovaMongoPromise = null;
        console.warn(`⚠️ MongoDB Connection Warning: ${error.message}. Operating with in-memory persistence fallback.`);
        return null;
      });
    globalThis._chargeNovaMongoPromise = cachedPromise;
  }

  return cachedPromise;
};
