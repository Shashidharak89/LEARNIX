import mongoose from "mongoose";

let connecting;

export async function connectDB() {
  if (mongoose.connection.readyState === 1) return;

  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!mongoUri) {
    console.warn("MongoDB connection string is not configured.");
    return;
  }

  if (!connecting) {
    connecting = mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000, connectTimeoutMS: 5000 })
      .then(() => console.log("MongoDB connected"))
      .catch(() => console.error("MongoDB connection unavailable"))
      .finally(() => { connecting = undefined; });
  }
  await connecting;
}
