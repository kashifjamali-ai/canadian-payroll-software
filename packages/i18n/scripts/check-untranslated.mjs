import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Flags leaf strings in pa/zh that are still identical to English.
 * Missing keys are enforced by check-missing-keys.mjs (hard fail).
 * Identical English values are reported as warnings so regressions are visible
 * while Punjabi/Chinese remain Beta.
 */

const __dirname = dirname(fileURLToPath(import.meta.url));
const messagesDir = join(__dirname, "..", "src", "messages");
const SOURCE = "en-CA";
const TARGETS = ["pa-Guru-CA", "zh-Hans-CA"];
const strict = process.argv.includes("--strict");

const ALLOW_SAME_AS_ENGLISH = new Set([
  "brand.name",
  "app.name",
  "common.currencyCad",
]);

function flattenEntries(value, prefix = "", out = {}) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    if (prefix) out[prefix] = value;
    return out;
  }
  for (const [key, nested] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (nested !== null && typeof nested === "object" && !Array.isArray(nested)) {
      flattenEntries(nested, path, out);
    } else {
      out[path] = nested;
    }
  }
  return out;
}

function load(locale) {
  return JSON.parse(readFileSync(join(messagesDir, `${locale}.json`), "utf8"));
}

const source = flattenEntries(load(SOURCE));
let failed = false;

for (const locale of TARGETS) {
  const target = flattenEntries(load(locale));
  const identical = [];
  for (const [key, enValue] of Object.entries(source)) {
    if (typeof enValue !== "string" || enValue.trim().length < 3) continue;
    if (ALLOW_SAME_AS_ENGLISH.has(key)) continue;
    if (!/[A-Za-z\u0900-\u097F\u0A00-\u0A7F\u4E00-\u9FFF]/.test(enValue)) continue;
    if (target[key] === enValue) identical.push(key);
  }

  console.log(`${locale}: ${identical.length} strings still identical to English`);
  if (identical.length) {
    console.warn(`WARN: ${locale} sample untranslated keys:`);
    for (const key of identical.slice(0, 20)) console.warn(`  - ${key}`);
    if (strict) failed = true;
  }
}

if (failed) {
  console.error("Untranslated-string check failed (--strict).");
  process.exit(1);
}

console.log(
  strict
    ? "Untranslated-string check passed."
    : "Untranslated-string check finished (warnings only; locales marked Beta).",
);
process.exit(0);
