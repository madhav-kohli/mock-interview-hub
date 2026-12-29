import mongoose from "mongoose";

let lastDbError = null;

export function getDbStatus() {
  const state = mongoose.connection.readyState;
  const labels = { 0: "disconnected", 1: "connected", 2: "connecting", 3: "disconnecting" };
  return { state: labels[state] || "unknown", connected: state === 1, lastErrorCode: lastDbError };
}

const connectDb = async () => {
  const uri = process.env.MONGODB_URL?.trim();
  if (!uri) {
    lastDbError = "MISSING_MONGODB_URL";
    console.warn("MONGODB_URL is not set; using fallback JWT memory store until configured.");
    return;
  }
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    lastDbError = null;
    console.log("DataBase Connected");
  } catch (error) {
    lastDbError = error?.name || "CONNECTION_FAILED";
    console.error("DataBase Error:", error?.name || "unknown");
  }
};

export default connectDb;
