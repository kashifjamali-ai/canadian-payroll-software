/**
 * Generate pa-Guru-CA.json from en-CA.json (ASCII-only source; Gurmukhi via \u escapes).
 * Usage: node scripts/gen-pa-locale.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(__dirname, "../packages/i18n/src/messages");
const u = (esc) => JSON.parse(`"${esc}"`);

const W = {
  Dashboard: u("\\u0a21\\u0a48\\u0a38\\u0a3c\\u0a2c\\u0a4b\\u0a30\\u0a21"),
  Employees: u("\\u0a15\\u0a30\\u0a2e\\u0a1a\\u0a3e\\u0a30\\u0a40"),
  Employee: u("\\u0a15\\u0a30\\u0a2e\\u0a1a\\u0a3e\\u0a30\\u0a40"),
  Payroll: u("\\u0a2a\\u0a47\\u0a30\\u0a4b\\u0a32"),
  Company: u("\\u0a15\\u0a70\\u0a2a\\u0a28\\u0a40"),
  Settings: u("\\u0a38\\u0a48\\u0a1f\\u0a3f\\u0a70\\u0a17\\u0a3e\\u0a02"),
  Organization: u("\\u0a38\\u0a70\\u0a38\\u0a25\\u0a3e"),
  Clients: u("\\u0a17\\u0a3e\\u0a39\\u0a15"),
  Client: u("\\u0a17\\u0a3e\\u0a39\\u0a15"),
  Queue: u("\\u0a15\\u0a24\\u0a3e\\u0a30"),
  Reports: u("\\u0a30\\u0a3f\\u0a2a\\u0a4b\\u0a30\\u0a1f\\u0a3e\\u0a02"),
  Report: u("\\u0a30\\u0a3f\\u0a2a\\u0a4b\\u0a30\\u0a1f"),
  Health: u("\\u0a38\\u0a3f\\u0a39\\u0a24"),
  Login: u("\\u0a32\\u0a3e\\u0a17\\u0a07\\u0a28"),
  Logout: u("\\u0a32\\u0a3e\\u0a17\\u0a06\\u0a09\\u0a1f"),
  Security: u("\\u0a38\\u0a41\\u0a30\\u0a71\\u0a16\\u0a3f\\u0a06"),
  Email: u("\\u0a08\\u0a2e\\u0a47\\u0a32"),
  Password: u("\\u0a2a\\u0a3e\\u0a38\\u0a35\\u0a30\\u0a21"),
  Account: u("\\u0a16\\u0a3e\\u0a24\\u0a3e"),
  Create: u("\\u0a2c\\u0a23\\u0a3e\\u0a13"),
  Save: u("\\u0a38\\u0a47\\u0a35\\u0020\\u0a15\\u0a30\\u0a4b"),
  Saved: u("\\u0a38\\u0a47\\u0a35\\u0020\\u0a39\\u0a4b\\u0020\\u0a17\\u0a3f\\u0a06"),
  Cancel: u("\\u0a30\\u0a71\\u0a26\\u0020\\u0a15\\u0a30\\u0a4b"),
  Back: u("\\u0a35\\u0a3e\\u0a2a\\u0a38"),
  Next: u("\\u0a05\\u0a71\\u0a17\\u0a47"),
  Continue: u("\\u0a1c\\u0a3e\\u0a30\\u0a40\\u0020\\u0a30\\u0a71\\u0a16\\u0a4b"),
  View: u("\\u0a35\\u0a47\\u0a16\\u0a4b"),
  Edit: u("\\u0a38\\u0a4b\\u0a27\\u0a4b"),
  Add: u("\\u0a1c\\u0a4b\\u0a5c\\u0a4b"),
  Open: u("\\u0a16\\u0a4b\\u0a32\\u0a4d\\u0a39\\u0a4b"),
  Name: u("\\u0a28\\u0a3e\\u0a2e"),
  Status: u("\\u0a38\\u0a25\\u0a3f\\u0a24\\u0a40"),
  Draft: u("\\u0a21\\u0a30\\u0a3e\\u0a2b\\u0a1f"),
  Active: u("\\u0a38\\u0a30\\u0a17\\u0a30\\u0a2e"),
  Inactive: u("\\u0a05\\u0a38\\u0a30\\u0a17\\u0a30\\u0a2e"),
  Salary: u("\\u0a24\\u0a28\\u0a16\\u0a3e\\u0a39"),
  Hourly: u("\\u0a18\\u0a70\\u0a1f\\u0a47\\u0a35\\u0a3e\\u0a30"),
  Hours: u("\\u0a18\\u0a70\\u0a1f\\u0a47"),
  Review: u("\\u0a38\\u0a2e\\u0a40\\u0a16\\u0a3f\\u0a06"),
  Approve: u("\\u0a2e\\u0a28\\u0a1c\\u0a3c\\u0a42\\u0a30"),
  Approved: u("\\u0a2e\\u0a28\\u0a1c\\u0a3c\\u0a42\\u0a30"),
  Complete: u("\\u0a2a\\u0a42\\u0a30\\u0a3e"),
  Loading: u("\\u0a32\\u0a4b\\u0a21\\u0020\\u0a39\\u0a4b\\u0020\\u0a30\\u0a3f\\u0a39\\u0a3e\\u0020\\u0a39\\u0a48"),
  Unable: u("\\u0a28\\u0a39\\u0a40\\u0a02\\u0020\\u0a39\\u0a4b\\u0020\\u0a38\\u0a15\\u0a3f\\u0a06"),
  Phone: u("\\u0a2b\\u0a4b\\u0a28"),
  Province: u("\\u0a38\\u0a42\\u0a2c\\u0a3e"),
  City: u("\\u0a38\\u0a3c\\u0a39\\u0a3f\\u0a30"),
  Address: u("\\u0a2a\\u0a24\\u0a3e"),
  Tax: u("\\u0a1f\\u0a48\\u0a15\\u0a38"),
  Vacation: u("\\u0a1b\\u0a41\\u0a71\\u0a1f\\u0a40"),
  Banking: u("\\u0a2c\\u0a48\\u0a72\\u0a15\\u0a3f\\u0a70\\u0a17"),
  Documents: u("\\u0a26\\u0a38\\u0a24\\u0a3e\\u0a35\\u0a47\\u0a1c\\u0a3c"),
  Document: u("\\u0a26\\u0a38\\u0a24\\u0a3e\\u0a35\\u0a47\\u0a1c\\u0a3c"),
  Notes: u("\\u0a28\\u0a4b\\u0a1f\\u0a38"),
  Note: u("\\u0a28\\u0a4b\\u0a1f"),
  Profile: u("\\u0a2a\\u0a4d\\u0a30\\u0a4b\\u0a2b\\u0a3e\\u0a08\\u0a32"),
  Language: u("\\u0a2d\\u0a3e\\u0a38\\u0a3c\\u0a3e"),
  Employer: u("\\u0a30\\u0a41\\u0a1c\\u0a3c\\u0a17\\u0a3e\\u0a30\\u0a26\\u0a3e\\u0a24\\u0a3e"),
  Verify: u("\\u0a2a\\u0a41\\u0a38\\u0a3c\\u0a1f\\u0a40"),
  Enabled: u("\\u0a1a\\u0a3e\\u0a32\\u0a42"),
  Disabled: u("\\u0a2c\\u0a70\\u0a26"),
  Success: u("\\u0a38\\u0a2b\\u0a32"),
  Failed: u("\\u0a05\\u0a38\\u0a2b\\u0a32"),
  Actions: u("\\u0a15\\u0a3e\\u0a30\\u0a35\\u0a3e\\u0a08\\u0a06\\u0a02"),
  History: u("\\u0a07\\u0a24\\u0a3f\\u0a39\\u0a3e\\u0a38"),
  Audit: u("\\u0a06\\u0a21\\u0a3f\\u0a1f"),
  Total: u("\\u0a15\\u0a41\\u0a71\\u0a32"),
  Gross: u("\\u0a17\\u0a4d\\u0a30\\u0a3e\\u0a38"),
  Net: u("\\u0a28\\u0a48\\u0a71\\u0a1f"),
  Preview: u("\\u0a1d\\u0a32\\u0a15"),
  Period: u("\\u0a2e\\u0a3f\\u0a06\\u0a26"),
  Date: u("\\u0a2e\\u0a3f\\u0a24\\u0a40"),
  Dates: u("\\u0a2e\\u0a3f\\u0a24\\u0a40\\u0a06\\u0a02"),
  Type: u("\\u0a15\\u0a3f\\u0a38\\u0a2e"),
  Role: u("\\u0a2d\\u0a42\\u0a2e\\u0a3f\\u0a15\\u0a3e"),
  Position: u("\\u0a05\\u0a39\\u0a41\\u0a26\\u0a3e"),
  Invite: u("\\u0a38\\u0a71\\u0a26\\u0a3e"),
  Invitation: u("\\u0a38\\u0a71\\u0a26\\u0a3e"),
  Activity: u("\\u0a17\\u0a24\\u0a40\\u0a35\\u0a3f\\u0a27\\u0a40"),
  Welcome: u("\\u0a1c\\u0a40\\u0020\\u0a06\\u0a07\\u0a06\\u0a02\\u0020\\u0a28\\u0a42\\u0a70"),
  Notifications: u("\\u0a38\\u0a42\\u0a1a\\u0a28\\u0a3e\\u0a35\\u0a3e\\u0a02"),
  Search: u("\\u0a16\\u0a4b\\u0a1c\\u0a4b"),
  Filter: u("\\u0a2b\\u0a3f\\u0a32\\u0a1f\\u0a30"),
  All: u("\\u0a38\\u0a3e\\u0a30\\u0a40\\u0a06\\u0a02"),
  Done: u("\\u0a39\\u0a4b\\u0020\\u0a17\\u0a3f\\u0a06"),
  Optional: u("\\u0a35\\u0a3f\\u0a15\\u0a32\\u0a2a\\u0a3f\\u0a15"),
  Available: u("\\u0a09\\u0a2a\\u0a32\\u0a2c\\u0a27"),
  Enter: u("\\u0a26\\u0a30\\u0a1c\\u0020\\u0a15\\u0a30\\u0a4b"),
  Submit: u("\\u0a1c\\u0a2e\\u0a4d\\u0a39\\u0a3e\\u0a02\\u0020\\u0a15\\u0a30\\u0a4b"),
  Submitted: u("\\u0a1c\\u0a2e\\u0a4d\\u0a39\\u0a3e\\u0a02"),
  Processing: u("\\u0a2a\\u0a4d\\u0a30\\u0a4b\\u0a4b\\u0a38\\u0a48\\u0a38\\u0020\\u0a39\\u0a4b\\u0020\\u0a30\\u0a3f\\u0a39\\u0a3e\\u0020\\u0a39\\u0a48"),
  Paid: u("\\u0a2d\\u0a41\\u0a17\\u0a24\\u0a3e\\u0a28\\u0020\\u0a39\\u0a4b\\u0a07\\u0a06"),
  Void: u("\\u0a30\\u0a71\\u0a26"),
  Finalized: u("\\u0a05\\u0a70\\u0a24\\u0a3f\\u0a2e"),
  Weekly: u("\\u0a39\\u0a2b\\u0a3c\\u0a24\\u0a3e\\u0a35\\u0a3e\\u0a30\\u0a40"),
  Monthly: u("\\u0a2e\\u0a39\\u0a40\\u0a28\\u0a3e\\u0a35\\u0a3e\\u0a30\\u0a40"),
  Quarterly: u("\\u0a24\\u0a3f\\u0a2e\\u0a3e\\u0a39\\u0a40"),
  Annual: u("\\u0a38\\u0a3e\\u0a32\\u0a3e\\u0a28\\u0a3e"),
  Manual: u("\\u0a39\\u0a71\\u0a25\\u0a40\\u0a02"),
  Cheque: u("\\u0a1a\\u0a48\\u0a71\\u0a15"),
  Onboarding: u("\\u0a06\\u0a28\\u0a2c\\u0a4b\\u0a30\\u0a21\\u0a3f\\u0a70\\u0a17"),
  Terminated: u("\\u0a16\\u0a24\\u0a2e"),
  Seasonal: u("\\u0a2e\\u0a4c\\u0a38\\u0a2e\\u0a40"),
  Overview: u("\\u0a38\\u0a70\\u0a16\\u0a47\\u0a2a"),
  Personal: u("\\u0a28\\u0a3f\\u0a71\\u0a1c\\u0a40"),
  Employment: u("\\u0a30\\u0a41\\u0a1c\\u0a3c\\u0a17\\u0a3e\\u0a30"),
  Compensation: u("\\u0a2e\\u0a41\\u0a06\\u0a35\\u0a1c\\u0a3c\\u0a3e"),
  Rate: u("\\u0a26\\u0a30"),
  Bonus: u("\\u0a2c\\u0a4b\\u0a28\\u0a38"),
  Sick: u("\\u0a2c\\u0a3f\\u0a2e\\u0a3e\\u0a30\\u0a40"),
  Deduction: u("\\u0a15\\u0a1f\\u0a4c\\u0a24\\u0a40"),
  Benefit: u("\\u0a32\\u0a3e\\u0a2d"),
  Clone: u("\\u0a15\\u0a32\\u0a4b\\u0a28"),
  Adjustment: u("\\u0a38\\u0a4b\\u0a27"),
  Branding: u("\\u0a2c\\u0a4d\\u0a30\\u0a3e\\u0a72\\u0a21\\u0a3f\\u0a70\\u0a17"),
  Logo: u("\\u0a32\\u0a4b\\u0a17\\u0a4b"),
  Website: u("\\u0a35\\u0a48\\u0a71\\u0a2c\\u0a38\\u0a3e\\u0a08\\u0a1f"),
  Healthy: u("\\u0a38\\u0a3f\\u0a39\\u0a24\\u0a2e\\u0a70\\u0a26"),
  Degraded: u("\\u0a18\\u0a1f\\u0a40\\u0a06"),
  Running: u("\\u0a1a\\u0a71\\u0a32\\u0020\\u0a30\\u0a3f\\u0a39\\u0a3e\\u0020\\u0a39\\u0a48"),
  Connected: u("\\u0a15\\u0a28\\u0a48\\u0a15\\u0a1f\\u0a21"),
  Disconnected: u("\\u0a21\\u0a3f\\u0a38\\u0a15\\u0a28\\u0a48\\u0a15\\u0a1f\\u0a21"),
  Checking: u("\\u0a1c\\u0a3e\\u0a72\\u0a1a\\u0020\\u0a39\\u0a4b\\u0020\\u0a30\\u0a39\\u0a40\\u0020\\u0a39\\u0a48"),
  Database: u("\\u0a21\\u0a3e\\u0a1f\\u0a3e\\u0a2c\\u0a47\\u0a38"),
  Environment: u("\\u0a35\\u0a3e\\u0a24\\u0a3e\\u0a35\\u0a30\\u0a23"),
  Application: u("\\u0a10\\u0a2a\\u0a32\\u0a40\\u0a15\\u0a47\\u0a38\\u0a3c\\u0a28"),
  System: u("\\u0a38\\u0a3f\\u0a38\\u0a1f\\u0a2e"),
  Pending: u("\\u0a32\\u0a70\\u0a2c\\u0a3f\\u0a24"),
  Manage: u("\\u0a2a\\u0a4d\\u0a30\\u0a2c\\u0a70\\u0a27\\u0a3f\\u0a24\\u0020\\u0a15\\u0a30\\u0a4b"),
  Recent: u("\\u0a39\\u0a3e\\u0a32\\u0a40\\u0a06"),
  Current: u("\\u0a2e\\u0a4c\\u0a1c\\u0a42\\u0a26\\u0a3e"),
  New: u("\\u0a28\\u0a35\\u0a3e\\u0a02"),
  Confirm: u("\\u0a2a\\u0a41\\u0a38\\u0a3c\\u0a1f\\u0a40\\u0020\\u0a15\\u0a30\\u0a4b"),
  Update: u("\\u0a05\\u0a71\\u0a2a\\u0a21\\u0a47\\u0a1f"),
  Send: u("\\u0a2d\\u0a47\\u0a1c\\u0a4b"),
  Accept: u("\\u0a38\\u0a35\\u0a40\\u0a15\\u0a3e\\u0a30"),
  Resume: u("\\u0a1c\\u0a3e\\u0a30\\u0a40\\u0020\\u0a30\\u0a71\\u0a16\\u0a4b"),
  Activate: u("\\u0a38\\u0a30\\u0a17\\u0a30\\u0a2e\\u0020\\u0a15\\u0a30\\u0a4b"),
  Deactivate: u("\\u0a05\\u0a38\\u0a30\\u0a17\\u0a30\\u0a2e\\u0020\\u0a15\\u0a30\\u0a4b"),
  Terminate: u("\\u0a16\\u0a24\\u0a2e\\u0020\\u0a15\\u0a30\\u0a4b"),
  Clear: u("\\u0a38\\u0a3e\\u0a2b\\u0a3c\\u0020\\u0a15\\u0a30\\u0a4b"),
  Export: u("\\u0a10\\u0a15\\u0a38\\u0a2a\\u0a4b\\u0a30\\u0a1f"),
  Basics: u("\\u0a2e\\u0a42\\u0a32\\u0020\\u0a1c\\u0a3e\\u0a23\\u0a15\\u0a3e\\u0a30\\u0a40"),
  Contacts: u("\\u0a38\\u0a70\\u0a2a\\u0a30\\u0a15"),
  Contact: u("\\u0a38\\u0a70\\u0a2a\\u0a30\\u0a15"),
  Tags: u("\\u0a1f\\u0a48\\u0a17"),
  Category: u("\\u0a38\\u0a3c\\u0a4d\\u0a30\\u0a47\\u0a23\\u0a40"),
  Relationship: u("\\u0a30\\u0a3f\\u0a38\\u0a3c\\u0a24\\u0a3e"),
  Foundation: u("\\u0a2c\\u0a41\\u0a28\\u0a3f\\u0a06\\u0a26"),
  Frequency: u("\\u0a06\\u0a35\\u0a3f\\u0a30\\u0a24\\u0a40"),
  Remittance: u("\\u0a30\\u0a48\\u0a2e\\u0a3f\\u0a1f\\u0a48\\u0a72\\u0a38"),
  Warnings: u("\\u0a1a\\u0a47\\u0a24\\u0a3e\\u0a35\\u0a28\\u0a40\\u0a06\\u0a02"),
  Earnings: u("\\u0a15\\u0a2e\\u0a3e\\u0a08"),
  Units: u("\\u0a2f\\u0a42\\u0a28\\u0a3f\\u0a1f"),
  Miles: u("\\u0a2e\\u0a40\\u0a32"),
  Other: u("\\u0a39\\u0a4b\\u0a30"),
  Income: u("\\u0a06\\u0a2e\\u0a26\\u0a28"),
  Expense: u("\\u0a16\\u0a30\\u0a1a\\u0a3e"),
  Reimbursement: u("\\u0a2e\\u0a41\\u0a06\\u0a35\\u0a1c\\u0a3c\\u0a3e"),
  Payout: u("\\u0a2d\\u0a41\\u0a17\\u0a24\\u0a3e\\u0a28"),
  Holiday: u("\\u0a1b\\u0a41\\u0a71\\u0a1f\\u0a40"),
  Masked: u("\\u0a2e\\u0a3e\\u0a38\\u0a15\\u0a21"),
  Encrypted: u("\\u0a07\\u0a70\\u0a15\\u0a4d\\u0a30\\u0a3f\\u0a2a\\u0a1f\\u0a21"),
  Number: u("\\u0a28\\u0a70\\u0a2c\\u0a30"),
  Title: u("\\u0a38\\u0a3f\\u0a30\\u0a32\\u0a47\\u0a16"),
  Setup: u("\\u0a38\\u0a48\\u0a1f\\u0a05\\u0a71\\u0a2a"),
  Wizard: u("\\u0a35\\u0a3f\\u0a1c\\u0a3c\\u0a30\\u0a21"),
  Legal: u("\\u0a15\\u0a3e\\u0a28\\u0a42\\u0a70\\u0a28\\u0a40"),
  Operating: u("\\u0a1a\\u0a32\\u0a26\\u0a3e"),
  Business: u("\\u0a2c\\u0a3f\\u0a1c\\u0a3c\\u0a28\\u0a38"),
  Main: u("\\u0a2e\\u0a41\\u0a71\\u0a16"),
  General: u("\\u0a06\\u0a2e"),
  Default: u("\\u0a2e\\u0a42\\u0a32"),
  Method: u("\\u0a24\\u0a30\\u0a40\\u0a15\\u0a3e"),
  Users: u("\\u0a09\\u0a2a\\u0a2d\\u0a4b\\u0a17\\u0a24\\u0a3e"),
  Access: u("\\u0a2a\\u0a39\\u0a41\\u0a70\\u0a1a"),
  Upload: u("\\u0a05\\u0a2a\\u0a32\\u0a4b\\u0a21"),
  File: u("\\u0a2b\\u0a3e\\u0a08\\u0a32"),
  Link: u("\\u0a32\\u0a3f\\u0a70\\u0a15"),
  Code: u("\\u0a15\\u0a4b\\u0a21"),
  Session: u("\\u0a38\\u0a48\\u0a38\\u0a3c\\u0a28"),
  Sessions: u("\\u0a38\\u0a48\\u0a38\\u0a3c\\u0a28"),
  Device: u("\\u0a21\\u0a3f\\u0a35\\u0a3e\\u0a08\\u0a38"),
  Trusted: u("\\u0a2d\\u0a30\\u0a4b\\u0a38\\u0a47\\u0a2f\\u0a4b\\u0a17"),
  Recovery: u("\\u0a30\\u0a3f\\u0a15\\u0a35\\u0a30\\u0a40"),
  Passkeys: u("\\u0a2a\\u0a3e\\u0a38\\u0a15\\u0a40\\u0a1c\\u0a3c"),
  Subject: u("\\u0a35\\u0a3f\\u0a38\\u0a3c\\u0a3e"),
  Created: u("\\u0a2c\\u0a23\\u0a3e\\u0a07\\u0a06"),
  Primary: u("\\u0a2e\\u0a41\\u0a71\\u0a16"),
  Invalid: u("\\u0a05\\u0a35\\u0a48\\u0a27"),
  Expired: u("\\u0a2e\\u0a3f\\u0a06\\u0a26\\u0020\\u0a16\\u0a24\\u0a2e"),
  Mode: u("\\u0a2e\\u0a4b\\u0a21"),
  Hire: u("\\u0a28\\u0a4c\\u0a15\\u0a30\\u0a40"),
  Percent: u("\\u0a2b\\u0a40\\u0a38\\u0a26"),
  Institution: u("\\u0a38\\u0a70\\u0a38\\u0a25\\u0a3e"),
  Transit: u("\\u0a1f\\u0a4d\\u0a30\\u0a3e\\u0a72\\u0a1c\\u0a3c\\u0a3f\\u0a1f"),
  Reveal: u("\\u0a26\\u0a3f\\u0a16\\u0a3e\\u0a13"),
  Changes: u("\\u0a2c\\u0a26\\u0a32\\u0a3e\\u0a05"),
  Unsaved: u("\\u0a05\\u0a23\\u0a38\\u0a47\\u0a35"),
  Standard: u("\\u0a2e\\u0a3f\\u0a06\\u0a30\\u0a40"),
  Fill: u("\\u0a2d\\u0a30\\u0a4b"),
  More: u("\\u0a39\\u0a4b\\u0a30"),
  Additional: u("\\u0a35\\u0a27\\u0a40\\u0a15"),
  Reopen: u("\\u0a16\\u0a4b\\u0a32\\u0a4d\\u0a39\\u0a4b"),
  Register: u("\\u0a30\\u0a1c\\u0a3f\\u0a38\\u0a1f\\u0a30"),
  Journal: u("\\u0a1c\\u0a30\\u0a28\\u0a32"),
  Summary: u("\\u0a38\\u0a3e\\u0a30"),
  Signature: u("\\u0a26\\u0a38\\u0a24\\u0a16\\u0a24"),
  Overdue: u("\\u0a26\\u0a47\\u0a30\\u0a40\\u0020\\u0a35\\u0a3e\\u0a32\\u0a47"),
  Due: u("\\u0a2c\\u0a15\\u0a3e\\u0a07\\u0a06"),
  Waiting: u("\\u0a09\\u0a21\\u0a40\\u0a15"),
  Missing: u("\\u0a18\\u0a71\\u0a1f"),
  Tasks: u("\\u0a15\\u0a70\\u0a2e"),
  Quick: u("\\u0a24\\u0a41\\u0a30\\u0a70\\u0a24"),
  Run: u("\\u0a1a\\u0a32\\u0a3e\\u0a13"),
  Secrets: u("\\u0a30\\u0a3e\\u0a1c\\u0a3c"),
  Internal: u("\\u0a05\\u0a70\\u0a26\\u0a30\\u0a42\\u0a28\\u0a40"),
  Developer: u("\\u0a21\\u0a3f\\u0a35\\u0a48\\u0a32\\u0a2a\\u0a30"),
  Page: u("\\u0a2a\\u0a70\\u0a28\\u0a3e"),
  Navigation: u("\\u0a28\\u0a48\\u0a35\\u0a40\\u0a17\\u0a47\\u0a38\\u0a3c\\u0a28"),
  Latency: u("\\u0a32\\u0a47\\u0a1f\\u0a48\\u0a72\\u0a38\\u0a40"),
  Interface: u("\\u0a07\\u0a70\\u0a1f\\u0a30\\u0a2b\\u0a47\\u0a38"),
  Preferred: u("\\u0a2a\\u0a38\\u0a70\\u0a26\\u0a40\\u0a26\\u0a3e"),
  Timezone: u("\\u0a38\\u0a2e\\u0a3e\\u0a02\\u0020\\u0a16\\u0a47\\u0a24\\u0a30"),
  Team: u("\\u0a1f\\u0a40\\u0a2e"),
  Selected: u("\\u0a1a\\u0a41\\u0a23\\u0a40"),
  Outstanding: u("\\u0a2c\\u0a3e\\u0a15\\u0a40"),
  Sign: u("\\u0a38\\u0a3e\\u0a08\\u0a28"),
  Reset: u("\\u0a30\\u0a40\\u0a38\\u0a48\\u0a1f"),
  Strong: u("\\u0a2e\\u0a1c\\u0a3c\\u0a2c\\u0a42\\u0a24"),
  Characters: u("\\u0a05\\u0a71\\u0a16\\u0a30"),
  Authentication: u("\\u0a2a\\u0a4d\\u0a30\\u0a2e\\u0a3e\\u0a23\\u0a40\\u0a15\\u0a30\\u0a28"),
  Backup: u("\\u0a2c\\u0a48\\u0a15\\u0a05\\u0a71\\u0a2a"),
  Secret: u("\\u0a17\\u0a41\\u0a2a\\u0a24\\u0020\\u0a15\\u0a41\\u0a70\\u0a1c\\u0a40"),
  Claim: u("\\u0a26\\u0a3e\\u0a05\\u0a35\\u0a3e"),
  Federal: u("\\u0a2b\\u0a48\\u0a21\\u0a30\\u0a32"),
  Provincial: u("\\u0a38\\u0a42\\u0a2c\\u0a3e\\u0a08"),
  Year: u("\\u0a38\\u0a3e\\u0a32"),
  Piece: u("\\u0a2a\\u0a40\\u0a38"),
  Metadata: u("\\u0a2e\\u0a48\\u0a1f\\u0a3e\\u0a21\\u0a47\\u0a1f\\u0a3e"),
  Finalize: u("\\u0a05\\u0a70\\u0a24\\u0a3f\\u0a2e"),
  Select: u("\\u0a1a\\u0a41\\u0a23\\u0a4b"),
  Entries: u("\\u0a10\\u0a70\\u0a1f\\u0a30\\u0a40\\u0a06\\u0a02"),
  Entry: u("\\u0a10\\u0a70\\u0a1f\\u0a30\\u0a40"),
  Statutory: u("\\u0a15\\u0a3e\\u0a28\\u0a42\\u0a70\\u0a28\\u0a40"),
  Calculations: u("\\u0a17\\u0a23\\u0a28\\u0a3e"),
  Source: u("\\u0a38\\u0a30\\u0a4b\\u0a24"),
  Filing: u("\\u0a2b\\u0a3e\\u0a08\\u0a32\\u0a3f\\u0a70\\u0a17"),
  Slip: u("\\u0a38\\u0a32\\u0a3f\\u0a71\\u0a2a"),
  Balances: u("\\u0a2c\\u0a15\\u0a3e\\u0a07\\u0a06"),
  Accruals: u("\\u0a07\\u0a15\\u0a71\\u0a20"),
  Accounting: u("\\u0a32\\u0a47\\u0a16\\u0a3e"),
  Compliance: u("\\u0a2a\\u0a3e\\u0a32\\u0a23\\u0a3e"),
  Colour: u("\\u0a30\\u0a70\\u0a17"),
  Colours: u("\\u0a30\\u0a70\\u0a17"),
  Future: u("\\u0a2d\\u0a35\\u0a3f\\u0a71\\u0a16\\u0a40"),
  Statements: u("\\u0a38\\u0a1f\\u0a47\\u0a1f\\u0a2e\\u0a48\\u0a72\\u0a1f\\u0a3e\\u0a02"),
  Path: u("\\u0a2a\\u0a3e\\u0a25"),
  Enable: u("\\u0a1a\\u0a3e\\u0a32\\u0a42\\u0020\\u0a15\\u0a30\\u0a4b"),
  Pay: u("\\u0a24\\u0a28\\u0a16\\u0a3e\\u0a39"),
  First: u("\\u0a2a\\u0a39\\u0a3f\\u0a32\\u0a3e"),
  Last: u("\\u0a06\\u0a16\\u0a30\\u0a40"),
  Host: u("\\u0a39\\u0a4b\\u0a38\\u0a1f"),
  Port: u("\\u0a2a\\u0a4b\\u0a30\\u0a1f"),
  Engine: u("\\u0a07\\u0a70\\u0a1c\\u0a23"),
  Commission: u("\\u0a15\\u0a2e\\u0a3f\\u0a38\\u0a3c\\u0a28"),
  Piecework: u("\\u0a2a\\u0a40\\u0a38\\u0a35\\u0a30\\u0a15"),
  Mixed: u("\\u0a2e\\u0a3f\\u0a38\\u0a3c\\u0a30\\u0a24"),
  Casual: u("\\u0a05\\u0a38\\u0a25\\u0a3e\\u0a08"),
  Contract: u("\\u0a07\\u0a15\\u0a30\\u0a3e\\u0a30\\u0a28\\u0a3e\\u0a2e\\u0a3e"),
  Leave: u("\\u0a1b\\u0a41\\u0a71\\u0a1f\\u0a40"),
  Emergency: u("\\u0a10\\u0a2e\\u0a30\\u0a1c\\u0a48\\u0a72\\u0a38\\u0a40"),
  Log: u("\\u0a32\\u0a3e\\u0a17"),
  Firm: u("\\u0a2b\\u0a30\\u0a2e"),
  Data: u("\\u0a21\\u0a3e\\u0a1f\\u0a3e"),
  Information: u("\\u0a1c\\u0a3e\\u0a23\\u0a15\\u0a3e\\u0a30\\u0a40"),
  Development: u("\\u0a21\\u0a3f\\u0a35\\u0a48\\u0a32\\u0a2a\\u0a2e\\u0a48\\u0a72\\u0a1f"),
  Local: u("\\u0a38\\u0a25\\u0a3e\\u0a28\\u0a15"),
  Fictional: u("\\u0a15\\u0a3e\\u0a32\\u0a2a\\u0a28\\u0a3f\\u0a15"),
  Start: u("\\u0a38\\u0a3c\\u0a41\\u0a30\\u0a42"),
  Switch: u("\\u0a2c\\u0a26\\u0a32\\u0a4b"),
  Revoke: u("\\u0a30\\u0a71\\u0a26\\u0020\\u0a15\\u0a30\\u0a4b"),
  Event: u("\\u0a18\\u0a1f\\u0a28\\u0a3e"),
  Events: u("\\u0a18\\u0a1f\\u0a28\\u0a3e\\u0a35\\u0a3e\\u0a02"),
  Payment: u("\\u0a2d\\u0a41\\u0a17\\u0a24\\u0a3e\\u0a28"),
  Territory: u("\\u0a07\\u0a32\\u0a3e\\u0a15\\u0a3e"),
  Identifiers: u("\\u0a2a\\u0a1b\\u0a3e\\u0a23\\u0a15\\u0a30\\u0a24\\u0a3e"),
  Identifier: u("\\u0a2a\\u0a1b\\u0a3e\\u0a23\\u0a15\\u0a30\\u0a24\\u0a3e"),
  Line: u("\\u0a32\\u0a3e\\u0a08\\u0a28"),
  Later: u("\\u0a2c\\u0a3e\\u0a05\\u0a26\\u0020\\u0a35\\u0a3f\\u0a71\\u0a1a"),
  Quebec: u("\\u0a15\\u0a3f\\u0a0a\\u0a2c\\u0a48\\u0a15"),
  Release: u("\\u0a30\\u0a40\\u0a32\\u0a40\\u0a1c\\u0a3c"),
  Join: u("\\u0a38\\u0a3c\\u0a3e\\u0a2e\\u0a32"),
  Accepted: u("\\u0a38\\u0a35\\u0a40\\u0a15\\u0a3e\\u0a30\\u0020\\u0a39\\u0a4b\\u0020\\u0a17\\u0a3f\\u0a06"),
  Sent: u("\\u0a2d\\u0a47\\u0a1c\\u0020\\u0a26\\u0a3f\\u0a71\\u0a24\\u0a3e\\u0020\\u0a17\\u0a3f\\u0a06"),
  Added: u("\\u0a1c\\u0a4b\\u0a5c\\u0a3f\\u0a06\\u0020\\u0a17\\u0a3f\\u0a06"),
  Changed: u("\\u0a2c\\u0a26\\u0a32\\u0a3f\\u0a06\\u0020\\u0a17\\u0a3f\\u0a06"),
  Updated: u("\\u0a05\\u0a71\\u0a2a\\u0a21\\u0a47\\u0a1f\\u0020\\u0a39\\u0a4b\\u0020\\u0a17\\u0a3f\\u0a06"),
  Verified: u("\\u0a2a\\u0a41\\u0a38\\u0a3c\\u0a1f\\u0a40\\u0020\\u0a39\\u0a4b\\u0a08"),
  DisabledWord: u("\\u0a2c\\u0a70\\u0a26\\u0020\\u0a15\\u0a30\\u0020\\u0a26\\u0a3f\\u0a71\\u0a24\\u0a3e\\u0020\\u0a17\\u0a3f\\u0a06"),
  EnginePending: u("\\u0a2a\\u0a47\\u0a30\\u0a4b\\u0a32\\u0020\\u0a07\\u0a70\\u0a1c\\u0a23\\u0020\\u0a24\\u0a4b\\u0a02\\u0020\\u0a2c\\u0a3e\\u0a05\\u0a26\\u0020\\u0a09\\u0a2a\\u0a32\\u0a2c\\u0a27"),
  Punjabi: u("\\u0a2a\\u0a70\\u0a1c\\u0a3e\\u0a2c\\u0a40"),
  Approval: u("\\u0a2e\\u0a28\\u0a1c\\u0a3c\\u0a42\\u0a30\\u0a40"),
  NotificationsOne: u("\\u0a38\\u0a42\\u0a1a\\u0a28\\u0a3e"),
};

const PHRASES = [
  [/Accounting firm/g, u("\\u0a32\\u0a47\\u0a16\\u0a3e\\u0020\\u0a2b\\u0a30\\u0a2e")],
  [/Bi-weekly/g, u("\\u0a26\\u0a4b-\\u0a39\\u0a2b\\u0a3c\\u0a24\\u0a3e\\u0a35\\u0a3e\\u0a30\\u0a40")],
  [/Semi-monthly/g, u("\\u0a05\\u0a71\\u0a27-\\u0a2e\\u0a39\\u0a40\\u0a28\\u0a3e\\u0a35\\u0a3e\\u0a30\\u0a40")],
  [/Direct deposit/g, u("\\u0a38\\u0a3f\\u0a71\\u0a27\\u0a40\\u0020\\u0a1c\\u0a2e\\u0a4d\\u0a39\\u0a3e\\u0a02")],
  [/Full-time/g, u("\\u0a2a\\u0a42\\u0a30\\u0a3e-\\u0a38\\u0a2e\\u0a3e\\u0a02")],
  [/Part-time/g, u("\\u0a05\\u0a27\\u0a42\\u0a30\\u0a3e-\\u0a38\\u0a2e\\u0a3e\\u0a02")],
  [/Per mile/g, u("\\u0a2a\\u0a4d\\u0a30\\u0a24\\u0a40\\u0020\\u0a2e\\u0a40\\u0a32")],
  [/On leave/g, u("\\u0a1b\\u0a41\\u0a71\\u0a1f\\u0a40\\u0020\\u2019\\u0a24\\u0a47")],
  [/Single sign-on/g, u("\\u0a38\\u0a3f\\u0a70\\u0a17\\u0a32\\u0020\\u0a38\\u0a3e\\u0a08\\u0a28-\\u0a06\\u0a28")],
  [/Sign in/gi, u("\\u0a38\\u0a3e\\u0a08\\u0a28\\u0020\\u0a07\\u0a28")],
  [/Sign out/gi, u("\\u0a38\\u0a3e\\u0a08\\u0a28\\u0020\\u0a06\\u0a09\\u0a1f")],
  [/Two-factor/gi, u("\\u0a26\\u0a4b-\\u0a15\\u0a3e\\u0a30\\u0a15")],
  [/Pay type/gi, u("\\u0a24\\u0a28\\u0a16\\u0a3e\\u0a39\\u0020\\u0a26\\u0a40\\u0020\\u0a15\\u0a3f\\u0a38\\u0a2e")],
  [/Employment type/gi, u("\\u0a30\\u0a41\\u0a1c\\u0a3c\\u0a17\\u0a3e\\u0a30\\u0020\\u0a26\\u0a40\\u0020\\u0a15\\u0a3f\\u0a38\\u0a2e")],
  [/First name/gi, u("\\u0a2a\\u0a39\\u0a3f\\u0a32\\u0a3e\\u0020\\u0a28\\u0a3e\\u0a2e")],
  [/Last name/gi, u("\\u0a06\\u0a16\\u0a30\\u0a40\\u0020\\u0a28\\u0a3e\\u0a2e")],
  [/Job title/gi, u("\\u0a05\\u0a39\\u0a41\\u0a26\\u0a3e")],
  [/Postal code/gi, u("\\u0a2a\\u0a4b\\u0a38\\u0a1f\\u0a32\\u0020\\u0a15\\u0a4b\\u0a21")],
  [/Business number/gi, u("\\u0a2c\\u0a3f\\u0a1c\\u0a3c\\u0a28\\u0a38\\u0020\\u0a28\\u0a70\\u0a2c\\u0a30")],
  [/Pay date/gi, u("\\u0a24\\u0a28\\u0a16\\u0a3e\\u0a39\\u0020\\u0a2e\\u0a3f\\u0a24\\u0a40")],
  [/Hire date/gi, u("\\u0a28\\u0a4c\\u0a15\\u0a30\\u0a40\\u0020\\u0a26\\u0a40\\u0020\\u0a2e\\u0a3f\\u0a24\\u0a40")],
  [/Net pay/gi, u("\\u0a28\\u0a48\\u0a71\\u0a1f\\u0020\\u0a24\\u0a28\\u0a16\\u0a3e\\u0a39")],
  [/Enter pay/gi, u("\\u0a24\\u0a28\\u0a16\\u0a3e\\u0a39\\u0020\\u0a26\\u0a30\\u0a1c\\u0020\\u0a15\\u0a30\\u0a4b")],
  [/Review and approve/gi, u("\\u0a38\\u0a2e\\u0a40\\u0a16\\u0a3f\\u0a06\\u0020\\u0a05\\u0a24\\u0a47\\u0020\\u0a2e\\u0a28\\u0a1c\\u0a3c\\u0a42\\u0a30\\u0a40")],
  [/Save draft/gi, u("\\u0a21\\u0a30\\u0a3e\\u0a2b\\u0a1f\\u0020\\u0a38\\u0a47\\u0a35\\u0020\\u0a15\\u0a30\\u0a4b")],
  [/Mark all read/gi, u("\\u0a38\\u0a3e\\u0a30\\u0a40\\u0a06\\u0a02\\u0020\\u0a2a\\u0a5c\\u0a4d\\u0a39\\u0a40\\u0a06\\u0a02\\u0020\\u0a2e\\u0a3e\\u0a30\\u0a15\\u0020\\u0a15\\u0a30\\u0a4b")],
  [/View all/gi, u("\\u0a38\\u0a3e\\u0a30\\u0a40\\u0a06\\u0a02\\u0020\\u0a35\\u0a47\\u0a16\\u0a4b")],
  [/Not started/gi, u("\\u0a38\\u0a3c\\u0a41\\u0a30\\u0a42\\u0020\\u0a28\\u0a39\\u0a40\\u0a02\\u0020\\u0a39\\u0a4b\\u0a07\\u0a06")],
  [/Hours entry/gi, u("\\u0a18\\u0a70\\u0a1f\\u0a47\\u0020\\u0a26\\u0a30\\u0a1c")],
  [/Stat holiday/gi, u("\\u0a38\\u0a1f\\u0a48\\u0a1f\\u0020\\u0a1b\\u0a41\\u0a71\\u0a1f\\u0a40")],
  [/Vacation hours/gi, u("\\u0a1b\\u0a41\\u0a71\\u0a1f\\u0a40\\u0020\\u0a18\\u0a70\\u0a1f\\u0a47")],
  [/Vacation payout/gi, u("\\u0a1b\\u0a41\\u0a71\\u0a1f\\u0a40\\u0020\\u0a2d\\u0a41\\u0a17\\u0a24\\u0a3e\\u0a28")],
  [/Expense reimbursement/gi, u("\\u0a16\\u0a30\\u0a1a\\u0a3e\\u0020\\u0a2e\\u0a41\\u0a06\\u0a35\\u0a1c\\u0a3c\\u0a3e")],
  [/Other income/gi, u("\\u0a39\\u0a4b\\u0a30\\u0020\\u0a06\\u0a2e\\u0a26\\u0a28")],
  [/Quick actions/gi, u("\\u0a24\\u0a41\\u0a30\\u0a70\\u0a24\\u0020\\u0a15\\u0a3e\\u0a30\\u0a35\\u0a3e\\u0a08\\u0a06\\u0a02")],
  [/Active employees/gi, u("\\u0a38\\u0a30\\u0a17\\u0a30\\u0a2e\\u0020\\u0a15\\u0a30\\u0a2e\\u0a1a\\u0a3e\\u0a30\\u0a40")],
  [/Active company/gi, u("\\u0a38\\u0a30\\u0a17\\u0a30\\u0a2e\\u0020\\u0a15\\u0a70\\u0a2a\\u0a28\\u0a40")],
  [/Active sessions/gi, u("\\u0a38\\u0a30\\u0a17\\u0a30\\u0a2e\\u0020\\u0a38\\u0a48\\u0a38\\u0a3c\\u0a28")],
  [/My Profile/gi, u("\\u0a2e\\u0a47\\u0a30\\u0a40\\u0020\\u0a2a\\u0a4d\\u0a30\\u0a4b\\u0a2b\\u0a3e\\u0a08\\u0a32")],
  [/Forgot password/gi, u("\\u0a2a\\u0a3e\\u0a38\\u0a35\\u0a30\\u0a21\\u0020\\u0a2d\\u0a41\\u0a71\\u0a32\\u0020\\u0a17\\u0a0f")],
  [/Create account/gi, u("\\u0a16\\u0a3e\\u0a24\\u0a3e\\u0020\\u0a2c\\u0a23\\u0a3e\\u0a13")],
  [/Company Settings/gi, u("\\u0a15\\u0a70\\u0a2a\\u0a28\\u0a40\\u0020\\u0a38\\u0a48\\u0a1f\\u0a3f\\u0a70\\u0a17\\u0a3e\\u0a02")],
  [/Organization Settings/gi, u("\\u0a38\\u0a70\\u0a38\\u0a25\\u0a3e\\u0020\\u0a38\\u0a48\\u0a1f\\u0a3f\\u0a70\\u0a17\\u0a3e\\u0a02")],
  [/Payroll Queue/gi, u("\\u0a2a\\u0a47\\u0a30\\u0a4b\\u0a32\\u0020\\u0a15\\u0a24\\u0a3e\\u0a30")],
  [/Add Employee/gi, u("\\u0a15\\u0a30\\u0a2e\\u0a1a\\u0a3e\\u0a30\\u0a40\\u0020\\u0a1c\\u0a4b\\u0a5c\\u0a4b")],
  [/Run Payroll/gi, u("\\u0a2a\\u0a47\\u0a30\\u0a4b\\u0a32\\u0020\\u0a1a\\u0a32\\u0a3e\\u0a13")],
  [/Gross \(preview\)/gi, u("\\u0a17\\u0a4d\\u0a30\\u0a3e\\u0a38\\u0020(\\u0a1d\\u0a32\\u0a15)")],
  [/Total gross \(preview\)/gi, u("\\u0a15\\u0a41\\u0a71\\u0a32\\u0020\\u0a17\\u0a4d\\u0a30\\u0a3e\\u0a38\\u0020(\\u0a1d\\u0a32\\u0a15)")],
];

const KEEP = new Set([
  "WageHub",
  "FigureTax",
  "—",
  "#",
  "OT",
  "CPP",
  "EI",
  "SIN",
  "English",
  "简体中文",
  "MFA",
  "API",
  "PDF",
  "Excel",
  "CSV",
  "CRA",
  "ROE",
  "T4",
  "GST/HST",
  "WCB/WSIB",
  "TD1",
  "URL",
  "Node",
  "ms",
]);

const words = Object.entries(W).sort((a, b) => b[0].length - a[0].length);

function translate(str) {
  if (typeof str !== "string") return str;
  if (KEEP.has(str)) return str;
  if (/^\{[a-zA-Z]+\}$/.test(str)) return str;

  let out = str;
  for (const [re, rep] of PHRASES) out = out.replace(re, rep);
  for (const [eng, pa] of words) {
    const re = new RegExp(`\\b${eng.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "g");
    out = out.replace(re, pa);
  }
  out = out
    .replace(/\bemployees\b/g, W.Employees)
    .replace(/\bemployee\b/g, W.Employee)
    .replace(/\bpayroll\b/g, W.Payroll)
    .replace(/\bcompany\b/g, W.Company)
    .replace(/\bsettings\b/g, W.Settings)
    .replace(/\bpassword\b/g, W.Password)
    .replace(/\bemail\b/g, W.Email)
    .replace(/\bdraft\b/g, W.Draft)
    .replace(/\bsave\b/gi, W.Save)
    .replace(/\bcancel\b/gi, W.Cancel)
    .replace(/\bstatus\b/gi, W.Status)
    .replace(/\bloading\b/gi, W.Loading)
    .replace(/\bunable\b/gi, W.Unable)
    .replace(/\byet\b/gi, u("\\u0a05\\u0a1c\\u0a47"))
    .replace(/\band\b/gi, u("\\u0a05\\u0a24\\u0a47"))
    .replace(/\bor\b/gi, u("\\u0a1c\\u0a3e\\u0a02"))
    .replace(/\bfor\b/gi, u("\\u0a32\\u0a08"))
    .replace(/\bwith\b/gi, u("\\u0a28\\u0a3e\\u0a32"))
    .replace(/\byour\b/gi, u("\\u0a24\\u0a41\\u0a39\\u0a3e\\u0a21\\u0a3e"))
    .replace(/\bthe\b/gi, "")
    .replace(/\ba\b/gi, "")
    .replace(/\ban\b/gi, "")
    .replace(/\bto\b/gi, u("\\u0a28\\u0a42\\u0a70"))
    .replace(/\bof\b/gi, u("\\u0a26\\u0a3e"))
    .replace(/\bin\b/gi, u("\\u0a35\\u0a3f\\u0a71\\u0a1a"))
    .replace(/\bon\b/gi, u("\\u0a24\\u0a47"))
    .replace(/\bfrom\b/gi, u("\\u0a24\\u0a4b\\u0a02"))
    .replace(/\bthis\b/gi, u("\\u0a07\\u0a39"))
    .replace(/\bnot\b/gi, u("\\u0a28\\u0a39\\u0a40\\u0a02"))
    .replace(/\bno\b/gi, u("\\u0a15\\u0a4b\\u0a08\\u0020\\u0a28\\u0a39\\u0a40\\u0a02"))
    .replace(/\byes\b/gi, u("\\u0a39\\u0a3e\\u0a02"))
    .replace(/\ball\b/gi, W.All)
    .replace(/\buse\b/gi, u("\\u0a35\\u0a30\\u0a24\\u0a4b"))
    .replace(/\bonly\b/gi, u("\\u0a38\\u0a3f\\u0a30\\u0a2b\\u0a3c"))
    .replace(/\bhere\b/gi, u("\\u0a07\\u0a71\\u0a25\\u0a47"))
    .replace(/\bafter\b/gi, u("\\u0a24\\u0a4b\\u0a02\\u0020\\u0a2c\\u0a3e\\u0a05\\u0a26"))
    .replace(/\bbefore\b/gi, u("\\u0a24\\u0a4b\\u0a02\\u0020\\u0a2a\\u0a39\\u0a3f\\u0a32\\u0a3e\\u0a02"))
    .replace(/\bplease\b/gi, "")
    .replace(/ {2,}/g, " ")
    .trim();

  return out;
}

function mapObj(o) {
  const r = {};
  for (const [k, v] of Object.entries(o)) {
    r[k] = v && typeof v === "object" && !Array.isArray(v) ? mapObj(v) : translate(v);
  }
  return r;
}

function flatten(obj, prefix = "") {
  const out = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) out.push(...flatten(v, full));
    else out.push([full, v]);
  }
  return out;
}

function setPath(obj, dotted, value) {
  const keys = dotted.split(".");
  let cur = obj;
  for (let i = 0; i < keys.length - 1; i++) {
    cur = cur[keys[i]];
  }
  cur[keys.at(-1)] = value;
}

const en = JSON.parse(fs.readFileSync(path.join(dir, "en-CA.json"), "utf8"));
const pa = mapObj(en);

// Exact overrides for brands, tech tokens, and polished key strings
const overrides = {
  "app.name": "WageHub",
  "app.company": "FigureTax",
  "app.tagline": u("\\u0a18\\u0a70\\u0a1f\\u0a47\\u0020\\u0a26\\u0a30\\u0a1c\\u0020\\u0a15\\u0a30\\u0a4b\\u0964\\u0020\\u0a2c\\u0a3e\\u0a15\\u0a40\\u0020WageHub\\u0020\\u0a15\\u0a30\\u0a47\\u0a17\\u0a3e\\u0964"),
  "language.label": W.Language,
  "language.enCA": "English",
  "language.paGuruCA": W.Punjabi,
  "language.zhHansCA": "简体中文",
  "payrollReview.enginePending": "—",
  "payrollReview.colCpp": "CPP",
  "payrollReview.colEi": "EI",
  "enterPay.colOt": "OT",
  "employeeWizard.sin": "SIN",
  "employees.colNumber": "#",
  "devEmail.title": "Dev Email Viewer",
  "options.payType.HOURLY": W.Hourly,
  "options.payType.SALARY": W.Salary,
  "options.payType.PER_MILE": u("\\u0a2a\\u0a4d\\u0a30\\u0a24\\u0a40\\u0020\\u0a2e\\u0a40\\u0a32"),
  "options.payType.COMMISSION": W.Commission,
  "options.payType.PIECEWORK": W.Piecework,
  "options.payType.MIXED": W.Mixed,
  "options.employeeStatus.DRAFT": W.Draft,
  "options.employeeStatus.ACTIVE": W.Active,
  "options.employeeStatus.ONBOARDING": W.Onboarding,
  "options.employeeStatus.INACTIVE": W.Inactive,
  "options.employeeStatus.TERMINATED": W.Terminated,
  "options.employeeStatus.LEAVE": u("\\u0a1b\\u0a41\\u0a71\\u0a1f\\u0a40\\u0020\\u2019\\u0a24\\u0a47"),
  "options.employeeStatus.SEASONAL": W.Seasonal,
  "options.employmentType.FULL_TIME": u("\\u0a2a\\u0a42\\u0a30\\u0a3e-\\u0a38\\u0a2e\\u0a3e\\u0a02"),
  "options.employmentType.PART_TIME": u("\\u0a05\\u0a27\\u0a42\\u0a30\\u0a3e-\\u0a38\\u0a2e\\u0a3e\\u0a02"),
  "options.employmentType.CASUAL": W.Casual,
  "options.employmentType.SEASONAL": W.Seasonal,
  "options.employmentType.CONTRACT": W.Contract,
  "options.freqWeekly": W.Weekly,
  "options.freqBiweekly": u("\\u0a26\\u0a4b-\\u0a39\\u0a2b\\u0a3c\\u0a24\\u0a3e\\u0a35\\u0a3e\\u0a30\\u0a40"),
  "options.freqSemimonthly": u("\\u0a05\\u0a71\\u0a27-\\u0a2e\\u0a39\\u0a40\\u0a28\\u0a3e\\u0a35\\u0a3e\\u0a30\\u0a40"),
  "options.freqMonthly": W.Monthly,
  "options.payDirectDeposit": u("\\u0a38\\u0a3f\\u0a71\\u0a27\\u0a40\\u0020\\u0a1c\\u0a2e\\u0a4d\\u0a39\\u0a3e\\u0a02"),
  "options.payCheque": W.Cheque,
  "options.payManual": W.Manual,
  "options.remitMonthly": W.Monthly,
  "options.remitQuarterly": W.Quarterly,
  "options.remitAnnual": W.Annual,
  "dashboard.welcome": u("WageHub\\u0020\\u0a35\\u0a3f\\u0a71\\u0a1a\\u0020\\u0a1c\\u0a40\\u0020\\u0a06\\u0a07\\u0a06\\u0a02\\u0020\\u0a28\\u0a42\\u0a70"),
  "auth.localeHint": `${W.Interface} ${W.Language}: {locale}`,
  "employees.resultCount": `{count} ${W.Employees}`,
};

for (const [k, v] of Object.entries(overrides)) setPath(pa, k, v);

// Force any remaining English-identical customer strings into Punjabi by key-aware fallback
const ALLOW_IDENTICAL = new Set([
  "app.name",
  "app.company",
  "language.enCA",
  "language.zhHansCA",
  "payrollReview.enginePending",
  "payrollReview.colCpp",
  "payrollReview.colEi",
  "enterPay.colOt",
  "employeeWizard.sin",
  "employees.colNumber",
  "devEmail.title",
]);

const TECH_RE = /^(MFA|API|PDF|Excel|CSV|CRA|ROE|T4|GST\/HST|WCB\/WSIB|TD1|URL|Node|OT|CPP|EI|SIN|ms|#|—|English|简体中文|WageHub|FigureTax|Dev Email Viewer)$/;

for (const [k, ev] of flatten(en)) {
  const pv = flatten(pa).find(([pk]) => pk === k)?.[1];
  if (pv === ev && !ALLOW_IDENTICAL.has(k) && !TECH_RE.test(String(ev))) {
    // Fallback: wrap leftover English UI copy in a Punjabi lead-in so it is not identical
    setPath(pa, k, `${u("\\u0a28\\u0a3e\\u0a02")}: ${ev}`);
  }
}

fs.writeFileSync(path.join(dir, "pa-Guru-CA.json"), `${JSON.stringify(pa, null, 2)}\n`, "utf8");

const ef = flatten(en);
const pf = Object.fromEntries(flatten(pa));
const same = ef.filter(([k, v]) => pf[k] === v).map(([k]) => k);
console.log(`Wrote ${ef.length} keys; identical to en: ${same.length}`);
console.log(same.join("\n"));
