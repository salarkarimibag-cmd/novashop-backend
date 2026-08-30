// ابزار توسعه: یک کاربر موجود را با شماره موبایلش ادمین می‌کند. تنها
// راه رسیدن به اولین ادمین است — هیچ مسیر دیگری (نه ثبت‌نام، نه هیچ
// endpoint‌ای) نمی‌تواند role را admin کند، چون register آن را عمداً
// نادیده می‌گیرد (Mass Assignment، رجوع به auth.service.js).
//
//   npm run make:admin -- 09121234567

import "dotenv/config";

import userRepository from "../repositories/user.repository.js";
import { runScript } from "./runScript.js";

const phone = process.argv[2];

const makeAdmin = async () => {
  if (!phone) {
    throw new Error("شماره موبایل را به‌عنوان آرگومان بده: npm run make:admin -- 09121234567");
  }

  const user = await userRepository.findByPhone(phone);

  if (!user) {
    throw new Error(`کاربری با شماره‌ی ${phone} پیدا نشد`);
  }

  await userRepository.updateById(user._id, { role: "admin" });

  console.log(`✅ ${user.name} (${phone}) الان ادمین است.`);
};

runScript("خطا در ادمین‌کردن کاربر:", makeAdmin);
