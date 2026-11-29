import nextEnv from "@next/env";
import mongoose from "mongoose";
import UserLoginInfo from "../src/models/UserLoginInfo.js";
import BackupUser from "../src/models/BackupUser.js";

async function main() {
  nextEnv.loadEnvConfig(process.cwd());
  const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGO_URI or MONGODB_URI must be configured");

  await mongoose.connect(uri);
  try {
    const User = mongoose.models.User || mongoose.model("User", new mongoose.Schema({}, { strict: false }));
    const result = await User.updateMany({}, { $unset: { token: "", tokenCreatedAt: "" } });
    const backupResult = await BackupUser.updateMany({}, { $unset: { token: "", tokenCreatedAt: "" } });
    await UserLoginInfo.createIndexes();
    console.log(`Removed legacy token fields from ${result.modifiedCount ?? 0} user document(s) and ${backupResult.modifiedCount ?? 0} backup document(s). Session indexes are ready.`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error("Auth session migration failed:", error.message);
  process.exitCode = 1;
});
