import fs from "node:fs";

const enPath = "packages/i18n/src/messages/en-CA.json";
const paPath = "packages/i18n/src/messages/pa-Guru-CA.json";
const zhPath = "packages/i18n/src/messages/zh-Hans-CA.json";

const en = JSON.parse(fs.readFileSync(enPath, "utf8"));
const pa = JSON.parse(fs.readFileSync(paPath, "utf8"));
const zh = JSON.parse(fs.readFileSync(zhPath, "utf8"));

function setPath(obj, path, value) {
  const parts = path.split(".");
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (!cur[parts[i]] || typeof cur[parts[i]] !== "object") cur[parts[i]] = {};
    cur = cur[parts[i]];
  }
  cur[parts[parts.length - 1]] = value;
}

function deepFill(src, dst) {
  if (typeof src !== "object" || src === null || Array.isArray(src)) {
    return dst !== undefined ? dst : src;
  }
  const out = { ...(typeof dst === "object" && dst && !Array.isArray(dst) ? dst : {}) };
  for (const k of Object.keys(src)) out[k] = deepFill(src[k], out[k]);
  return out;
}

const enAdds = {
  "dashboard.accountantSubtitle": "Operational view across your authorized clients.",
  "dashboard.payrollAttention": "Payroll attention",
  "dashboard.clientSetupSummary": "Client setup summary",
  "dashboard.setupComplete": "All authorized clients have completed basic setup.",
  "dashboard.loading": "Loading…",
  "dashboard.colAction": "Action",
  "dashboard.continueSetup": "Continue setup",
  "dashboard.addClient": "Add client",
  "payrollWorkflow.startPayroll": "Start payroll",
  "payrollWorkflow.continuePayroll": "Continue payroll",
  "payrollWorkflow.reviewPayroll": "Review payroll",
  "payrollWorkflow.viewFinalized": "View completed payroll",
  "payrollWorkflow.returnToEnter": "Return to enter pay",
  "payrollWorkflow.viewHistory": "Payroll history",
  "payrollWorkflow.payrollNumber": "Payroll number",
  "payrollWorkflow.employees": "Employees",
  "reports.available": "Available",
  "reports.unavailable": "Not available yet",
  "reports.unavailableTitle": "Not available yet",
  "reports.unavailableBody":
    "This report will appear when the payroll engine and filing foundations are ready.",
  "reports.exportDisabledNote": "Export is disabled until this report is implemented.",
  "organization.tabs.general": "General",
  "organization.tabs.notifications": "Notifications",
  "organization.tabs.security": "Security",
  "organization.notificationsNote":
    "Firm-wide notification preferences use the existing notification centre for now.",
  "organization.notifPayrollDue": "Payroll due reminders",
  "organization.notifOverdue": "Overdue payroll notices",
  "organization.notifSetup": "Client setup alerts",
  "organization.openNotifications": "Open notifications",
  "organization.securityNote":
    "Manage multi-factor authentication and sessions from your account security page.",
  "organization.openSecurity": "Open security settings",
  "clients.searchPlaceholder": "Search clients",
  "clients.filterStatus": "Status",
  "clients.filterAll": "All statuses",
  "clients.openClient": "Open client",
  "clients.colOperatingName": "Operating name",
  "clients.needsSetup": "Setup incomplete",
  "nav.mainNav": "Main navigation",
  "nav.firmPortal": "Firm portal",
  "nav.employerPortal": "Employer portal",
  "nav.noClientSelected": "No client selected",
  "nav.backToClients": "Back to client directory",
};

