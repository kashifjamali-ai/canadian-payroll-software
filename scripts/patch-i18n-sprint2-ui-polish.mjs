import fs from "node:fs";

const enPath = "packages/i18n/src/messages/en-CA.json";
const paPath = "packages/i18n/src/messages/pa-Guru-CA.json";
const zhPath = "packages/i18n/src/messages/zh-Hans-CA.json";

const en = JSON.parse(fs.readFileSync(enPath, "utf8"));
const pa = JSON.parse(fs.readFileSync(paPath, "utf8"));
const zh = JSON.parse(fs.readFileSync(zhPath, "utf8"));

function deepFill(src, dst) {
  if (typeof src !== "object" || src === null || Array.isArray(src)) {
    return dst !== undefined ? dst : src;
  }
  const out = { ...(typeof dst === "object" && dst && !Array.isArray(dst) ? dst : {}) };
  for (const k of Object.keys(src)) out[k] = deepFill(src[k], out[k]);
  return out;
}

const paAdds = {
  "organization.userAssignmentTitle": "\u0A2B\u0A30\u0A2E \u0A09\u0A2A\u0A2D\u0A3E\u0A17\u0A24\u0A3E \u0A05\u0A24\u0A47 \u0A15\u0A32\u0A3E\u0A07\u0A70\u0A1F \u0A2A\u0A39\u0A41\u0A70\u0A1A",
  "organization.userAssignmentNote":
    "\u0A32\u0A47\u0A16\u0A3E\u0A15\u0A3E\u0A30 \u0A09\u0A2A\u0A2D\u0A3E\u0A17\u0A24\u0A3E\u0A35\u0A3E\u0A02 \u0A28\u0A42\u0A02 \u0A38\u0A3C\u0A3F\u0A2A\u0A3E\u0A08\u0A24 \u0A15\u0A30\u0A4B \u0A05\u0A24\u0A47 \u0A09\u0A39\u0A28\u0A3E\u0A02 \u0A32\u0A08\u0A40 \u0A15\u0A32\u0A3E\u0A07\u0A70\u0A1F\u0A3E\u0A02 \u0A28\u0A47 \u0A38\u0A3C\u0A3F\u0A2A\u0A3E\u0A30\u0A3F\u0A06 \u0A15\u0A30\u0A4B\u0964",
  "organization.manageAccountantUsers":
    "\u0A32\u0A47\u0A16\u0A3E\u0A15\u0A3E\u0A30 \u0A09\u0A2A\u0A2D\u0A3E\u0A17\u0A24\u0A3E\u0A35\u0A3A\u0A02 \u0A2A\u0A30\u0A2C\u0A02\u0A27\u0A3F\u0A24 \u0A15\u0A30\u0A4B",
  "clients.subtitle":
    "\u0A15\u0A32\u0A3E\u0A07\u0A70\u0A1F \u0A15\u0A82\u0A2A\u0A28\u0A40\u0A06\u0A02 \u0A2A\u0A30\u0A2C\u0A02\u0A27\u0A3F\u0A24 \u0A15\u0A30\u0A4B \u0A05\u0A24\u0A47 \u0A09\u0A39\u0A28\u0A3E\u0A02 \u0A26\u0A47 \u0A35\u0A47\u0A32\u0A47 \u0A35\u0A71\u0A32 \u0A2A\u0A39\u0A41\u0A70\u0A1A\u0A3E\u0A02 \u0A35\u0A71\u0A2A\u0A38 \u0A2A\u0A39\u0A41\u0A70\u0A1A\u0A4B\u0964",
  "clients.inviteClient": "\u0A15\u0A32\u0A3E\u0A07\u0A70\u0A1F \u0A28\u0A42\u0A02 \u0A38\u0A3C\u0A3F\u0A2A\u0A3E\u0A08\u0A24 \u0A15\u0A30\u0A4B",
  "clients.colCreated": "\u0A05\u0A28\u0A41\u0A38\u0A3C\u0A3F\u0A2F\u0A24",
  "clients.colActions": "\u0A15\u0A3E\u0A30\u0A35\u0A3E\u0A08\u0A06\u0A02",
  "clients.resultCount": "{count} \u0A15\u0A32\u0A3E\u0A07\u0A70\u0A1F",
  "clients.prevPage": "\u0A2A\u0A3F\u0A1B\u0A32\u0A3E",
  "clients.nextPage": "\u0A05\u0A17\u0A32\u0A3E",
  "clients.pageOf": "\u0A38\u0A3C\u0A30\u0A3C\u0A39 {page} / {total}",
  "employees.checklistAddEmployee":
    "\u0A35\u0A24\u0A28, \u0A2A\u0A70\u0A1C\u0A40 \u0A05\u0A24\u0A47 \u0A15\u0A30 \u0A35\u0A3F\u0A35\u0A30\u0A23 \u0A28\u0A3E\u0A32 \u0A15\u0A30\u0A2E\u0A1A\u0A3E\u0A30\u0A40 \u0A2A\u0A4D\u0A30\u0A4B\u0A2B\u0A3C\u0A3E\u0A07\u0A32 \u0A38\u0A3C\u0A3E\u0A2E\u0A32 \u0A15\u0A30\u0A4B",
  "employees.checklistCompensation":
    "\u0A2A\u0A47 \u0A15\u0A40\u0A05\u0A3F\u0A06\u0A02, \u0A26\u0A30\u0A3E\u0A02 \u0A05\u0A24\u0A47 \u0A2C\u0A48\u0A02\u0A15\u0A3F\u0A02\u0A17 \u0A38\u0A41\u0A27\u0A3E\u0A30\u0A3E \u0A2A\u0A41\u0A71\u0A36\u0A3F\u0A06\u0A02 \u0A24\u0A40 \u0A2A\u0A41\u0A71\u0A38\u0A3F\u0A24\u0A40 \u0A15\u0A30\u0A4B",
  "employees.checklistRunPayroll":
    "\u0A15\u0A30\u0A2E\u0A1A\u0A3E\u0A30\u0A40 \u0A24\u0A3F\u0A06\u0A30 \u0A39\u0A4B\u0A23 \u0A24\u0A47 \u0A06\u0A2A\u0A23\u0A40 \u0A2A\u0A39\u0A2F\u0A3E\u0A02 \u0A2A\u0A47\u0A30\u0A4B\u0A32 \u0A1A\u0A32\u0A3E\u0A13",
  "reports.exportComingSoon":
    "\u0A07\u0A39 \u0A30\u0A3F\u0A2A\u0A4B\u0A30\u0A1F \u0A32\u0A3E\u0A17\u0A42 \u0A39\u0A4B\u0A23 \u0A24\u0A47 \u0A10\u0A15\u0A38\u0A2A\u0A4B\u0A30\u0A1F \u0A09\u0A2A\u0A32\u0A2C\u0A27 \u0A39\u0A4B\u0A35\u0A47\u0A17\u0A3E\u0964",
  "reports.groups.payroll.title": "\u0A2A\u0A47\u0A30\u0A4B\u0A32 \u0A30\u0A3F\u0A2A\u0A4B\u0A30\u0A1F",
  "reports.groups.payroll.description":
    "\u0A2A\u0A47 \u0A2A\u0A40\u0A5F\u0A3C\u0A3F\u0A06\u0A02, \u0A15\u0A2E\u0A3E\u0A08\u0A06\u0A02, \u0A1C\u0A30\u0A28\u0A32 \u0A05\u0A24\u0A47 \u0A1B\u0A41\u0A1F\u0A1F\u0A40 \u0A2C\u0A15\u0A3E\u0A07\u0A06\u0A02\u0964",
  "reports.groups.compliance.title": "\u0A05\u0A28\u0A41\u0A38\u0A3C\u0A3F\u0A2F\u0A24 \u0A05\u0A24\u0A47 \u0A2B\u0A3E\u0A08\u0A32\u0A3F\u0A70\u0A17",
  "reports.groups.compliance.description":
    "CRA \u0A2D\u0A41\u0A17\u0A24\u0A3E\u0A28, ROE \u0A05\u0A24\u0A47 T4 \u0A2B\u0A3E\u0A08\u0A32\u0A3F\u0A70\u0A17 \u0A07\u0A24\u0A3F\u0A39\u0A3E\u0A38\u0964",
  "reports.groups.administration.title": "\u0A2A\u0A30\u0A36\u0A3E\u0A38\u0A28",
  "reports.groups.administration.description":
    "\u0A07\u0A39 \u0A15\u0A70\u0A2A\u0A28\u0A40 \u0A32\u0A08\u0A08 \u0A06\u0A2F\u0A21\u0A3F\u0A1F \u0A05\u0A24\u0A47 \u0A38\u0A30\u0A17\u0A30\u0A2E\u0A40 \u0A30\u0A3F\u0A2A\u0A4B\u0A30\u0A1F\u0964",
  "company.loading": "\u0A32\u0A4B\u0A21 \u0A39\u0A4B \u0A30\u0A3F\u0A39\u0A3E \u0A39\u0A48\u2026",
  "company.inviteFailed": "\u0A38\u0A3C\u0A3F\u0A2A\u0A3E\u0A08\u0A24 \u0A28\u0A39\u0A40\u0A02 \u0A2D\u0A47\u0A38\u0A15\u0A40\u0964",
  "company.inviteStatus": "\u0A2C\u0A15\u0A3E\u0A07\u0A06",
  "company.resendInvite": "\u0A38\u0A3C\u0A3F\u0A2A\u0A3E\u0A08\u0A24 \u0A2E\u0A41\u0A71\u0A1C\u0A3C\u0A3F\u0A32 \u0A2D\u0A47\u0A38\u0A4B",
  "company.revokeInvite": "\u0A38\u0A3C\u0A3F\u0A2A\u0A3E\u0A08\u0A24 \u0A30\u0A26\u0A26 \u0A15\u0A30\u0A4B",
  "company.noPendingInvites": "\u0A15\u0A4B\u0A08 \u0A2C\u0A15\u0A3E\u0A07\u0A06 \u0A38\u0A3C\u0A3F\u0A2A\u0A3E\u0A08\u0A24 \u0A28\u0A39\u0A40\u0A02\u0964",
  "company.pendingInvites": "\u0A2C\u0A15\u0A3E\u0A07\u0A06 \u0A38\u0A3C\u0A3F\u0A2A\u0A3E\u0A08\u0A24\u0A3E\u0A02",
  "company.usersAccessNote":
    "\u0A09\u0A39 \u0A09\u0A2A\u0A2D\u0A3E\u0A17\u0A24\u0A3E\u0A35\u0A3A\u0A02 \u0A28\u0A42\u0A02 \u0A38\u0A3C\u0A3F\u0A2A\u0A3E\u0A08\u0A24 \u0A15\u0A30\u0A4B \u0A091\u0A2A\u0A47\u0A30\u0A4B\u0A32 \u0A24\u0A3F\u0A06\u0A30 \u0A2F\u0A3E \u0A2E\u0A28\u0A1C\u0A42\u0A30\u0A40 \u0A15\u0A30 \u0A38\u0A15\u0A26\u0A47 \u0A39\u0A28\u0964",
  "company.accountantAccessNote":
    "\u0A06\u0A2A\u0A23\u0A47 \u0A32\u0A47\u0A16\u0A3E\u0A15\u0A3E\u0A30 \u0A2F\u0A3E \u0A2C\u0A41\u0A71\u0A15\u0A15\u0A40\u0A06\u0A02 \u0A28\u0A42\u0A02 \u0A07\u0A39 \u0A15\u0A70\u0A2A\u0A28\u0A40 \u0A32\u0A08\u0A08 \u0A38\u0A3C\u0A3F\u0A2A\u0A3E\u0A08\u0A24 \u0A15\u0A30\u0A4B\u0964",
  "company.tabs.general": "\u0A06\u0A2E",
  "company.tabs.branding": "\u0A2C\u0A4D\u0A30\u0A48\u0A02\u0A21\u0A3F\u0A70\u0A17",
  "company.tabs.usersAccess": "\u0A09\u0A2A\u0A2D\u0A3E\u0A17\u0A24\u0A3E \u0A05\u0A24\u0A47 \u0A2A\u0A39\u0A41\u0A70\u0A1A",
  "company.tabs.accountantAccess": "\u0A32\u0A47\u0A16\u0A3E\u0A15\u0A3E\u0A30 \u0A2A\u0A39\u0A41\u0A70\u0A1A",
};

