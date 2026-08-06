import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const messagesDir = join(__dirname, "..", "src", "messages");
const en = JSON.parse(readFileSync(join(messagesDir, "en-CA.json"), "utf8"));
const zh = structuredClone(en);

zh.app.tagline = "\u8F93\u5165\u5DE5\u65F6\u3002WageHub \u5E2E\u60A8\u5904\u7406\u5176\u4F59\u3002";
zh.nav.dashboard = "\u4EEA\u8868\u677F";
zh.nav.employees = "\u5458\u5DE5";
zh.nav.payroll = "\u5DE5\u8D44";
zh.nav.companySettings = "\u516C\u53F8\u8BBE\u7F6E";
zh.nav.reports = "\u62A5\u8868";
zh.nav.clients = "\u5BA2\u6237";
zh.auth.login = "\u767B\u5F55";
zh.auth.logout = "\u9000\u51FA";
zh.auth.security = "\u5B89\u5168";
zh.company.switcherLabel = "\u516C\u53F8";
zh.language.label = "\u8BED\u8A00";
zh.language.zhHansCA = "\u7B80\u4F53\u4E2D\u6587";
zh.dashboard.welcome = "\u6B22\u8FCE\u4F7F\u7528 WageHub";

writeFileSync(join(messagesDir, "zh-Hans-CA.json"), `${JSON.stringify(zh, null, 2)}\n`, "utf8");
console.log("Synced zh-Hans-CA.json from en-CA with Chinese chrome overlays.");
