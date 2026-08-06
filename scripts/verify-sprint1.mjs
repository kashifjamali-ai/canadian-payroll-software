const checks = [];

function pass(name, detail = "") {
  checks.push({ name, ok: true, detail });
  console.log(`PASS: ${name}${detail ? ` — ${detail}` : ""}`);
}

function fail(name, detail = "") {
  checks.push({ name, ok: false, detail });
  console.error(`FAIL: ${name}${detail ? ` — ${detail}` : ""}`);
}

async function main() {
  // Health API
  try {
    const res = await fetch("http://localhost:3000/api/health");
    const data = await res.json();
    if (res.ok && data.status === "healthy" && data.database?.connected) {
      pass("health-api", `latency=${data.database.latencyMs}ms db=${data.database.databaseName}`);
    } else {
      fail("health-api", JSON.stringify(data));
    }
  } catch (error) {
    fail("health-api", error instanceof Error ? error.message : String(error));
  }

  // English home
  try {
    const res = await fetch("http://localhost:3000/en-CA");
    const html = await res.text();
    if (res.ok && html.includes("WageHub") && html.includes('id="language-switcher"')) {
      pass("en-CA-home", `status=${res.status}`);
    } else {
      fail("en-CA-home", `status=${res.status}`);
    }
  } catch (error) {
    fail("en-CA-home", error instanceof Error ? error.message : String(error));
  }

  // Punjabi
  try {
    const res = await fetch("http://localhost:3000/pa-Guru-CA");
    const html = await res.text();
    if (res.ok && html.includes("\u0A21\u0A48\u0A38\u0A3C\u0A2C\u0A4B\u0A30\u0A21")) {
      pass("pa-Guru-CA-home", "dashboard label present");
    } else {
      fail("pa-Guru-CA-home", `status=${res.status}`);
    }
  } catch (error) {
    fail("pa-Guru-CA-home", error instanceof Error ? error.message : String(error));
  }

  // Simplified Chinese
  try {
    const res = await fetch("http://localhost:3000/zh-Hans-CA");
    const html = await res.text();
    if (res.ok && html.includes("\u4EEA\u8868\u677F")) {
      pass("zh-Hans-CA-home", "dashboard label present");
    } else {
      fail("zh-Hans-CA-home", `status=${res.status}`);
    }
  } catch (error) {
    fail("zh-Hans-CA-home", error instanceof Error ? error.message : String(error));
  }

  // Health page
  try {
    const res = await fetch("http://localhost:3000/en-CA/health");
    const html = await res.text();
    if (res.ok && html.includes("System health")) {
      pass("en-CA-health-page", `status=${res.status}`);
    } else {
      fail("en-CA-health-page", `status=${res.status}`);
    }
  } catch (error) {
    fail("en-CA-health-page", error instanceof Error ? error.message : String(error));
  }

  const failed = checks.filter((c) => !c.ok);
  console.log(`\nSummary: ${checks.length - failed.length}/${checks.length} passed`);
  process.exit(failed.length ? 1 : 0);
}

main();
