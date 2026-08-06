/**
 * Align pa/zh status vocab with en domain labels; translate new Sprint 2 keys.
 * Punjabi values use Unicode escapes to avoid encoding corruption.
 */
import fs from "node:fs";

const en = JSON.parse(fs.readFileSync("packages/i18n/src/messages/en-CA.json", "utf8"));
const pa = JSON.parse(fs.readFileSync("packages/i18n/src/messages/pa-Guru-CA.json", "utf8"));
const zh = JSON.parse(fs.readFileSync("packages/i18n/src/messages/zh-Hans-CA.json", "utf8"));

function deepFill(src, dst) {
  if (typeof src !== "object" || src === null || Array.isArray(src)) {
    return dst !== undefined ? dst : src;
  }
  const out = { ...(typeof dst === "object" && dst && !Array.isArray(dst) ? dst : {}) };
  for (const k of Object.keys(src)) out[k] = deepFill(src[k], out[k]);
  return out;
}

const paStatus = {
  DRAFT: "\u0A21\u0A30\u0A3E\u0A2B\u0A1F",
  ENTER_PAY: "\u0A24\u0A28\u0A16\u0A3E\u0A39 \u0A26\u0A30\u0A1C \u0A15\u0A30\u0A4B",
  REVIEW: "\u0A38\u0A2E\u0A40\u0A16\u0A3F\u0A06",
  APPROVED: "\u0A2E\u0A28\u0A1C\u0A3C\u0A42\u0A30",
  COMPLETED: "\u0A2A\u0A42\u0A30\u0A3E",
  VOIDED: "\u0A30\u0A71\u0A26",
  REVERSED: "\u0A09\u0A32\u0A1F\u0A3E\u0A07\u0A06",
  ADJUSTMENT: "\u0A38\u0A2E\u0A3E\u0A2F\u0A4B\u0A1C\u0A28",
};

const zhStatus = {
  DRAFT: "\u8349\u7A3F",
  ENTER_PAY: "\u5F55\u5165\u85AA\u916C",
  REVIEW: "\u5BA1\u6838",
  APPROVED: "\u5DF2\u6279\u51C6",
  COMPLETED: "\u5DF2\u5B8C\u6210",
  VOIDED: "\u5DF2\u4F5C\u5E9F",
  REVERSED: "\u5DF2\u51B2\u9500",
  ADJUSTMENT: "\u8C03\u6574",
};

const paCompanyStatus = {
  PROSPECT: "\u0A38\u0A70\u0A2D\u0A3E\u0A35\u0A40",
  ONBOARDING: "\u0A14\u0A28\u0A2C\u0A4B\u0A30\u0A21\u0A3F\u0A70\u0A17",
  ACTIVE: "\u0A38\u0A30\u0A17\u0A30\u0A2E",
  INACTIVE: "\u0A05\u0A15\u0A3F\u0A30\u0A3F\u0A06\u0A38\u0A3C\u0A40\u0A32",
  ARCHIVED: "\u0A05\u0A30\u0A15\u0A3E\u0A08\u0A35",
};

const zhCompanyStatus = {
  PROSPECT: "\u6F5C\u5728\u5BA2\u6237",
  ONBOARDING: "\u5165\u9A7B\u4E2D",
  ACTIVE: "\u6D3B\u8DC3",
  INACTIVE: "\u505C\u7528",
  ARCHIVED: "\u5DF2\u5F52\u6863",
};

const paOrgType = {
  EMPLOYER: "\u0A2E\u0A3E\u0A32\u0A15",
  ACCOUNTING_FIRM: "\u0A32\u0A47\u0A16\u0A3E \u0A2B\u0A30\u0A2E",
};

const zhOrgType = {
  EMPLOYER: "\u96C7\u4E3B",
  ACCOUNTING_FIRM: "\u4F1A\u8BA1\u5E08\u4E8B\u52A1\u6240",
};

const filledPa = deepFill(en, pa);
const filledZh = deepFill(en, zh);

filledPa.payrollWorkflow.statusLabels = paStatus;
filledZh.payrollWorkflow.statusLabels = zhStatus;
filledPa.options.payRunStatus = { ...paStatus };
filledZh.options.payRunStatus = { ...zhStatus };
filledPa.options.companyStatus = paCompanyStatus;
filledZh.options.companyStatus = zhCompanyStatus;
filledPa.options.orgType = paOrgType;
filledZh.options.orgType = zhOrgType;

Object.assign(filledPa.clients, {
  colName: "\u0A28\u0A3E\u0A2E",
  colProvince: "\u0A38\u0A42\u0A2C\u0A3E",
  colStatus: "\u0A38\u0A25\u0A3F\u0A24\u0A40",
  enterWorkspace:
    "\u0A15\u0A32\u0A3E\u0A07\u0A70\u0A1F \u0A35\u0A30\u0A15\u0A38\u0A2A\u0A47\u0A38 \u0A35\u0A3F\u0A71\u0A1A \u0A1C\u0A3E\u0A13",
  openClientProfile: "\u0A15\u0A32\u0A3E\u0A07\u0A70\u0A1F \u0A2A\u0A4D\u0A30\u0A4B\u0A2B\u0A3E\u0A08\u0A32",
});
Object.assign(filledZh.clients, {
  colName: "\u540D\u79F0",
  colProvince: "\u7701\u4EFD",
  colStatus: "\u72B6\u6001",
  enterWorkspace: "\u8FDB\u5165\u5BA2\u6237\u5DE5\u4F5C\u533A",
  openClientProfile: "\u5BA2\u6237\u8D44\u6599",
});

fs.writeFileSync(
  "packages/i18n/src/messages/pa-Guru-CA.json",
  JSON.stringify(filledPa, null, 2) + "\n",
);
fs.writeFileSync(
  "packages/i18n/src/messages/zh-Hans-CA.json",
  JSON.stringify(filledZh, null, 2) + "\n",
);
console.log("status labels + companyStatus synced");
