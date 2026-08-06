import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const messagesDir = join(__dirname, "..", "src", "messages");

const SOURCE_LOCALE = "en-CA";
const TARGET_LOCALES = ["pa-Guru-CA", "zh-Hans-CA"];

function flattenKeys(value, prefix = "") {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return prefix ? [prefix] : [];
  }

  return Object.entries(value).flatMap(([key, nested]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (nested !== null && typeof nested === "object" && !Array.isArray(nested)) {
      return flattenKeys(nested, path);
    }
    return [path];
  });
}

function loadMessages(locale) {
  const filePath = join(messagesDir, `${locale}.json`);
  return JSON.parse(readFileSync(filePath, "utf8"));
}

function main() {
  const source = loadMessages(SOURCE_LOCALE);
  const sourceKeys = new Set(flattenKeys(source));
  let hasError = false;
  const warnings = [];

  console.log(`Source locale: ${SOURCE_LOCALE} (${sourceKeys.size} keys)`);

  for (const locale of TARGET_LOCALES) {
    const messages = loadMessages(locale);
    const keys = new Set(flattenKeys(messages));

    const missing = [...sourceKeys].filter((key) => !keys.has(key)).sort();
    const extra = [...keys].filter((key) => !sourceKeys.has(key)).sort();

    if (missing.length > 0) {
      hasError = true;
      console.error(`\nERROR: ${locale} is missing ${missing.length} key(s):`);
      for (const key of missing) {
        console.error(`  - ${key}`);
      }
    } else {
      console.log(`OK: ${locale} has all ${sourceKeys.size} source keys`);
    }

    if (extra.length > 0) {
      warnings.push({ locale, extra });
      console.warn(`\nWARNING: ${locale} has ${extra.length} extra key(s) not in ${SOURCE_LOCALE}:`);
      for (const key of extra) {
        console.warn(`  - ${key}`);
      }
    }
  }

  if (hasError) {
    console.error("\nTranslation key validation failed.");
    process.exit(1);
  }

  console.log("\nTranslation key validation passed.");
  if (warnings.length === 0) {
    console.log("No warnings.");
  }
  process.exit(0);
}

main();
