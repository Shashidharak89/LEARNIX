import mongoose from "mongoose";
import nextEnv from "@next/env";
import { searchIndexes } from "../src/lib/search-indexes.mjs";

async function main() {
  nextEnv.loadEnvConfig(process.cwd());
  const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!uri) throw new Error("MongoDB connection is required");

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
    for (const { collection, keys, options } of searchIndexes) {
      await mongoose.connection.collection(collection).createIndex(keys, options);
      console.log(`Search index ready on ${collection}`);
    }
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error("Search index setup failed", error.codeName || error.name);
  process.exitCode = 1;
});
