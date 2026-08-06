import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const messagesDir = join(__dirname, "..", "src", "messages");
const en = JSON.parse(readFileSync(join(messagesDir, "en-CA.json"), "utf8"));
const pa = structuredClone(en);

// Overlay a small set of Gurmukhi chrome labels via unicode escapes.
pa.app.tagline =
  "\u0A18\u0A70\u0A1F\u0A47 \u0A26\u0A30\u0A1C \u0A15\u0A30\u0A4B\u0964 \u0A2C\u0A3E\u0A15\u0A40 WageHub \u0A15\u0A30\u0A47\u0A17\u0A3E\u0964";
pa.nav.dashboard = "\u0A21\u0A48\u0A38\u0A3C\u0A2C\u0A4B\u0A30\u0A21";
pa.nav.employees = "\u0A15\u0A30\u0A2E\u0A1A\u0A3E\u0A30\u0A40";
pa.nav.payroll = "\u0A2A\u0A47\u0A30\u0A4B\u0A32";
pa.nav.companySettings = "\u0A15\u0A70\u0A2A\u0A28\u0A40 \u0A38\u0A48\u0A1F\u0A3F\u0A70\u0A17\u0A3E\u0A02";
pa.nav.reports = "\u0A30\u0A3F\u0A2A\u0A4B\u0A30\u0A1F\u0A3E\u0A02";
pa.nav.health = "\u0A38\u0A3F\u0A39\u0A24";
pa.auth.login = "\u0A32\u0A3E\u0A17\u0A07\u0A28";
pa.auth.logout = "\u0A32\u0A3E\u0A17\u0A06\u0A09\u0A1F";
pa.auth.security = "\u0A38\u0A41\u0A30\u0A71\u0A16\u0A3F\u0A06";
pa.company.switcherLabel = "\u0A15\u0A70\u0A2A\u0A28\u0A40";
pa.language.label = "\u0A2D\u0A3E\u0A38\u0A3C\u0A3E";
pa.language.paGuruCA = "\u0A2A\u0A70\u0A1C\u0A3E\u0A2C\u0A40";
pa.dashboard.welcome =
  "WageHub \u0A35\u0A3F\u0A71\u0A1A \u0A1C\u0A40 \u0A06\u0A07\u0A06\u0A02 \u0A28\u0A42\u0A70";

writeFileSync(join(messagesDir, "pa-Guru-CA.json"), `${JSON.stringify(pa, null, 2)}\n`, "utf8");
console.log("Synced pa-Guru-CA.json from en-CA with Gurmukhi chrome overlays.");
