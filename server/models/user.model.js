import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, unique: true, required: true, lowercase: true, trim: true },
    passwordHash: { type: String },
    passwordSalt: { type: String },
    role: { type: String, enum: ["candidate", "evaluator"], default: "candidate" },
    credits: { type: Number, default: 200 },
  },
  { timestamps: true }
);

const User = mongoose.model("User", userSchema);
export default User;