// Punjabi strings as Unicode escapes to avoid encoding corruption in tooling.
const paAdds = {
  "nav.mainNav": "\u0A2E\u0A41\u0A71\u0A16 \u0A28\u0A48\u0A35\u0A40\u0A17\u0A47\u0A38\u0A3C\u0A28",
  "nav.firmPortal": "\u0A2B\u0A30\u0A2E \u0A2A\u0A4B\u0A30\u0A1F\u0A32",
  "nav.employerPortal": "\u0A2E\u0A3E\u0A32\u0A15 \u0A2A\u0A4B\u0A30\u0A1F\u0A32",
  "nav.noClientSelected":
    "\u0A15\u0A4B\u0A08 \u0A15\u0A32\u0A3E\u0A07\u0A70\u0A1F \u0A1A\u0A41\u0A23\u0A3F\u0A06 \u0A28\u0A39\u0A40\u0A02",
  "nav.backToClients":
    "\u0A15\u0A32\u0A3E\u0A07\u0A70\u0A1F \u0A21\u0A3E\u0A07\u0A30\u0A48\u0A15\u0A1F\u0A30\u0A40 \u0A35\u0A71\u0A32 \u0A35\u0A3E\u0A2A\u0A38",
  "nav.clients": "\u0A15\u0A32\u0A3E\u0A07\u0A70\u0A1F \u0A21\u0A3E\u0A07\u0A30\u0A48\u0A15\u0A1F\u0A30\u0A40",
  "nav.organizationSettings": "\u0A2B\u0A30\u0A2E \u0A38\u0A48\u0A1F\u0A3F\u0A70\u0A17\u0A3E\u0A02",
  "nav.companySettings": "\u0A15\u0A70\u0A2A\u0A28\u0A40",
  "dashboard.accountantSubtitle":
    "\u0A24\u0A41\u0A39\u0A3E\u0A21\u0A47 \u0A05\u0A27\u0A3F\u0A15\u0A3E\u0A30\u0A24 \u0A15\u0A32\u0A3E\u0A07\u0A70\u0A1F\u0A3E\u0A02 \u0A32\u0A08 \u0A15\u0A3E\u0A30\u0A1C\u0A15\u0A3E\u0A30\u0A40 \u0A1D\u0A32\u0A15\u0964",
  "dashboard.payrollAttention": "\u0A2A\u0A47\u0A30\u0A4B\u0A32 \u0A27\u0A3F\u0A06\u0A28",
  "dashboard.clientSetupSummary":
    "\u0A15\u0A32\u0A3E\u0A07\u0A70\u0A1F \u0A38\u0A48\u0A71\u0A1F\u0A05\u0A71\u0A2A \u0A38\u0A3E\u0A30",
  "dashboard.setupComplete":
    "\u0A38\u0A3E\u0A30\u0A47 \u0A05\u0A27\u0A3F\u0A15\u0A3E\u0A30\u0A24 \u0A15\u0A32\u0A3E\u0A07\u0A70\u0A1F\u0A3E\u0A02 \u0A28\u0A47 \u0A2C\u0A41\u0A28\u0A3F\u0A06\u0A26\u0A40 \u0A38\u0A48\u0A71\u0A1F\u0A05\u0A71\u0A2A \u0A2A\u0A42\u0A30\u0A3E \u0A15\u0A30 \u0A32\u0A3F\u0A06 \u0A39\u0A48\u0964",
  "dashboard.loading": "\u0A32\u0A4B\u0A21 \u0A39\u0A4B \u0A30\u0A3F\u0A39\u0A3E \u0A39\u0A48\u2026",
  "dashboard.colAction": "\u0A15\u0A3E\u0A30\u0A35\u0A3E\u0A08",
  "dashboard.continueSetup":
    "\u0A38\u0A48\u0A71\u0A1F\u0A05\u0A71\u0A2A \u0A1C\u0A3E\u0A30\u0A40 \u0A30\u0A71\u0A16\u0A4B",
  "dashboard.addClient": "\u0A15\u0A32\u0A3E\u0A07\u0A70\u0A1F \u0A1C\u0A4B\u0A5C\u0A4B",
  "payrollWorkflow.startPayroll":
    "\u0A2A\u0A47\u0A30\u0A4B\u0A32 \u0A38\u0A3C\u0A41\u0A30\u0A42 \u0A15\u0A30\u0A4B",
  "payrollWorkflow.continuePayroll":
    "\u0A2A\u0A47\u0A30\u0A4B\u0A32 \u0A1C\u0A3E\u0A30\u0A40 \u0A30\u0A71\u0A16\u0A4B",
  "payrollWorkflow.reviewPayroll":
    "\u0A2A\u0A47\u0A30\u0A4B\u0A32 \u0A26\u0A40 \u0A38\u0A2E\u0A40\u0A16\u0A3F\u0A06 \u0A15\u0A30\u0A4B",
  "payrollWorkflow.viewFinalized":
    "\u0A2A\u0A42\u0A30\u0A3E \u0A39\u0A4B\u0A07\u0A06 \u0A2A\u0A47\u0A30\u0A4B\u0A32 \u0A35\u0A47\u0A16\u0A4B",
  "payrollWorkflow.returnToEnter":
    "\u0A24\u0A28\u0A16\u0A3E\u0A39 \u0A26\u0A30\u0A1C \u0A15\u0A30\u0A28 \u0A35\u0A71\u0A32 \u0A35\u0A3E\u0A2A\u0A38",
  "payrollWorkflow.viewHistory": "\u0A2A\u0A47\u0A30\u0A4B\u0A32 \u0A07\u0A24\u0A3F\u0A39\u0A3E\u0A38",
  "payrollWorkflow.payrollNumber": "\u0A2A\u0A47\u0A30\u0A4B\u0A32 \u0A28\u0A70\u0A2C\u0A30",
  "payrollWorkflow.employees": "\u0A15\u0A30\u0A2E\u0A1A\u0A3E\u0A30\u0A40",
  "reports.available": "\u0A09\u0A2A\u0A32\u0A2C\u0A27",
  "reports.unavailable": "\u0A05\u0A1C\u0A47 \u0A09\u0A2A\u0A32\u0A2C\u0A27 \u0A28\u0A39\u0A40\u0A02",
  "reports.unavailableTitle": "\u0A05\u0A1C\u0A47 \u0A09\u0A2A\u0A32\u0A2C\u0A27 \u0A28\u0A39\u0A40\u0A02",
  "reports.unavailableBody":
    "\u0A07\u0A39 \u0A30\u0A3F\u0A2A\u0A4B\u0A30\u0A1F \u0A2A\u0A47\u0A30\u0A4B\u0A32 \u0A07\u0A70\u0A1C\u0A23 \u0A05\u0A24\u0A47 \u0A2B\u0A3E\u0A08\u0A32\u0A3F\u0A70\u0A17 \u0A2C\u0A41\u0A28\u0A3F\u0A06\u0A26 \u0A24\u0A3F\u0A06\u0A30 \u0A39\u0A4B\u0A23 \u0A24\u0A47 \u0A26\u0A3F\u0A16\u0A3E\u0A08 \u0A26\u0A47\u0A35\u0A47\u0A17\u0A40\u0964",
  "reports.exportDisabledNote":
    "\u0A07\u0A38 \u0A30\u0A3F\u0A2A\u0A4B\u0A30\u0A1F \u0A26\u0A47 \u0A32\u0A3E\u0A17\u0A42 \u0A39\u0A4B\u0A23 \u0A24\u0A71\u0A15 \u0A10\u0A15\u0A38\u0A2A\u0A4B\u0A30\u0A1F \u0A2C\u0A70\u0A26 \u0A39\u0A48\u0964",
  "organization.tabs.general": "\u0A06\u0A2E",
  "organization.tabs.notifications": "\u0A38\u0A42\u0A1A\u0A28\u0A3E\u0A35\u0A3E\u0A02",
  "organization.tabs.security": "\u0A38\u0A41\u0A30\u0A71\u0A16\u0A3F\u0A06",
  "organization.notificationsNote":
    "\u0A2B\u0A30\u0A2E-\u0A35\u0A3F\u0A06\u0A2A\u0A40 \u0A38\u0A42\u0A1A\u0A28\u0A3E \u0A24\u0A30\u0A1C\u0A40\u0A39\u0A3E\u0A02 \u0A07\u0A38 \u0A35\u0A47\u0A32\u0A47 \u0A2E\u0A4C\u0A1C\u0A42\u0A26\u0A3E \u0A38\u0A42\u0A1A\u0A28\u0A3E \u0A15\u0A47\u0A02\u0A26\u0A30 \u0A35\u0A30\u0A24\u0A26\u0A40\u0A06\u0A02 \u0A39\u0A28\u0964",
  "organization.notifPayrollDue":
    "\u0A2A\u0A47\u0A30\u0A4B\u0A32 \u0A2C\u0A15\u0A3E\u0A07\u0A06 \u0A2F\u0A3E\u0A26",
  "organization.notifOverdue":
    "\u0A26\u0A47\u0A30\u0A40 \u0A28\u0A3E\u0A32 \u0A2A\u0A47\u0A30\u0A4B\u0A32 \u0A38\u0A42\u0A1A\u0A28\u0A3E\u0A35\u0A3E\u0A02",
  "organization.notifSetup":
    "\u0A15\u0A32\u0A3E\u0A07\u0A70\u0A1F \u0A38\u0A48\u0A71\u0A1F\u0A05\u0A71\u0A2A \u0A1A\u0A47\u0A24\u0A3E\u0A35\u0A28\u0A40\u0A06\u0A02",
  "organization.openNotifications":
    "\u0A38\u0A42\u0A1A\u0A28\u0A3E\u0A35\u0A3E\u0A02 \u0A16\u0A4B\u0A32\u0A4D\u0A39\u0A4B",
  "organization.securityNote":
    "\u0A06\u0A2A\u0A23\u0A47 \u0A16\u0A3E\u0A24\u0A47 \u0A26\u0A40 \u0A38\u0A41\u0A30\u0A71\u0A16\u0A3F\u0A06 \u0A2A\u0A70\u0A28\u0A47 \u0A24\u0A4B\u0A02 MFA \u0A05\u0A24\u0A47 \u0A38\u0A48\u0A38\u0A3C\u0A28 \u0A2A\u0A4D\u0A30\u0A2C\u0A70\u0A27\u0A3F\u0A24 \u0A15\u0A30\u0A4B\u0964",
  "organization.openSecurity":
    "\u0A38\u0A41\u0A30\u0A71\u0A16\u0A3F\u0A06 \u0A38\u0A48\u0A1F\u0A3F\u0A70\u0A17\u0A3E\u0A02 \u0A16\u0A4B\u0A32\u0A4D\u0A39\u0A4B",
  "clients.searchPlaceholder": "\u0A15\u0A32\u0A3E\u0A07\u0A70\u0A1F \u0A16\u0A4B\u0A1C\u0A4B",
  "clients.filterStatus": "\u0A38\u0A25\u0A3F\u0A24\u0A40",
  "clients.filterAll":
    "\u0A38\u0A3E\u0A30\u0A40\u0A06\u0A02 \u0A38\u0A25\u0A3F\u0A24\u0A40\u0A06\u0A02",
  "clients.openClient": "\u0A15\u0A32\u0A3E\u0A07\u0A70\u0A1F \u0A16\u0A4B\u0A32\u0A4D\u0A39\u0A4B",
  "clients.colOperatingName":
    "\u0A15\u0A3E\u0A30\u0A4B\u0A2C\u0A3E\u0A30\u0A40 \u0A28\u0A3E\u0A2E",
  "clients.needsSetup":
    "\u0A38\u0A48\u0A71\u0A1F\u0A05\u0A71\u0A2A \u0A05\u0A27\u0A42\u0A30\u0A3E",
};

