/* ===========================================================================
   每周自动连通性检测脚本（零依赖，仅用 Node 22 原生 fetch）。
   只访问公开注册页与公开状态接口（New API /api/status、Sub2API /api/v1/settings/public），
   不登录、不绕过任何验证或拦截，将真实检测结果写入 status.json。
=========================================================================== */

import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { RELAYS } from "../data.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const TIMEOUT_MS = 15000;

async function fetchJson(url) {
  try {
    const res = await fetch(url, {
      redirect: "follow",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { "User-Agent": "ai-relay-health-check/1.0 (+https://github.com/jliushi/ai-relay)" },
    });
    if (!res.ok) return null;
    const text = await res.text();
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function probeRelay(relay) {
  const origin = `https://${relay.host}`;
  const started = Date.now();
  const result = {
    host: relay.host,
    reachable: false,
    httpStatus: null,
    latencyMs: null,
    registrationOpen: null,
    checkinEnabled: null,
    apiType: null,
    error: null,
  };

  try {
    const res = await fetch(relay.aff, {
      redirect: "follow",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { "User-Agent": "ai-relay-health-check/1.0 (+https://github.com/jliushi/ai-relay)" },
    });
    result.httpStatus = res.status;
    result.latencyMs = Date.now() - started;
    result.reachable = res.status >= 200 && res.status < 400;
    await res.body?.cancel?.();
  } catch (err) {
    result.latencyMs = Date.now() - started;
    result.error = err?.name === "TimeoutError" ? "timeout" : String(err?.cause?.code || err?.message || "network_error").slice(0, 60);
  }

  // Probe standard public status endpoints (read-only JSON) for registration/check-in flags.
  const newApi = await fetchJson(`${origin}/api/status`);
  if (newApi && newApi.data && typeof newApi.data === "object") {
    result.apiType = "new-api";
    if (typeof newApi.data.register_enabled === "boolean") result.registrationOpen = newApi.data.register_enabled;
    if (typeof newApi.data.checkin_enabled === "boolean") result.checkinEnabled = newApi.data.checkin_enabled;
  } else {
    const sub2api = await fetchJson(`${origin}/api/v1/settings/public`);
    if (sub2api && sub2api.data && typeof sub2api.data === "object") {
      result.apiType = "sub2api";
      if (typeof sub2api.data.registration_enabled === "boolean") result.registrationOpen = sub2api.data.registration_enabled;
      const hasCheckinMenu = Array.isArray(sub2api.data.custom_menu_items) &&
        sub2api.data.custom_menu_items.some((item) => /checkin|claim|签到|领取/i.test(`${item.id || ""} ${item.label || ""} ${item.url || ""}`));
      if (hasCheckinMenu) result.checkinEnabled = true;
    }
  }

  return [relay.id, result];
}

const now = new Date();
const checkedDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(now);
const active = RELAYS.filter((r) => !r.unavailable);
const entries = await Promise.all(active.map(probeRelay));

const payload = {
  checkedAt: now.toISOString(),
  checkedDate,
  stations: Object.fromEntries(entries),
};

writeFileSync(resolve(root, "status.json"), JSON.stringify(payload, null, 2) + "\n");
console.log(`Checked ${entries.length} stations on ${checkedDate}:`);
for (const [id, info] of entries) {
  console.log(`- ${id} (${info.host}): reachable=${info.reachable} HTTP=${info.httpStatus} latency=${info.latencyMs}ms reg=${info.registrationOpen} checkin=${info.checkinEnabled} type=${info.apiType || "unknown"}${info.error ? " err=" + info.error : ""}`);
}
