import mongoose from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  throw new Error("Please define MONGODB_URI in .env.local");
}

declare global {
  // eslint-disable-next-line no-var
  var _mongooseConn: Promise<typeof mongoose> | undefined;
}

async function connectDB(): Promise<typeof mongoose> {
  // Already connected
  if (mongoose.connection.readyState >= 1) return mongoose;

  // Reuse in-flight connection promise (dev hot-reload safe)
  if (global._mongooseConn) return global._mongooseConn;

  global._mongooseConn = mongoose.connect(MONGODB_URI as string).catch((err) => {
    // Clear cache on failure so the next request retries
    global._mongooseConn = undefined;
    throw err;
  });

  return global._mongooseConn;
}

export default connectDB;