const zhAdds = {
  "nav.mainNav": "主导航",
  "nav.firmPortal": "事务所门户",
  "nav.employerPortal": "雇主门户",
  "nav.noClientSelected": "未选择客户",
  "nav.backToClients": "返回客户目录",
  "nav.clients": "客户目录",
  "nav.organizationSettings": "事务所设置",
  "nav.companySettings": "公司",
  "dashboard.accountantSubtitle": "查看您有权访问的所有客户的运营概况。",
  "dashboard.payrollAttention": "工资关注事项",
  "dashboard.clientSetupSummary": "客户设置摘要",
  "dashboard.setupComplete": "所有授权客户均已完成基础设置。",
  "dashboard.loading": "加载中…",
  "dashboard.colAction": "操作",
  "dashboard.continueSetup": "继续设置",
  "dashboard.addClient": "添加客户",
  "payrollWorkflow.startPayroll": "开始工资单",
  "payrollWorkflow.continuePayroll": "继续工资单",
  "payrollWorkflow.reviewPayroll": "审核工资单",
  "payrollWorkflow.viewFinalized": "查看已完成工资单",
  "payrollWorkflow.returnToEnter": "返回录入",
  "payrollWorkflow.viewHistory": "工资历史",
  "payrollWorkflow.payrollNumber": "工资单编号",
  "payrollWorkflow.employees": "员工",
  "reports.available": "可用",
  "reports.unavailable": "暂不可用",
  "reports.unavailableTitle": "暂不可用",
  "reports.unavailableBody": "工资引擎与申报基础就绪后将显示此报告。",
  "reports.exportDisabledNote": "此报告实现前导出功能已禁用。",
  "organization.tabs.general": "常规",
  "organization.tabs.notifications": "通知",
  "organization.tabs.security": "安全",
  "organization.notificationsNote": "事务所级通知偏好目前使用现有通知中心。",
  "organization.notifPayrollDue": "工资到期提醒",
  "organization.notifOverdue": "逾期工资通知",
  "organization.notifSetup": "客户设置提醒",
  "organization.openNotifications": "打开通知",
  "organization.securityNote": "在账户安全页面管理多重验证与会话。",
  "organization.openSecurity": "打开安全设置",
  "clients.searchPlaceholder": "搜索客户",
  "clients.filterStatus": "状态",
  "clients.filterAll": "全部状态",
  "clients.openClient": "打开客户",
  "clients.colOperatingName": "经营名称",
  "clients.needsSetup": "设置未完成",
};

for (const [k, v] of Object.entries(enAdds)) setPath(en, k, v);
const paOut = deepFill(en, pa);
const zhOut = deepFill(en, zh);
for (const [k, v] of Object.entries(paAdds)) setPath(paOut, k, v);
for (const [k, v] of Object.entries(zhAdds)) setPath(zhOut, k, v);

fs.writeFileSync(enPath, `${JSON.stringify(en, null, 2)}\n`);
fs.writeFileSync(paPath, `${JSON.stringify(paOut, null, 2)}\n`);
fs.writeFileSync(zhPath, `${JSON.stringify(zhOut, null, 2)}\n`);
console.log("i18n patched");
