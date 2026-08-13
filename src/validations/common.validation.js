import * as yup from "yup";
import mongoose from "mongoose";

// رشته‌ای که باید یک ObjectId معتبر مونگو باشد
export const objectId = (message = "شناسه نامعتبر است") =>
  yup
    .string()
    .trim()
    .test(
      "is-object-id",
      message,
      (value) => value === undefined || mongoose.Types.ObjectId.isValid(value),
    );
