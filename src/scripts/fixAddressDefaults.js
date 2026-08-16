// اسکریپت تعمیر: برگرداندن قرارداد «دقیقاً یک آدرس پیش‌فرض».
//
// دو حالت خرابی را درست می‌کند:
//   - صفر آدرس پیش‌فرض: از باگی که با یک ویرایش ساده، آدرس پیش‌فرض را
//     از پیش‌فرض درمی‌آورد. باگ رفع شده ولی داده قبلی خودش درست نمی‌شود.
//   - چند آدرس پیش‌فرض: از مسابقه‌ای که چند درخواست همزمانِ ساخت آدرس
//     ایجاد می‌کرد. جدیدترین نگه داشته و بقیه غیرپیش‌فرض می‌شوند.
//
// **قبل از دیپلوی این نسخه اجرا شود.** مدل آدرس حالا یک ایندکس یکتای
// شرطی روی { user, isDefault: true } دارد و اگر داده موجود آن را نقض
// کند، ساخت ایندکس شکست می‌خورد و برنامه بی‌سر و صدا بدون آن تضمین
// بالا می‌آید.
//
//   npm run fix:address-defaults             اعمال تغییرات
//   npm run fix:address-defaults -- --dry-run   فقط گزارش، بدون تغییر

import "dotenv/config";

import Address from "../models/address.model.js";
import addressRepository from "../repositories/address.repository.js";
import { runScript, isDryRun } from "./runScript.js";

// برای هر کاربر می‌شمارد چند آدرس دارد و چند تایشان پیش‌فرض‌اند
const groupByUser = async () => {
  return await Address.aggregate([
    {
      $group: {
        _id: "$user",
        total: { $sum: 1 },
        defaults: { $sum: { $cond: ["$isDefault", 1, 0] } },
      },
    },
  ]);
};

const fixAddressDefaults = async () => {
  const groups = await groupByUser();

  const missingDefault = groups.filter((group) => group.defaults === 0);
  const multipleDefaults = groups.filter((group) => group.defaults > 1);

  console.log(`کاربران دارای آدرس: ${groups.length}`);
  console.log(`کاربران بدون آدرس پیش‌فرض: ${missingDefault.length}`);
  console.log(`کاربران با چند آدرس پیش‌فرض: ${multipleDefaults.length}`);

  // چند پیش‌فرض اول تعمیر می‌شود: تا وقتی این حالت وجود دارد، ایندکس
  // یکتای شرطی روی { user, isDefault: true } اصلاً ساخته نمی‌شود.
  for (const group of multipleDefaults) {
    const userId = group._id;

    // همان ترتیبی که برنامه استفاده می‌کند: { isDefault: -1,
    // createdAt: -1 } و انتخاب اولی — یعنی جدیدترین آدرسِ پیش‌فرض
    const addresses = await addressRepository.findByUser(userId);
    const keep = addresses[0];

    const demote = addresses
      .filter((address) => address.isDefault && !address._id.equals(keep._id))
      .map((address) => address._id);

    console.log(`\n  کاربر ${userId} → ${group.defaults} آدرس پیش‌فرض دارد`);
    console.log(`     نگه داشته می‌شود : ${keep._id}`);
    console.log(`     غیرپیش‌فرض می‌شود: ${demote.join(", ")}`);

    if (!isDryRun) {
      await addressRepository.demoteMany(demote);
    }
  }

  if (multipleDefaults.length > 0) console.log("");

  for (const group of missingDefault) {
    const userId = group._id;

    // همان مسیری که addressService.remove استفاده می‌کند تا رفتار
    // تعمیر با رفتار عادی برنامه یکسان باشد:
    // مرتب‌سازی { isDefault: -1, createdAt: -1 } و انتخاب اولی
    const addresses = await addressRepository.findByUser(userId);

    if (addresses.length === 0) continue;

    const target = addresses[0];

    console.log(
      `  کاربر ${userId} (${group.total} آدرس) → آدرس ${target._id} پیش‌فرض می‌شود`,
    );

    if (!isDryRun) {
      await addressRepository.update(target._id, { isDefault: true });
    }
  }

  const total = missingDefault.length + multipleDefaults.length;

  if (total === 0) {
    console.log("\nهیچ داده خرابی پیدا نشد.");
  } else if (isDryRun) {
    console.log(
      `\n${total} کاربر نیاز به تعمیر دارند. برای اعمال، بدون --dry-run اجرا کن.`,
    );
  } else {
    console.log(`\n✅ ${total} کاربر تعمیر شدند.`);
  }
};

runScript("خطا در تعمیر آدرس‌های پیش‌فرض:", fixAddressDefaults);