const zhAdds = {
  "organization.userAssignmentTitle": "事务所用户与客户权限",
  "organization.userAssignmentNote": "邀请事务所用户并分配其可处理的客户。",
  "organization.manageAccountantUsers": "管理事务所用户",
  "clients.subtitle": "管理客户公司并进入其工作区。",
  "clients.inviteClient": "邀请客户",
  "clients.colCreated": "创建日期",
  "clients.colActions": "操作",
  "clients.resultCount": "{count} 个客户",
  "clients.prevPage": "上一页",
  "clients.nextPage": "下一页",
  "clients.pageOf": "第 {page} 页，共 {total} 页",
  "employees.checklistAddEmployee": "添加员工档案，填写薪酬与税务信息",
  "employees.checklistCompensation": "确认薪酬类型、费率和银行信息",
  "employees.checklistRunPayroll": "员工就绪后运行首次工资单",
  "reports.exportComingSoon": "此报告实现后将提供导出功能。",
  "reports.groups.payroll.title": "工资报告",
  "reports.groups.payroll.description": "工资单、收入、分录和假期余额。",
  "reports.groups.compliance.title": "合规与申报",
  "reports.groups.compliance.description": "CRA 汇款、ROE 和 T4 申报历史。",
  "reports.groups.administration.title": "管理",
  "reports.groups.administration.description": "本公司的审计与活动报告。",
  "company.loading": "加载中…",
  "company.inviteFailed": "无法发送邀请。",
  "company.inviteStatus": "待处理",
  "company.resendInvite": "重新发送邀请",
  "company.revokeInvite": "撤销邀请",
  "company.noPendingInvites": "暂无待处理邀请。",
  "company.pendingInvites": "待处理邀请",
  "company.usersAccessNote": "邀请可准备或审批工资的公司用户。",
  "company.accountantAccessNote": "邀请您的会计师或簿记员访问此公司。",
  "company.tabs.general": "常规",
  "company.tabs.branding": "品牌",
  "company.tabs.usersAccess": "用户与权限",
  "company.tabs.accountantAccess": "会计师访问",
};

function setPath(obj, path, value) {
  const parts = path.split(".");
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (!cur[parts[i]] || typeof cur[parts[i]] !== "object") cur[parts[i]] = {};
    cur = cur[parts[i]];
  }
  cur[parts[parts.length - 1]] = value;
}

const paOut = deepFill(en, pa);
const zhOut = deepFill(en, zh);
for (const [k, v] of Object.entries(paAdds)) setPath(paOut, k, v);
for (const [k, v] of Object.entries(zhAdds)) setPath(zhOut, k, v);

fs.writeFileSync(paPath, `${JSON.stringify(paOut, null, 2)}\n`);
fs.writeFileSync(zhPath, `${JSON.stringify(zhOut, null, 2)}\n`);
console.log("i18n sprint2 ui polish synced");
