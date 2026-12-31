import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    phone: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    password: {
      type: String,
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    avatar: {
      type: String,
      default: "",
    },

    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
    },

    // نسخه‌ی توکن‌های معتبر این کاربر. هر توکن نسخه‌ی زمان صدورش را دارد و
    // با بالا رفتن این عدد، همه‌ی توکن‌های قبلی رد می‌شوند.
    tokenVersion: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  },
);

// tokenVersion جزئیات داخلی احراز هویت است و جایی در پاسخ API ندارد
userSchema.set("toJSON", {
  transform: (_doc, json) => {
    delete json.tokenVersion;

    return json;
  },
});

const User = mongoose.model("User", userSchema);

export default User;
