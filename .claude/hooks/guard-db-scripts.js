// PreToolUse hook: اجرای اسکریپت‌هایی را که روی دیتابیس می‌نویسند برای
// Claude ممنوع می‌کند؛ کاربر خودش آن‌ها را در ترمینال اجرا می‌کند.
//
// "deny" است نه "ask": در auto mode جوابِ "ask" ممکن است بدون پرسیدن از
// کاربر تأیید شود (آزمایش شد)، پس فقط "deny" همه‌جا محافظت می‌کند.
//
// MONGODB_URI در .env به Atlas اشاره می‌کند؛ مثلاً `npm run seed` همه‌ی
// محصولات را پاک می‌کند و راه برگشتی ندارد.
//
// ورودی: JSON روی stdin، با tool_input.command (دستوری که Claude می‌خواهد اجرا کند).
// خروجی: اگر دستور خطرناک بود، JSON با permissionDecision: "deny"؛ وگرنه هیچ.

// اسکریپت‌هایی که روی دیتابیس می‌نویسند.
// supportsDryRun فقط برای اسکریپت‌هایی true است که واقعاً isDryRun را
// از runScript.js می‌خوانند. seed و make:admin این حالت را ندارند، پس
// --dry-run هم آن‌ها را امن نمی‌کند.
const DB_SCRIPTS = [
  { npm: "seed", file: "seedProducts", supportsDryRun: false },
  { npm: "make:admin", file: "makeAdmin", supportsDryRun: false },
  { npm: "fix:address-defaults", file: "fixAddressDefaults", supportsDryRun: true },
  { npm: "fix:cart-totals", file: "dropStoredCartTotals", supportsDryRun: true },
  { npm: "update:product-images", file: "updateProductImages", supportsDryRun: true },
];

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// `npm run x --dry-run` فلگ را به npm می‌دهد، نه به اسکریپت؛ اسکریپت
// بدون آن و به‌صورت واقعی اجرا می‌شود. فقط `npm run x -- --dry-run`
// فلگ را به process.argv اسکریپت می‌رساند.
const isRealDryRun = (segment, viaNpm) =>
  viaNpm ? /\s--\s+(?:\S+\s+)*--dry-run\b/.test(segment) : /\s--dry-run\b/.test(segment);

// دستور مرکب (a && b ; c | d) تکه‌تکه بررسی می‌شود تا --dry-run در یک
// تکه، تکه‌ی دیگر را امن جلوه ندهد.
const findDangerousScript = (command) => {
  const segments = command.split(/&&|\|\||[;|\n]/);

  for (const segment of segments) {
    for (const script of DB_SCRIPTS) {
      // بعد از اسم اسکریپت ممکن است گیومه بیاید، مثل bash -c "npm run seed"؛
      // اگر فقط فاصله یا پایان متن قبول شود، همین شکل از hook رد می‌شود.
      const viaNpm = new RegExp(`\\bnpm\\s+run\\s+${escapeRegex(script.npm)}(?=[\\s"'\`)]|$)`).test(segment);
      const viaNode = new RegExp(`${escapeRegex(script.file)}\\.js\\b`).test(segment);

      if (!viaNpm && !viaNode) continue;
      if (script.supportsDryRun && isRealDryRun(segment, viaNpm)) continue;

      return script;
    }
  }

  return null;
};

const readStdin = async () => {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
};

const input = JSON.parse(await readStdin());
const command = input.tool_input?.command ?? "";
const script = findDangerousScript(command);

if (script) {
  const hint = script.supportsDryRun
    ? ` For a safe preview, run \`npm run ${script.npm} -- --dry-run\` first.`
    : "";

  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason:
          `\`${script.npm}\` writes to the MongoDB database in .env (Atlas), so Claude may not run it. ` +
          `Give the user the exact command to run in their own terminal.${hint}`,
      },
    }),
  );
}
