// Live probe: measure the real context window OpenCode Free serves per model id.
//
// Reuses the production fingerprint (open-sse/executors/opencode.js v2 CLI shape)
// and rides the VPSEase SOCKS5 egress by default. Sends a single huge user
// message and watches for the 400 context_length_exceeded boundary:
// each round halves the filler until the request succeeds, binary-searching
// the largest accepted input.
//
// Usage:
//   node scripts/probe-opencode-context.mjs                       # all models below
//   node scripts/probe-opencode-context.mjs glm-5.3-flash-free    # single model
//   PROXY_URL="" node scripts/probe-opencode-context.mjs ...      # direct egress
//
// Environment:
//   PROXY_URL        socks5://127.0.0.1:20808?dns=local (default; "" = direct)
//   SESSION_ID       opencode free-tier session id, ses_ + 26 base62 chars
//                    (generated per run; the executor rotates stale ones)
import crypto from "node:crypto";

const PROXY_URL = process.env.PROXY_URL ?? "socks5://127.0.0.1:20808";
const BASE_URL = "https://opencode.ai/inference/v1/chat/completions";
const OPENCODE_UA = "opencode/2.0.29/cli";

// models.dev claims for the free tier vs what capabilities.js advertises —
// printed side by side with the measured result for the mismatch report.
const MODELS = process.argv.slice(2).length
  ? process.argv.slice(2)
  : ["glm-5.3-flash-free", "deepseek-v4.1-flash-free", "mimo-v2.6-flash-free", "minimax-m3.1-flash-free"];
const ADVERTISED = {
  "glm-5.3-flash-free": 1_000_000,
  "deepseek-v4.1-flash-free": 1_000_000,
  "mimo-v2.6-flash-free": 262_144,
  "minimax-m3.1-flash-free": 1_000_000,
};

function newSession() {
  // ses_ + 12 hex + 14 base62 — matches the executor's openSessionId shape.
  const hex = crypto.randomBytes(6).toString("hex");
  const base62 = crypto.randomBytes(21).toString("base64").replace(/[^0-9A-Za-z]/g, "").slice(0, 14).padEnd(14, "x");
  return `ses_${hex}${base62}`;
}

// ≈4 chars per token is the same heuristic stripHistoryForContext uses
// (open-sse/services/capacityAdapter.js CHARS_PER_TOKEN), so the boundary here
// compares apples to apples against the router's own budget math.
const CHARS_PER_TOKEN = 4;
function fillers(tokens) {
  return "1234567890abcdef".repeat(Math.max(1, Math.round((tokens * CHARS_PER_TOKEN) / 16)));
}

function headers(session) {
  return {
    "Content-Type": "application/json",
    Authorization: "Bearer public",
    "User-Agent": OPENCODE_UA,
    "x-opencode-client": "cli",
    "x-opencode-session": session,
    "x-opencode-session-id": session,
    "x-session-affinity": session,
    "x-session-id": session,
    "x-opencode-project": "global",
    Accept: "text/event-stream",
  };
}

async function bodyViaProxy(json) {
  const payload = JSON.stringify(json);
  if (!PROXY_URL) {
    const res = await fetch(BASE_URL, { method: "POST", headers: headers(newSession()), body: payload });
    return res;
  }
  // undici's socks export is Socks5ProxyAgent (same agent proxyDispatcher.js uses).
  const { Socks5ProxyAgent } = await import("undici");
  const agent = new Socks5ProxyAgent(PROXY_URL);
  const res = await fetch(BASE_URL, {
    method: "POST",
    headers: headers(newSession()),
    body: payload,
    dispatcher: agent,
  });
  return res;
}

async function attempt(model, tokens) {
  const body = {
    model,
    max_tokens: 8,
    stream: true,
    messages: [{ role: "user", content: `${fillers(tokens)} END: reply PONG` }],
    tools: [
      {
        type: "function",
        function: {
          name: "read",
          description: "Read a file from the filesystem",
          parameters: { type: "object", properties: { path: { type: "string" } }, required: ["path"] },
        },
      },
    ],
  };
  let res;
  try {
    res = await bodyViaProxy(body);
  } catch (e) {
    return { tokens, status: 0, detail: e?.message || String(e) };
  }
  if (res.status !== 200) {
    const text = await res.text().catch(() => "");
    return { tokens, status: res.status, detail: text.slice(0, 260) };
  }
  // Streamed SSE — drain and confirm a completion chunk actually arrives
  // (a 200 with an in-band upstream error is possible on some gateways).
  const reader = res.body.getReader();
  let first = "";
  try {
    for (let i = 0; i < 6; i++) {
      const { done, value } = await reader.read();
      if (done) break;
      first += new TextDecoder().decode(value);
      if (first.includes("reasoning_content") || first.includes('"content"') || first.includes("error") || first.includes("finish_reason")) break;
    }
  } catch {}
  reader.cancel().catch(() => {});
  if (first.includes("error")) return { tokens, status: 200, detail: `in-band: ${first.slice(0, 200)}` };
  return { tokens, status: 200, detail: "ok" };
}

async function main() {
  console.log(`proxy=${PROXY_URL || "direct"}`);
  for (const model of MODELS) {
    const advertised = ADVERTISED[model] ?? null;
    console.log(`\n=== ${model} ===`);
    console.log(`advertised by capabilities.js: ${advertised ? advertised.toLocaleString() : "?"}`);
    // Binary search between a floor that must pass and a ceiling that must fail.
    let lo = 1_000;      // known-good
    let hi = advertised ? Math.round(advertised * 1.1) : 1_100_000; // known-bad
    // Confirm the ceiling actually fails first; if it passes, the window is
    // larger than advertised and the search extends upward.
    let ceil = await attempt(model, hi);
    console.log(`probe ${hi.toLocaleString()} tok → ${ceil.status} ${ceil.detail.slice(0, 80)}`);
    if (ceil.status === 200) {
      hi *= 2;
      console.log(`ceiling passed — extending to ${hi.toLocaleString()}`);
    }
    while (hi - lo > Math.max(2_000, lo * 0.04)) {
      const mid = Math.round((lo + hi) / 2);
      const r = await attempt(model, mid);
      console.log(`probe ${mid.toLocaleString()} tok → ${r.status} ${r.status !== 200 ? r.detail.slice(0, 100) : "ok"}`);
      if (r.status === 200) lo = mid;
      else hi = mid;
    }
    console.log(`measured boundary ≈ ${lo.toLocaleString()} tokens accepted, ${hi.toLocaleString()} rejected`);
    if (advertised) {
      const gap = ((advertised - lo) / advertised * 100).toFixed(0);
      console.log(`gap vs advertised: −${gap}%`);
    }
  }
}

main().catch((e) => {
  console.error("probe failed:", e?.message || e);
  process.exit(1);
});
