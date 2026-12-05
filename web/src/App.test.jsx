import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { visible } from "./safeText";
import userEvent from "@testing-library/user-event";
import App, { MODE_LINES, TABS } from "./App";
import { labelOffsets } from "./components/PatternDiagram";
import { setJsonView } from "./components/JsonPane.jsx";
import { saveRun } from "./agent-run/runFile.js";

vi.mock("./agent-run/runFile.js", async () => ({ ...await vi.importActual("./agent-run/runFile.js"), saveRun: vi.fn() }));

const TOKEN = (claims) => ({ header: { alg: "RS256" }, claims, signature: "<MOCK-SIGNATURE: not a real signature>" });
const SCEN = [
  { id: "allowed", title: "Allowed: act.sub matches", expected: "allow", lesson: "Both match.", token: TOKEN({ client_id: "a", act: { sub: "a" } }) },
  { id: "act-text", title: 'Denied: act emitted as the text "{}"', expected: "deny", lesson: "The trap.", token: TOKEN({ client_id: "a", act: "{}" }) },
];
const STORY = {
  title: "t", intro: "intro text", banner: "SIMULATED, MOCK mode: a mock token", tokenLabel: "MOCK-ISSUED teaching token", verticals: ["airlines", "retail", "health", "finance"],
  rule: { name: "Registered agent only (mock)", appliesTo: "Agent API", note: "n", requiredClaims: [{ path: "client_id", equals: "a" }, { path: "act.sub", equals: "a" }] },
  scenarios: SCEN, cast: { castAgentId: "a", castBrand: "AirGuard Airlines" },
  facts: [{ id: "m2m-shape", status: "measured", text: "M2M returns the accessToken directly.", source: "skill" }, { id: "x", status: "inferred", text: "The rule is ours.", source: "this lab" }],
  talkTrack: [{ id: "say-first", title: "Say first", say: "Everything is simulated." }, { id: "m2m", title: "M2M", say: "Walk the five scenarios." }, { id: "trap", title: "The text Object trap", say: "Fix the token mapping." }, { id: "three-lo", title: "USER_FEDERATION", say: "Four shapes decide it." }, { id: "three-lo-vs-m2m", title: "When to pick which", say: "M2M for itself, 3LO for a human." }, { id: "obo", title: "On-behalf-of", say: "Ping release claim, UNVERIFIED on our tenant. Swap the token." }, { id: "why-obo", title: "Why it matters: OBO (Ping claims)", say: "Per Ping's deck, slide 48." }, { id: "unverified", title: "What we do not claim", say: "The step order is our model." }],
};
const LO_STORY = {
  title: "USER_FEDERATION title", intro: "3LO intro.", simulated: true,
  steps: [{ id: "authorize", label: "Ask for a user token", detail: "The runtime calls GetResourceOauth2Token." }, { id: "pi-flow", label: "The human signs in", detail: "pi.flow renders the form." }],
  pingoneApp: { clientId: "c", redirectUri: "https://app.example/auth/callback", tokenEndpointAuthMethod: "POST", scopes: ["openid", "orders.read"] },
  credentialProvider: { name: "apd-pingone-provider", type: "PingOneOauth2", oauth2Flow: "USER_FEDERATION", callbackUrl: "https://app.example/auth/callback" },
  preRegistered: [{ sessionId: "session-0123456789012345678901234567890", sessionUri: "https://bedrock-agentcore.example/sessions/session-0123456789012345678901234567890/oauth2/callback", createdAt: 1 }],
  claimRows: [{ claim: "sub", tag: "measured", note: "The human who signed in." }, { claim: "iat / exp", tag: "invented", note: "The lab clock." }],
  facts: [{ id: "two-callbacks", tag: "measured", text: "Two callback URLs must match exactly.", source: "gotcha #3" }, { id: "no-direct-call", tag: "invented", text: "The step order is the lab's own model.", source: "this lab" }],
  scenarios: [
    { id: "allowed", title: "Allowed: the human signs in", expected: "allow", code: null, breakAt: null, lesson: "Every step lines up." },
    { id: "callback-mismatch", title: "Denied: the callback URL does not match", expected: "deny", code: "redirect_uri_mismatch", breakAt: "callback", lesson: "They must match exactly." },
    { id: "no-user-context", title: "Denied: the token names no human", expected: "deny", code: "no_user_context", breakAt: "runtime", lesson: "Register per invocation." },
  ],
};
const loRun = (id) => {
  const allow = id === "allowed";
  const checks = [
    { id: "iam-get-token", tag: "measured", label: "The runtime role can call GetResourceOauth2Token", ok: true },
    { id: "callback-match", tag: "measured", label: "The two callback URLs match exactly", ok: allow || id === "no-user-context" ? true : false },
    { id: "session-preregistered", tag: "measured", label: "The session was pre-registered by sessionUri", ok: allow || id === "no-user-context" ? true : null },
    { id: "token-auth-method", tag: "measured", label: "The token endpoint accepted the auth method (POST)", ok: allow ? true : null },
    { id: "code-fresh", tag: "invented", label: "The authorization code is still fresh", ok: allow ? true : null },
    { id: "per-invocation-user", tag: "measured", label: "The token names the human who invoked", ok: allow ? true : id === "no-user-context" ? false : null },
  ];
  return { decision: allow ? "allow" : "deny", code: allow ? null : id === "callback-mismatch" ? "redirect_uri_mismatch" : "no_user_context", checks, failedCheck: allow ? null : id === "callback-mismatch" ? "callback-match" : "per-invocation-user",
    token: allow ? { header: { alg: "RS256" }, claims: { iss: "https://auth.pingone.example/as", sub: "user-1001", aud: "c", client_id: "c" }, signature: "sig" } : id === "no-user-context" ? { header: { alg: "RS256" }, claims: { sub: "deploy-user" }, signature: "sig" } : null,
    user: allow ? { name: "Alex Rivera", sub: "user-1001" } : null, detail: null, steps: allow ? checks.map((c) => c.id) : checks.slice(0, allow ? 6 : 2).map((c) => c.id),
    scenario: id, expected: allow ? "allow" : "deny", lesson: allow ? "Every step lines up." : id === "callback-mismatch" ? "They must match exactly." : "Register per invocation.", traceId: "a".repeat(32), traceparent: `00-${"a".repeat(32)}-0000000000000001-01` };
};
const DIAGRAM = {
  title: "M2M gate", intro: "diagram intro",
  nodes: [{ id: "agent", label: "Agent (AgentCore Runtime)", kind: "aws", x: 0, y: 0 }, { id: "app", label: "Downstream API", kind: "resource", x: 300, y: 0 }],
  steps: [{ from: "agent", to: "app", label: "Bearer token", say: "The agent presents the token." }, { from: "app", to: "agent", label: "Decision", say: "The API answers." }],
};
const hop = (n) => ({ n, from: "agent", to: "app", label: `hop ${n}`, traceparent: `00-${"a".repeat(32)}-${String(n).repeat(16)}-01`, request: `traceparent: 00-${"a".repeat(32)}-${String(n).repeat(16)}-01`, response: "HTTP/1.1 200 OK" });

const TAGS = { deck: "deck claim", swagger: "console swagger name (schema only)", reading: "lab reading", invented: "lab-invented", measured: "measured (our note)" };
const WHY = { slide: 48, feature: "Intent, Purpose, Behaviour", challenge: "A tool name cannot say why.", technical: "Three separable signals.", business: "Unblocks unattended agents." };
const OBO_STORY = {
  title: "On-behalf-of title", intro: "Intro.", noLive: "Mock only: this app has no Live engine (it refuses APD_MODE=live). Nothing here calls a gateway.", tags: TAGS, why: WHY, simulated: true,
  resourceChoices: ["orders", "reports", "unlisted", "none"], config: { TokenURL: "https://pf.example/as/token.oauth2", Resource: "https://mcp.example/orders/mcp", SubjectTokenType: "" },
  configRows: [{ field: "TokenURL", tag: "swagger" }, { field: "ClientSecret", tag: "swagger", note: "write-only here: the lab holds none" }, { field: "SubjectTokenType", tag: "swagger" }],
  claimRows: [{ claim: "act", tag: "deck", note: "Slide 48." }, { claim: "aud", tag: "reading", note: "Resource." }],
  facts: [{ id: "deck-obo", tag: "deck", text: "NEW: the gateway swaps the token.", source: "deck slide 48" }, { id: "x", tag: "invented", text: "The checks are ours.", source: "this lab" }],
  scenarios: [
    { id: "allowed", title: "Allowed: a token minted for the backend", expected: "allow", evidence: "reading", lesson: "The backend gets a new token." },
    { id: "expired", title: "Denied: the caller token has expired", expected: "deny", evidence: "reading", lesson: "Expired is not exchanged." },
    { id: "replay", title: "Denied: replayed", expected: "deny", evidence: "invented", lesson: "Twice." },
  ],
};
const oboRun = (id, body = {}) => {
  const deny = id !== "allowed" || body.resource === "reports";
  const checks = deny ? [{ id: "inbound_signature", ok: true, detail: "ok" }, { id: "inbound_expiry", ok: false, detail: "exp is not after the lab clock" }, { id: "resource", ok: null, detail: "not reached" }] : [{ id: "inbound_signature", ok: true, detail: "ok" }, { id: "resource", ok: true, detail: "orders" }];
  const ex = deny ? null : { header: { alg: "MOCK-HS256" }, claims: { aud: "https://mcp.example/orders/mcp", sub: "user-1001", act: { sub: "orders-agent" } }, signature: "sig" };
  return { scenario: id, request: { resource: "https://mcp.example/orders/mcp", resourceChoice: body.resource || "orders", scope: body.scope ?? "orders:read" }, inbound: { header: { alg: "MOCK-HS256" }, claims: { sub: "user-1001", aud: "https://gateway.example/mcp" }, signature: "sig" },
    result: { decision: deny ? "deny" : "allow", status: deny ? 401 : 200, oauthError: deny ? "invalid_token" : null, code: deny ? "expired" : null, checks, exchanged: ex },
    steps: id === "replay" ? [{ label: "First presentation", result: { decision: "allow" } }, { label: "Second presentation of the same token", result: { decision: "deny", code: "replayed" } }] : [{ label: "Exchange", result: { decision: deny ? "deny" : "allow", code: deny ? "expired" : null } }],
    backend: deny ? null : { audience: "https://mcp.example/orders/mcp", exchanged: { accepted: true, why: "issued to this backend" }, original: { accepted: false, why: "the audience is not this backend" }, differs: true, logWithOnBehalfOf: "user=user-1001 actor=orders-agent client=x", logWithSharedServiceAccount: "user=(unknown)" },
    hops: [{ n: 1, label: "Agent calls the gateway", traceparent: `00-${"b".repeat(32)}-${"1".repeat(16)}-01`, request: "POST https://gateway.example/mcp", response: "HTTP/1.1 200 OK" }], traceId: "b".repeat(32) };
};

let calls;
let override = {};
const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });
function mockFetch() {
  calls = [];
  globalThis.fetch = vi.fn(async (url, opts = {}) => {
    calls.push({ url, opts });
    if (url.startsWith("/api/scenarios")) return override.scenarios ? override.scenarios() : json(STORY);
    if (url === "/api/shelf") return override.shelf ? override.shelf() : json({});
    if (url === "/api/info") return override.info ? override.info() : json({ source: "mock", realAvailable: false, realReason: "Real mode is not available in this build: it needs a live AgentCore Runtime, a PingOne worker app and a person access token, all owner-configured. This lab ships the Mock engine; the shape it models is what a Real run would follow.", liveRefusal: "Mock only: this app has no Live engine (it refuses APD_MODE=live). Nothing here calls a gateway.", simulated: true });
    if (url === "/api/mode") { const b = JSON.parse(opts.body); if (b.source === "real") return json({ error: "conflict", message: "Real mode is not available in this build: it needs a live AgentCore Runtime, a PingOne worker app and a person access token, all owner-configured. This lab ships the Mock engine; the shape it models is what a Real run would follow." }, 409); return json({ source: b.source, realAvailable: false, realReason: "Real mode is not available in this build: it needs a live AgentCore Runtime, a PingOne worker app and a person access token, all owner-configured. This lab ships the Mock engine; the shape it models is what a Real run would follow.", simulated: true }); }
    if (url.startsWith("/api/three-lo") && !url.endsWith("/evaluate")) return override.lo ? override.lo(url, opts) : json(LO_STORY);
    if (url === "/api/three-lo/evaluate") { if (override.loEval) return override.loEval(url, opts); const b = JSON.parse(opts.body); if (b.scenario === "bad") return json({ error: "unknown_scenario", detail: "no such scenario" }, 400); return json(loRun(b.scenario)); }
    if (url.startsWith("/api/diagram")) return json(DIAGRAM);
    if (url.startsWith("/api/obo")) { if (override.obo) return override.obo(url, opts); return url === "/api/obo/evaluate" ? json(oboRun(JSON.parse(opts.body).scenario, JSON.parse(opts.body))) : json(OBO_STORY); }
    if (url === "/api/reset") return json({ reset: "ok" });
    if (url.startsWith("/api/evaluate")) {
      if (override.evalError) return json({ error: "too_deep", detail: "nesting deeper than 6" }, 400);
      if (override.evalNetwork) return Promise.reject(new TypeError("fetch failed"));
      if (override.evaluate) return override.evaluate(url, opts);
      const body = JSON.parse(opts.body);
      if (body.scenario) {
        const s = SCEN.find((x) => x.id === body.scenario);
        const trap = s.id === "act-text";
        return json({ decision: s.expected, expected: s.expected, scenario: s.id, traceId: "a".repeat(32), hops: [hop(1), hop(2), hop(3)],
          evidenceHops: [1, 2, 3].map((n) => ({ n, kind: n === 1 ? "gateway-check" : n === 2 ? "policy-check" : "verdict", title: hop(n).label,
            from: n === 1 ? "agent" : n === 2 ? "gateway" : "authorize", to: n === 1 ? "gateway" : n === 2 ? "authorize" : "gateway",
            mock: true, verdict: s.expected === "allow" ? "ok" : "deny", label: hop(n).label, request: hop(n).request, response: hop(n).response,
            spec: { none: true, why: "The lab's own rule engine.", failure: "Do not mistake a model for a live policy." }, fact: "decision recorded",
            decision: n === 3 ? { outcome: s.expected === "allow" ? "PERMIT" : "DENY", by: "Registered agent only (mock)", reasons: trap && n === 3 ? ["parent_not_object"] : [] } : undefined })),
          checks: [{ path: "client_id", ok: true, reason: "match", detail: "ok" }, { path: "act.sub", ok: !trap, reason: trap ? "parent_not_object" : "match", detail: trap ? "act is the string \"{}\", not an object" : "ok" }],
          flat: trap ? [{ path: "act", value: "{}" }, { path: "client_id", value: "a" }] : [{ path: "act.sub", value: "a" }, { path: "client_id", value: "a" }] });
      }
      return json({ error: "too_deep", detail: "nesting deeper than 6" }, 400);
    }
    return json({}, 404);
  });
}
beforeEach(() => { override = {}; saveRun.mockClear(); mockFetch(); window.location.hash = ""; setJsonView("form"); sessionStorage.clear(); });
afterEach(() => sessionStorage.clear());

// The lab sections are the shell-bar's pill nav links (STANDALONE-UI-PATTERNS section 1); the current one has aria-current="page".
const nav = () => within(document.querySelector(".shell-bar__nav"));
// The mode modal owns the keyboard while it is open (presenter hotkeys do not reach the page): dismiss it before a test presses keys.
const dismiss = async () => { fireEvent.click(await screen.findByTestId("mode-modal-ok")); await waitFor(() => expect(screen.queryByTestId("mode-modal")).toBeNull()); };
const ready = async () => {
  render(<App />);
  await screen.findByTestId("agent-run");
  const root = within(document.querySelector(".shell-bar__nav"));
  if (root.queryByRole("link", { name: "M2M gate" })) {
    fireEvent.click(root.getByRole("link", { name: "M2M gate" }));
    await screen.findByText("Allowed: act.sub matches");
    await screen.findByTestId("verdict");
  }
};

describe("canonical Agent run chat", () => {
  it("opens first with a greeting, Send, prompts, four evidence views and no Run button; every legacy hash still opens", async () => {
    render(<App />);
    await screen.findByTestId("agent-run");
    expect(nav().getByRole("link", { name: "Agent run" })).toHaveAttribute("aria-current", "page");
    expect(nav().getAllByRole("link")[0]).toHaveTextContent("Agent run");
    expect(screen.getByTestId("starters")).toHaveTextContent("AirGuard Airlines");
    expect(screen.getByTestId("composer-input")).toBeVisible();
    expect(screen.getByTestId("composer-send")).toHaveTextContent("Send");
    expect(screen.queryByTestId("composer-run")).toBeNull();
    for (const view of ["sequence", "reel", "topology", "tokens"]) expect(screen.getByTestId(`evtab-${view}`)).toBeVisible();
    expect(screen.queryByTestId("evtab-flow")).toBeNull();
    expect(screen.getByTestId("evidence-starter")).toBeVisible();
    expect(["agent", "gateway", "authorize"].map((id) => screen.getByTestId(`starter-actor-${id}`))).toHaveLength(3);
    for (const id of ["browser", "idp", "mcp"]) expect(screen.queryByTestId(`starter-actor-${id}`)).toBeNull();
    await userEvent.click(screen.getByTestId("evtab-topology"));
    expect(screen.getByTestId("topology-starter")).toHaveTextContent("Agent, Gateway and Authorize");
    await userEvent.click(screen.getByTestId("evtab-tokens"));
    expect(screen.getByTestId("tokens-starter")).toHaveTextContent("no token-issuing hop");
    await userEvent.click(screen.getByTestId("evtab-sequence"));
    for (const id of TABS.filter((t) => t.id !== "agent")) {
      window.location.hash = `#${id.id}`;
      fireEvent(window, new HashChangeEvent("hashchange"));
      await waitFor(() => expect(nav().getByRole("link", { name: id.label })).toHaveAttribute("aria-current", "page"));
    }
    window.location.hash = "";
    fireEvent(window, new HashChangeEvent("hashchange"));
  });

  it("runs a typed prompt in the visitor's words, derives its reply and evidence from the engine, and stops after three hops", async () => {
    render(<App />);
    await screen.findByTestId("agent-run");
    await userEvent.type(screen.getByTestId("composer-input"), "Run allowed");
    await userEvent.click(screen.getByTestId("composer-send"));
    await screen.findByText("Run allowed");
    await waitFor(() => expect(screen.getByTestId("turn-answer-text")).toHaveTextContent("Both match."));
    expect(screen.getByTestId("agent-status")).toHaveTextContent("Done");
    expect(screen.getByTestId("verdict-banner")).toHaveTextContent("ALLOWED");
    expect(screen.getByTestId("turn-governance")).toHaveTextContent("Simulated check");
    expect(calls.filter((c) => c.url.startsWith("/api/evaluate"))).toHaveLength(1);
    expect(calls.find((c) => c.url.startsWith("/api/evaluate")).url).toBe("/api/evaluate?vertical=airlines");
    expect(JSON.parse(calls.find((c) => c.url.startsWith("/api/evaluate")).opts.body)).toEqual({ scenario: "allowed" });
    expect(screen.getByTestId("evidence-count")).toHaveTextContent("3 of 3 hops");
    fireEvent.click(screen.getByTestId("evtab-reel"));
    expect(screen.getByLabelText("Movie reel", { selector: "div" })).toBeVisible();
    expect(document.querySelector(".reel-vertical")).toBeNull();
    fireEvent.click(screen.getByTestId("evtab-topology"));
    expect(document.querySelector(".reel-vertical")).not.toBeNull();
    fireEvent.click(screen.getByTestId("evtab-tokens"));
    expect(screen.getByTestId("tokens-empty")).toHaveTextContent("No token has been issued yet");
  });

  it("uses one handler for a Try one chip and All prompts, keeps hashes, and refuses unknown text without an engine request", async () => {
    render(<App />);
    await screen.findByTestId("agent-run");
    await userEvent.click(screen.getByTestId("wtt-select"));
    await userEvent.selectOptions(screen.getByTestId("wtt-select"), "allowed");
    await screen.findByTestId("verdict-banner");
    expect(calls.filter((c) => c.url.startsWith("/api/evaluate"))).toHaveLength(1);
    const chip = screen.getAllByRole("button").find((el) => el.textContent === "Run denied: act emitted as the text \"{}\"");
    await userEvent.click(chip);
    await waitFor(() => expect(calls.filter((c) => c.url.startsWith("/api/evaluate"))).toHaveLength(2));
    await waitFor(() => expect(screen.getByTestId("verdict-banner")).toHaveTextContent("REFUSED"));
    expect(screen.getByTestId("agent-status")).toHaveTextContent("Refused");
    expect(calls.filter((c) => c.url.startsWith("/api/evaluate"))).toHaveLength(2);
    expect(window.location.hash).toBe("");
    await userEvent.type(screen.getByTestId("composer-input"), "please change a real tenant");
    await userEvent.click(screen.getByTestId("composer-send"));
    await screen.findByText(/I can only run the listed M2M scenarios/);
    expect(calls.filter((c) => c.url.startsWith("/api/evaluate"))).toHaveLength(2);
    expect(screen.getByTestId("agent-status")).toHaveTextContent("Ready");
    await userEvent.click(screen.getByTestId("save-run"));
    expect(saveRun).toHaveBeenCalledTimes(1);
    const saved = saveRun.mock.calls[0][0];
    expect(saved.turns).toHaveLength(1);
    expect(saved.turns[0].you).toBe(chip.textContent);
    expect(saved.turns[0].text).not.toMatch(/I can only run/);
    expect(saved.hops).toHaveLength(3);
  });

  it("a rejected fetch clears the previous evidence immediately and unlocks the composer", async () => {
    render(<App />);
    await screen.findByTestId("agent-run");
    await userEvent.type(screen.getByTestId("composer-input"), "Run allowed");
    await userEvent.click(screen.getByTestId("composer-send"));
    await screen.findByTestId("verdict-banner");
    expect(screen.getByTestId("evidence-count")).toHaveTextContent("3 of 3 hops");
    override.evalNetwork = true;
    await userEvent.clear(screen.getByTestId("composer-input"));
    await userEvent.type(screen.getByTestId("composer-input"), "Run act-text");
    await userEvent.click(screen.getByTestId("composer-send"));
    expect(screen.getByTestId("evidence-count")).toHaveTextContent("nothing run yet");
    expect(screen.queryByTestId("verdict-banner")).toBeNull();
    await screen.findByText(/could not be reached.*fetch failed/);
    expect(document.querySelectorAll(".dk-call")).toHaveLength(0);
    await userEvent.click(nav().getByRole("link", { name: "Diagram" }));
    fireEvent.click((await screen.findByText("Agent (AgentCore Runtime)")).closest(".react-flow__node"));
    expect(document.querySelectorAll(".dk-call")).toHaveLength(0);
    expect(screen.queryByText("DENY", { selector: ".tag" })).toBeNull();
    await userEvent.click(nav().getByRole("link", { name: "Agent run" }));
    expect(screen.getByTestId("agent-status")).toHaveTextContent("Ready");
    expect(screen.queryByTestId("verdict-banner")).toBeNull();
    expect(screen.getByTestId("composer-send")).toHaveAccessibleDescription("Type a message to send.");
    override.evalNetwork = false;
    await userEvent.clear(screen.getByTestId("composer-input"));
    await userEvent.type(screen.getByTestId("composer-input"), "Run allowed");
    expect(screen.getByTestId("composer-send")).not.toHaveAttribute("aria-disabled", "true");
    await userEvent.click(screen.getByTestId("composer-send"));
    await waitFor(() => expect(screen.getAllByTestId("turn-answer-text").at(-1)).toHaveTextContent("ALLOW. Both match."));
  });

  it("drops a held engine response that arrives after Reset", async () => {
    let release;
    override.evaluate = async () => new Promise((resolve) => { release = resolve; });
    render(<App />);
    await screen.findByTestId("agent-run");
    await userEvent.type(screen.getByTestId("composer-input"), "Run allowed");
    await userEvent.click(screen.getByTestId("composer-send"));
    await userEvent.click(screen.getByTestId("reset"));
    expect(screen.getByTestId("evidence-count")).toHaveTextContent("nothing run yet");
    release(json({ decision: "allow", expected: "allow", scenario: "allowed", hops: [hop(1), hop(2), hop(3)], evidenceHops: [1, 2, 3].map((n) => ({ n, kind: "verdict", title: `hop ${n}`, label: `hop ${n}`, from: "agent", to: "gateway", verdict: "ok", mock: true, spec: { none: true, why: "mock", failure: "mock" } })) }));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.getByTestId("evidence-count")).toHaveTextContent("nothing run yet");
    expect(screen.queryByText(/Both match\./)).toBeNull();
    expect(screen.queryByTestId("turn-answer-text")).toBeNull();
    expect(screen.getByTestId("agent-status")).toHaveTextContent("Ready");
  });

  it("opening Agent run preserves the M2M gate's shared Diagram run until a real Reset", async () => {
    await ready(); // the gate has completed its initial scenario
    await userEvent.click(nav().getByRole("link", { name: "Agent run" }));
    await screen.findByTestId("agent-run");
    await userEvent.click(nav().getByRole("link", { name: "Diagram" }));
    fireEvent.click((await screen.findByText("Agent (AgentCore Runtime)")).closest(".react-flow__node"));
    expect(document.querySelector(".react-flow").textContent).toContain("hop 1");
    expect(document.querySelectorAll(".dk-call").length).toBeGreaterThan(0);
  });

  it("Reset clears the shared Diagram run and the act-text chat and verdict share one reply; unknown turn ids stay unique", async () => {
    vi.spyOn(Date, "now").mockReturnValue(1700000000000);
    render(<App />);
    await screen.findByTestId("agent-run");
    await userEvent.click(screen.getByRole("button", { name: 'Run denied: act emitted as the text "{}"', exact: true }));
    await screen.findByTestId("verdict-banner");
    const reply = "This run used the recorded mock rule answer: the parent act claim is text, so act.sub cannot match. No live token or gateway was called.";
    expect(screen.getByTestId("turn-answer-text")).toHaveTextContent(reply);
    expect(screen.getByTestId("verdict-announce")).toHaveTextContent(reply);
    await userEvent.click(nav().getByRole("link", { name: "Diagram" }));
    fireEvent.click((await screen.findByText("Agent (AgentCore Runtime)")).closest(".react-flow__node"));
    expect(document.querySelector(".dk-call-verdict--deny")).toHaveTextContent("deny");
    await userEvent.click(screen.getByTestId("reset")); // Reset owns the shared run even though Agent run is unmounted
    await userEvent.click(nav().getByRole("link", { name: "Diagram" }));
    fireEvent.click((await screen.findByText("Agent (AgentCore Runtime)")).closest(".react-flow__node"));
    expect(document.querySelectorAll(".dk-call")).toHaveLength(0);
    await userEvent.click(nav().getByRole("link", { name: "Agent run" }));
    for (const text of ["first unknown", "second unknown"]) {
      await userEvent.type(screen.getByTestId("composer-input"), text);
      await userEvent.click(screen.getByTestId("composer-send"));
    }
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    await userEvent.type(screen.getByTestId("composer-input"), "third unknown");
    await userEvent.click(screen.getByTestId("composer-send"));
    expect(consoleError.mock.calls.flat().join(" ")).not.toMatch(/same key|unique.*key|duplicate.*key/i);
    consoleError.mockRestore();
  });

  it("an API refusal and a network failure clear the shared Diagram run and leave the next prompt usable", async () => {
    render(<App />);
    await screen.findByTestId("agent-run");
    await userEvent.type(screen.getByTestId("composer-input"), "Run allowed");
    await userEvent.click(screen.getByTestId("composer-send"));
    await screen.findByTestId("verdict-banner");
    override.evalError = true;
    await userEvent.clear(screen.getByTestId("composer-input"));
    await userEvent.type(screen.getByTestId("composer-input"), "Run act-text");
    await userEvent.click(screen.getByTestId("composer-send"));
    await screen.findByText(/The mock engine returned HTTP 400/);
    expect(screen.queryByText("DENY", { selector: ".tag" })).toBeNull();
    expect(screen.queryByTestId("verdict-banner")).toBeNull();
    expect(screen.getByTestId("evidence-count")).toHaveTextContent("nothing run yet");
    await userEvent.click(nav().getByRole("link", { name: "Diagram" }));
    fireEvent.click((await screen.findByText("Agent (AgentCore Runtime)")).closest(".react-flow__node"));
    expect(document.querySelectorAll(".dk-call")).toHaveLength(0);
    await userEvent.click(nav().getByRole("link", { name: "Agent run" }));
    override.evalError = false;
    await userEvent.clear(screen.getByTestId("composer-input"));
    await userEvent.type(screen.getByTestId("composer-input"), "Run allowed");
    await userEvent.click(screen.getByTestId("composer-send"));
    await waitFor(() => expect(screen.getAllByTestId("turn-answer-text").some((el) => el.textContent.includes("Both match."))).toBe(true));
  });
});

describe("shell", () => {
  it("the airlines vertical (AirGuard Airlines) is the default: selected in the picker and asked for first", async () => {
    await ready();
    expect(screen.getByTestId("vertical-select")).toHaveValue("airlines");
    expect(calls.find((c) => c.url.startsWith("/api/scenarios")).url).toBe("/api/scenarios?vertical=airlines");
  });
  it("opens on the MOCK modal (simulated, nothing calls a real tenant), shows the mode, and sends X-Workspace on API calls", async () => {
    await ready();
    expect(screen.getByTestId("mode-modal")).toHaveAttribute("data-mode", "mock");
    expect(screen.getByTestId("mode-modal")).toHaveTextContent(/^MOCK.*simulated.*Nothing here calls a real gateway, identity provider, AWS account or tenant\./);
    expect(screen.getByTestId("mode-mock")).toHaveAttribute("aria-pressed", "true");
    const ev = calls.find((c) => c.url.startsWith("/api/evaluate"));
    expect(ev.opts.headers["x-workspace"]).toMatch(/^[a-z0-9-]{1,40}$/);
  });
  it("Reset calls /api/reset", async () => {
    await ready();
    await userEvent.click(screen.getByTestId("reset"));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/reset" && c.opts.method === "POST")).toBe(true));
  });
});

describe("Mock | Real toggle (every page, rule 19)", () => {
  it("is in the header on every tab; Mock is pressed; Real is disabled with the server's how-to tooltip and the page stays in mock", async () => {
    await ready();
    for (const name of ["M2M gate", "USER_FEDERATION (3LO)", "On-behalf-of", "Diagram", "Talk track"]) {
      await userEvent.click(nav().getByRole("link", { name }));
      expect(screen.getByTestId("mode-seg")).toBeVisible();
      expect(screen.getByTestId("mode-mock")).toHaveAttribute("aria-pressed", "true");
      expect(screen.getByTestId("mode-real")).toHaveAttribute("aria-disabled", "true");
    }
    await userEvent.click(screen.getByTestId("mode-real")); // the unavailable Real button does nothing
    expect(screen.getByTestId("mode-mock")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("mode-modal")).toHaveAttribute("data-mode", "mock");
  });
  it("pressing Mock when already on Mock makes no /api/mode request", async () => {
    await ready();
    const before = calls.filter((c) => c.url === "/api/mode").length;
    await userEvent.click(screen.getByTestId("mode-mock"));
    expect(calls.filter((c) => c.url === "/api/mode").length).toBe(before);
  });
  it("switching to Mock after a Real press POSTs /api/mode with exactly {source} and reloads the data", async () => {
    override.info = async () => ({ ok: true, status: 200, json: async () => ({ source: "real", realAvailable: true, realReason: null, simulated: true }) });
    await ready();
    await userEvent.click(screen.getByTestId("mode-mock"));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/mode" && JSON.parse(c.opts.body).source === "mock")).toBe(true));
    await waitFor(() => expect(calls.some((c) => c.url.startsWith("/api/evaluate") && calls.indexOf(c) > calls.findIndex((x) => x.url === "/api/mode"))).toBe(true));
  });
});

describe("industry pack propagation", () => {
  it("changing Industry clears the Diagram run, and a delayed new story cannot wipe a new Agent turn", async () => {
    await ready(); // the first airline run completed before this pending retail story
    let answerStory;
    override.scenarios = () => new Promise((resolve) => { answerStory = () => resolve(json({ ...STORY, cast: { ...STORY.cast, castBrand: "Northwind Retail" } })); });
    await userEvent.click(nav().getByRole("link", { name: "Diagram" }));
    fireEvent.click((await screen.findByText("Agent (AgentCore Runtime)")).closest(".react-flow__node"));
    expect(document.querySelector(".react-flow").textContent).toContain("hop 1");
    await userEvent.selectOptions(screen.getByTestId("vertical-select"), "retail");
    expect(document.querySelector(".react-flow").textContent).not.toContain("hop 1"); // no airline run on the retail diagram
    await userEvent.click(nav().getByRole("link", { name: "Agent run" }));
    await userEvent.click(screen.getByRole("button", { name: "Run allowed: act.sub matches", exact: true }));
    await screen.findByTestId("verdict-banner");
    answerStory(); // late retail story: the fresh retail turn must remain settled and visible
    await waitFor(() => expect(screen.queryByText(/Ask AirGuard Airlines/)).toBeNull());
    expect(screen.getByText(/acting for Northwind Retail/)).toBeInTheDocument();
    expect(screen.getByTestId("turn-answer-text")).toHaveTextContent("Both match.");
    await userEvent.click(nav().getByRole("link", { name: "Diagram" }));
    fireEvent.click((await screen.findByText("Agent (AgentCore Runtime)")).closest(".react-flow__node"));
    expect(document.querySelector(".react-flow").textContent).toContain("hop 1"); // the retail run stays after its story arrives
  });

  it("Agent run and M2M gate evaluate the selected retail pack, including custom tokens", async () => {
    render(<App />);
    await screen.findByTestId("agent-run");
    await userEvent.selectOptions(screen.getByTestId("vertical-select"), "retail");
    await waitFor(() => expect(calls.some((c) => c.url === "/api/scenarios?vertical=retail")).toBe(true));
    await userEvent.click(screen.getByRole("button", { name: "Run allowed: act.sub matches", exact: true }));
    await screen.findByTestId("verdict-banner");
    expect(calls.some((c) => c.url === "/api/evaluate?vertical=retail")).toBe(true);
    await userEvent.click(nav().getByRole("link", { name: "M2M gate" }));
    await screen.findByTestId("verdict");
    expect(calls.filter((c) => c.url === "/api/evaluate?vertical=retail").length).toBeGreaterThanOrEqual(2);
    await userEvent.click(screen.getByRole("button", { name: "Evaluate custom" }));
    expect(calls.filter((c) => c.url === "/api/evaluate?vertical=retail").length).toBe(3);
  });
});

describe("M2M gate tab", () => {
  it("allows the matching scenario and shows token JSON, rule, flattened paths and hops", async () => {
    await ready();
    expect(screen.getByTestId("verdict")).toHaveTextContent("ALLOW");
    // Rule 24: a JSON pane opens as the Form (a label and a value per field, the lab's key claims stood out) and the JSON button shows the exact text.
    expect(screen.getByTestId("token-claims")).toHaveTextContent("client_id");
    expect(screen.getByTestId("token-claims").querySelector('[data-hot="true"]')).not.toBeNull();
    await userEvent.click(screen.getByTestId("token-claims-raw"));
    expect(screen.getByTestId("token-claims")).toHaveTextContent('"sub": "a"');
    expect(screen.getByTestId("rule-json")).toHaveTextContent("act.sub");
    expect(within(screen.getByTestId("flat-table")).getByText("act.sub")).toBeInTheDocument();
    expect(screen.getByTestId("hops")).toHaveTextContent(/traceparent: 00-a{32}-1{16}-01/);
    expect(screen.getByTestId("facts")).toHaveTextContent("measured");
  });
  it('denies the act="{}" trap with parent_not_object', async () => {
    await ready();
    await userEvent.click(screen.getByRole("button", { name: /text "\{\}"/ }));
    await waitFor(() => expect(screen.getByTestId("verdict")).toHaveTextContent("DENY"));
    expect(screen.getByTestId("verdict").querySelector('[data-reason="parent_not_object"]')).not.toBeNull();
    expect(screen.getByTestId("lesson")).toHaveTextContent("The trap.");
  });
  it("custom editor: invalid JSON and a server 400 both show inline errors", async () => {
    await ready();
    const box = screen.getByLabelText(/Token claims/);
    await userEvent.clear(box);
    await userEvent.type(box, "not json");
    await userEvent.click(screen.getByRole("button", { name: "Evaluate custom" }));
    expect(await screen.findByTestId("custom-error")).toHaveTextContent("not valid JSON");
    await userEvent.clear(box);
    await userEvent.click(box);
    await userEvent.paste('{"a": 1}');
    await userEvent.click(screen.getByRole("button", { name: "Evaluate custom" }));
    await waitFor(() => expect(screen.getByTestId("custom-error")).toHaveTextContent("too_deep: nesting deeper than 6"));
  });
});

describe("USER_FEDERATION (3LO) tab", () => {
  const openLo = async () => { await ready(); await userEvent.click(nav().getByRole("link", { name: "USER_FEDERATION (3LO)" })); await screen.findByTestId("three-lo-tab"); };
  it("shows the steps, the two configured shapes and the claim rows, tagged", async () => {
    await openLo();
    expect(screen.getByTestId("tl-steps")).toHaveTextContent("GetResourceOauth2Token");
    expect(screen.getByTestId("tl-app")).toHaveTextContent("POST");
    expect(screen.getByTestId("tl-provider")).toHaveTextContent("USER_FEDERATION");
    expect(screen.getByTestId("tl-provider")).toHaveTextContent("sessionUri");
    const claims = within(screen.getByTestId("tl-claims"));
    expect(claims.getByText("measured (our note)")).toBeInTheDocument();
    expect(claims.getByText("lab-invented")).toBeInTheDocument();
  });
  it("runs the allowed scenario and shows the token with the human's sub", async () => {
    await openLo();
    await waitFor(() => expect(screen.getByTestId("tl-verdict")).toHaveTextContent("ALLOW"));
    expect(screen.getByTestId("tl-token")).toHaveTextContent("user-1001"); // the Form view
    await userEvent.click(within(screen.getByTestId("tl-token")).getByRole("button", { name: "JSON" }));
    expect(screen.getByTestId("tl-token")).toHaveTextContent('"sub": "user-1001"');
    expect(screen.getByTestId("tl-user")).toHaveTextContent("Alex Rivera");
    expect(screen.getByTestId("tl-lesson")).toHaveTextContent("Every step lines up.");
    expect(calls.filter((c) => c.url === "/api/three-lo/evaluate").every((c) => c.opts.headers["x-workspace"])).toBe(true);
  });
  it("a denied scenario names the failing check, the not-reached ones and the code, and mints no token", async () => {
    await openLo();
    await userEvent.click(screen.getByRole("button", { name: /callback URL does not match/ }));
    await waitFor(() => expect(screen.getByTestId("tl-verdict")).toHaveTextContent("DENY"));
    expect(screen.getByTestId("tl-verdict")).toHaveTextContent("redirect_uri_mismatch");
    expect(screen.getByTestId("tl-checks")).toHaveTextContent(/callback-match: failed/);
    expect(screen.getByTestId("tl-checks")).toHaveTextContent(/session-preregistered: not reached/);
    expect(screen.queryByTestId("tl-token")).toBeNull();
    expect(screen.getByTestId("tl-lesson")).toHaveTextContent("They must match exactly.");
  });
  it("the no-user-context scenario shows the deploy-user token that names no human", async () => {
    await openLo();
    await userEvent.click(screen.getByRole("button", { name: /token names no human/ }));
    await waitFor(() => expect(screen.getByTestId("tl-verdict")).toHaveTextContent("DENY"));
    expect(screen.getByTestId("tl-token")).toHaveTextContent("deploy-user");
    expect(screen.queryByTestId("tl-user")).toBeNull();
  });
  it("a server refusal is shown as text, not as markup", async () => {
    override.loEval = async () => ({ ok: false, status: 400, json: async () => ({ error: "unknown_scenario", detail: "no such scenario" }) });
    await ready();
    await userEvent.click(nav().getByRole("link", { name: "USER_FEDERATION (3LO)" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("unknown_scenario: no such scenario");
  });
  it("ignores a slow answer that arrives after a newer one (stale-response guard)", async () => {
    let release; const slow = new Promise((r) => { release = r; });
    let n = 0;
    override.loEval = (url, opts) => {
      const b = JSON.parse(opts.body); n += 1;
      // The FIRST (allow) answer is slow; the second click's (deny) answer comes back fast.
      if (n === 1) return slow.then(() => ({ ok: true, status: 200, json: async () => loRun("allowed") }));
      return { ok: true, status: 200, json: async () => loRun(b.scenario) };
    };
    override.lo = () => ({ ok: true, status: 200, json: async () => LO_STORY }); // openLo's own load must not consume a click counter
    await ready();
    await userEvent.click(nav().getByRole("link", { name: "USER_FEDERATION (3LO)" }));
    await screen.findByTestId("three-lo-tab");
    // The first evaluate (the tab's auto-run of "allowed") is the slow one.
    await userEvent.click(screen.getByRole("button", { name: /callback URL does not match/ }));
    await waitFor(() => expect(screen.getByTestId("tl-verdict")).toHaveTextContent("DENY"));
    release(); // the first click's slow answer arrives now
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.getByTestId("tl-verdict")).toHaveTextContent("DENY"); // the slow (allow) answer did not overwrite it
  });
  it("Reset runs the scenario again from the server", async () => {
    await openLo();
    await userEvent.click(screen.getByRole("button", { name: /callback URL does not match/ }));
    await waitFor(() => expect(screen.getByTestId("tl-verdict")).toHaveTextContent("DENY"));
    const before = calls.filter((c) => c.url === "/api/three-lo/evaluate").length;
    await userEvent.click(screen.getByTestId("reset"));
    await waitFor(() => expect(calls.filter((c) => c.url === "/api/three-lo/evaluate").length).toBeGreaterThan(before));
    expect(screen.getByTestId("tl-verdict")).toHaveTextContent("DENY"); // the same scenario re-ran
  });
});

describe("diagram tab", () => {
  it("draws the boxes from /api/diagram and Simulate highlights a step; Reset clears it", async () => {
    await ready();
    await userEvent.click(nav().getByRole("link", { name: "Diagram" }));
    expect(await screen.findByText("Agent (AgentCore Runtime)")).toBeInTheDocument();
    expect(calls.some((c) => c.url.startsWith("/api/diagram?vertical=airlines"))).toBe(true);
    expect(screen.getByLabelText(/Step time/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /simulate/i }));
    expect(await screen.findByTestId("pattern-now")).toHaveTextContent("Step 1: Bearer token");
    await userEvent.click(screen.getByTestId("reset"));
    await waitFor(() => expect(screen.queryByTestId("pattern-now")).toBeNull());
  });
  it("offers the three diagrams by name", async () => {
    await ready();
    await userEvent.click(nav().getByRole("link", { name: "Diagram" }));
    for (const name of ["USER_FEDERATION (3LO)", "On-behalf-of", "M2M gate"]) {
      await userEvent.click(await screen.findByRole("button", { name }));
      await waitFor(() => expect(calls.some((c) => c.url.startsWith("/api/diagram"))).toBe(true));
    }
    expect(calls.some((c) => /name=three-lo/.test(c.url))).toBe(true);
    expect(calls.some((c) => /name=obo/.test(c.url))).toBe(true);
    expect(calls.some((c) => /name=m2m-gate/.test(c.url))).toBe(true);
  });
});

describe("talk track and presenter mode", () => {
  it("while the mode modal is open P does nothing (the modal owns the keyboard); Esc closes the modal, not the page", async () => {
    await ready();
    await userEvent.keyboard("p");
    expect(document.querySelector(".app--presenter")).toBeNull();
    expect(screen.getByTestId("mode-modal")).toBeVisible();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByTestId("mode-modal")).toBeNull();
    await userEvent.keyboard("p");
    expect(document.querySelector(".app--presenter")).not.toBeNull();
  });
  it("lists the talk track; presenter mode shows the say-text and the dismissed mode modal stays away; Esc leaves", async () => {
    await ready();
    await dismiss();
    await userEvent.click(nav().getByRole("link", { name: "Talk track" }));
    expect(screen.getByTestId("talk-track")).toHaveTextContent("Everything is simulated.");
    await userEvent.click(nav().getByRole("link", { name: "M2M gate" }));
    await userEvent.keyboard("p");
    expect(await screen.findByTestId("presenter-say")).toHaveTextContent("Walk the five scenarios.");
    expect(screen.queryByTestId("mode-modal")).toBeNull();
    expect(document.querySelector(".app--presenter")).not.toBeNull();
    await userEvent.keyboard("{Escape}");
    expect(document.querySelector(".app--presenter")).toBeNull();
  });
  it("P ignores modifier keys (Cmd/Ctrl/Alt+P is the browser's) and keystrokes in a text box; Esc leaves presenter mode", async () => {
    await ready();
    await dismiss();
    await userEvent.keyboard("{Control>}p{/Control}{Meta>}p{/Meta}{Alt>}p{/Alt}");
    expect(document.querySelector(".app--presenter")).toBeNull();
    await userEvent.click(screen.getByLabelText(/Token claims/));
    await userEvent.keyboard("p");
    expect(document.querySelector(".app--presenter")).toBeNull();
    await userEvent.click(document.body);
    await userEvent.keyboard("P");
    expect(document.querySelector(".app--presenter")).not.toBeNull();
    await userEvent.keyboard("{Escape}");
    expect(document.querySelector(".app--presenter")).toBeNull();
  });
  it("presenter mode on Agent run retains the simulation, trap and unverified lines", async () => {
    render(<App />);
    await screen.findByTestId("agent-run");
    await dismiss();
    await userEvent.keyboard("p");
    const say = await screen.findByTestId("presenter-say");
    expect(say).toHaveTextContent("Everything is simulated.");
    expect(say).toHaveTextContent("Walk the five scenarios.");
    expect(say).toHaveTextContent("Fix the token mapping.");
    expect(say).toHaveTextContent("The step order is our model.");
  });
  it("presenter mode on the 3LO tab shows the 3LO entries", async () => {
    await ready();
    await dismiss();
    await userEvent.click(nav().getByRole("link", { name: "USER_FEDERATION (3LO)" }));
    await screen.findByTestId("three-lo-tab");
    await userEvent.keyboard("p");
    expect(await screen.findByTestId("presenter-say")).toHaveTextContent("Four shapes decide it.");
  });
});

describe("diagram edge labels", () => {
  it("nudges the two labels of a back-and-forth pair in opposite directions and leaves the rest alone", () => {
    const steps = [{ from: "a", to: "b" }, { from: "b", to: "a" }, { from: "a", to: "c" }];
    expect(labelOffsets(steps)).toEqual([-16, 16, 0]);
    expect(labelOffsets([])).toEqual([]);
  });
});

describe("the mode modal: shown on every tab and in presenter mode, in every state the old banner had, and no simulation banner left", () => {
  it("is visible on every tab, and no simulation banner element is on the page; once dismissed it stays away through presenter mode", async () => {
    await ready();
    for (const name of ["M2M gate", "USER_FEDERATION (3LO)", "On-behalf-of", "Diagram", "Talk track"]) {
      await userEvent.click(nav().getByRole("link", { name }));
      expect(screen.getByTestId("mode-modal")).toBeVisible();
      expect(screen.queryByTestId("banner")).toBeNull();
      expect(document.querySelector("main > .banner, [data-testid=banner]")).toBeNull();
    }
    await userEvent.click(nav().getByRole("link", { name: "M2M gate" }));
    await dismiss();
    await userEvent.keyboard("p");
    await screen.findByTestId("presenter-say");
    expect(screen.queryByTestId("mode-modal")).toBeNull();
  });
  it("closes on Got it and stays closed after a same-session remount", async () => {
    const { unmount } = render(<App />);
    fireEvent.click(await screen.findByTestId("mode-modal-ok"));
    expect(screen.queryByTestId("mode-modal")).toBeNull();
    unmount();
    await ready();
    expect(screen.queryByTestId("mode-modal")).toBeNull();
  });
  it("while /api/scenarios is still loading the modal already tells the mode /api/info reported", async () => {
    override.scenarios = () => new Promise(() => {});
    render(<App />);
    expect(await screen.findByTestId("mode-modal")).toHaveTextContent(MODE_LINES.mock);
    expect(screen.getByTestId("mode-modal")).toHaveAttribute("data-mode", "mock");
    expect(MODE_LINES.mock).toMatch(/^Everything on this page is simulated/);
  });
  it("no modal while /api/info has not answered, and none when it fails: the mode is not known, so neither word is shown", async () => {
    override.info = () => new Promise(() => {});
    override.scenarios = () => new Promise(() => {});
    const { unmount } = render(<App />);
    await new Promise((r) => setTimeout(r, 100));
    expect(screen.queryByTestId("mode-modal")).toBeNull();
    unmount();
    override.info = async () => ({ ok: false, status: 500, json: async () => ({}) });
    override.scenarios = async () => ({ ok: false, status: 500, json: async () => ({}) });
    render(<App />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load the lab");
    await new Promise((r) => setTimeout(r, 100));
    expect(screen.queryByTestId("mode-modal")).toBeNull();
  });
  it("Real: no modal until /api/info answers (no MOCK flash), then REAL with the line that names the live token mint and the 3LO sign-in", async () => {
    let release;
    const held = new Promise((r) => { release = r; });
    override.info = () => held;
    window.location.hash = "#gate";
    render(<App />);
    await screen.findByTestId("verdict");
    expect(screen.queryByTestId("mode-modal")).toBeNull();
    release({ ok: true, status: 200, json: async () => ({ source: "real", realAvailable: true, realReason: "" }) });
    await waitFor(() => expect(screen.getByTestId("mode-modal")).toHaveAttribute("data-mode", "real"));
    const modal = screen.getByTestId("mode-modal");
    expect(modal).toHaveTextContent(/^REAL/);
    expect(modal.textContent).toContain(MODE_LINES.real);
    expect(modal).toHaveTextContent(/live calls to AWS AgentCore Identity and PingOne/);
    expect(modal).toHaveTextContent(/3LO sign-in/);
    expect(modal).toHaveTextContent(/real and short-lived/);
    expect(modal).toHaveTextContent(/still the mock model/);
  });
});

describe("links from the content pack: /#scenario-<id>", () => {
  it("opens the gate tab on that scenario and runs it", async () => {
    window.location.hash = "#scenario-act-text";
    render(<App />);
    await waitFor(() => expect(screen.getByTestId("verdict")).toHaveTextContent("DENY"));
    expect(nav().getByRole("link", { name: "M2M gate" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: /text "\{\}"/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("verdict").querySelector('[data-reason="parent_not_object"]')).not.toBeNull();
  });
  for (const h of ["#scenario-nope", "#scenario-__proto__", "#scenario-" + "a".repeat(80)]) {
    it(`an unknown or hostile id falls back to the first scenario: ${h.slice(0, 35)}`, async () => {
      window.location.hash = h;
      render(<App />);
      await waitFor(() => expect(screen.getByTestId("verdict")).toHaveTextContent("ALLOW"));
      expect(screen.getByRole("button", { name: /Allowed/ })).toHaveAttribute("aria-pressed", "true");
    });
  }
  it("a hash change while open switches the scenario", async () => {
    await ready();
    window.location.hash = "#scenario-act-text";
    await waitFor(() => expect(screen.getByTestId("verdict")).toHaveTextContent("DENY"));
  });
});

describe("accessibility structure and display safety", () => {
  it("has the shell bar first, then one main landmark with no simulation banner in it, and a panel that is not the main", async () => {
    await ready();
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(screen.getByRole("banner")).toHaveClass("shell-bar");
    expect(screen.getByRole("banner").nextElementSibling).toHaveClass("accent-rule"); // shell bar, its red rule, then main
    expect(document.querySelector(".accent-rule").nextElementSibling).toBe(screen.getByRole("main"));
    expect(screen.getByRole("main").querySelector("[data-testid=banner]")).toBeNull(); // the simulation banner is gone (the modal replaced it)
    expect(screen.getByRole("banner")).toContainElement(screen.getByRole("heading", { level: 1 }));
    expect(screen.getByRole("banner")).toContainElement(screen.getByTestId("top-menu"));
    expect(screen.getByRole("banner")).toContainElement(document.querySelector(".shell-bar__nav"));
    expect(screen.getByTestId("mode-mock")).toHaveAttribute("aria-pressed", "true");
    expect(nav().getAllByRole("link").filter((a) => a.getAttribute("aria-current") === "page")).toHaveLength(1);
    expect(screen.getByTestId("panel")).not.toBe(screen.getByRole("main"));
    expect(screen.getByRole("main")).toContainElement(screen.getByTestId("panel"));
  });
  it("closes the canonical phone sheet after a section is picked, leaving the chosen panel usable", async () => {
    await ready();
    await userEvent.click(screen.getByTestId("menu-button"));
    const sheet = await screen.findByTestId("menu-sheet");
    await userEvent.click(within(sheet).getByRole("link", { name: "USER_FEDERATION (3LO)" }));
    expect(screen.queryByTestId("menu-sheet")).not.toBeInTheDocument();
    expect(screen.getByTestId("three-lo-tab")).toBeInTheDocument();
    expect(screen.getByTestId("menu-button")).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByTestId("menu-button")).toHaveFocus();
  });
  it("Escape closes the phone sheet and returns focus to Menu; Escape does not re-open a sheet Present intentionally left open", async () => {
    await ready();
    await dismiss();
    const visibleMenu = vi.spyOn(screen.getByTestId("menu-button"), "getClientRects").mockReturnValue([{}]);
    await userEvent.click(screen.getByTestId("menu-button"));
    await screen.findByTestId("menu-sheet");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByTestId("menu-sheet")).not.toBeInTheDocument();
    expect(screen.getByTestId("menu-button")).toHaveFocus();
    await userEvent.click(screen.getByTestId("menu-button"));
    await userEvent.click(within(await screen.findByTestId("menu-sheet")).getByRole("button", { name: "Present", exact: true }));
    await userEvent.click(screen.getByTestId("menu-button"));
    expect(await screen.findByTestId("menu-sheet")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(document.querySelector(".app--presenter")).not.toBeNull();
    expect(screen.queryByTestId("menu-sheet")).not.toBeInTheDocument();
    expect(screen.getByTestId("menu-button")).toHaveFocus();
    visibleMenu.mockRestore();
  });
  it("Escape with the mode modal over an open phone sheet closes only the top modal", async () => {
    let releaseInfo;
    override.info = () => new Promise((resolve) => { releaseInfo = resolve; });
    await ready();
    await userEvent.click(screen.getByTestId("menu-button"));
    await screen.findByTestId("menu-sheet");
    releaseInfo(json({ source: "mock", realAvailable: false, version: "0.1.0" }));
    await screen.findByTestId("mode-modal");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByTestId("mode-modal")).not.toBeInTheDocument());
    expect(screen.getByTestId("menu-sheet")).toBeInTheDocument();
    expect(screen.getByTestId("menu-button")).toHaveAttribute("aria-expanded", "true");
  });
  it("Escape closes a top dialog, not a phone sheet left open when Menu became hidden on resize", async () => {
    await ready();
    await dismiss();
    const menu = screen.getByTestId("menu-button");
    const visibleMenu = vi.spyOn(menu, "getClientRects").mockReturnValue([{}]);
    await userEvent.click(menu);
    await screen.findByTestId("menu-sheet");
    visibleMenu.mockReturnValue([]);
    await userEvent.click(screen.getByTestId("help-link"));
    await screen.findByTestId("help-dialog");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByTestId("help-dialog")).not.toBeInTheDocument());
    expect(screen.getByTestId("menu-sheet")).toBeInTheDocument();
    expect(menu).toHaveAttribute("aria-expanded", "true");
    visibleMenu.mockRestore();
  });
  it("does not let a sheet hidden below a phone dialog intercept the dialog's Escape", async () => {
    await ready();
    await dismiss();
    const visibleMenu = vi.spyOn(screen.getByTestId("menu-button"), "getClientRects").mockReturnValue([{}]);
    await userEvent.click(screen.getByTestId("menu-button"));
    await userEvent.click(within(await screen.findByTestId("menu-sheet")).getByRole("button", { name: "Talk track", exact: true }));
    await screen.findByTestId("talk-track-dialog");
    await userEvent.click(screen.getByTestId("menu-button"));
    await screen.findByTestId("menu-sheet");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByTestId("talk-track-dialog")).not.toBeInTheDocument());
    expect(screen.getByTestId("menu-sheet")).toBeInTheDocument();
    visibleMenu.mockRestore();
  });
  it("shows the M2M introduction only on Agent run and M2M gate, not unrelated flow tabs", async () => {
    await ready();
    expect(document.querySelector(".page-intro")).toHaveTextContent("intro text");
    for (const name of ["USER_FEDERATION (3LO)", "On-behalf-of", "Real", "Diagram", "Talk track"]) {
      await userEvent.click(nav().getByRole("link", { name }));
      expect(document.querySelector(".page-intro")).toBeNull();
    }
    await userEvent.click(nav().getByRole("link", { name: "M2M gate" }));
    expect(document.querySelector(".page-intro")).toHaveTextContent("intro text");
    await userEvent.click(nav().getByRole("link", { name: "Agent run" }));
    expect(document.querySelector(".page-intro")).toHaveTextContent("intro text");
  });
  it("uses the existing ShelfLink integration in the shared header and phone sheet, without TopMenu's later shelf prop", async () => {
    override.shelf = async () => json({ shelfUrl: "https://shelf.example.invalid" });
    await ready();
    await waitFor(() => expect(document.querySelector(".top-menu__row > .shelf-link")).not.toBeNull());
    await userEvent.click(screen.getByTestId("menu-button"));
    expect(await within(await screen.findByTestId("menu-sheet")).findByRole("link", { name: "Shelf" })).toBeInTheDocument();
    expect(screen.getByTestId("top-menu").querySelector("[data-testid=shelf-link]")).toBeNull();
    expect(within(document.querySelector(".top-menu__row")).getAllByRole("link", { name: "Shelf" })).toHaveLength(1);
  });
  it("keeps one verification mark and one Shelf fetch shared by desktop and phone", async () => {
    override.shelf = async () => json({
      shelfUrl: "https://shelf.example.invalid",
      demos: [{ id: "agentcore-pingone-demo-lab", verification: { status: "verified", label: "Verified" } }],
    });
    await ready();
    await waitFor(() => expect(within(document.querySelector(".top-menu__row .top-menu__extra")).getAllByText("Verified")).toHaveLength(1));
    await waitFor(() => expect(calls.filter((c) => c.url === "/api/shelf")).toHaveLength(2)); // one mark plus the hidden desktop ShelfLink slot
    await userEvent.click(screen.getByTestId("menu-button"));
    const sheet = await screen.findByTestId("menu-sheet");
    expect(await within(sheet).findByRole("link", { name: "Shelf" })).toBeInTheDocument();
    expect(within(sheet).queryByText("Verified")).toBeNull(); // the one persistent extra badge is visible beside Menu, not duplicated here
    expect(document.querySelector(".shell-bar .top-menu__extra .verify")).toBeVisible();
    expect(document.querySelectorAll(".verify")).toHaveLength(1);
    expect(calls.filter((c) => c.url === "/api/shelf")).toHaveLength(3); // opening the sheet adds only its ShelfLink, never a second mark
  });
  it("keyboard-activate every phone sheet tool that closes: its action stays usable and focus lands on an opened dialog or Menu", async () => {
    override.info = async () => json({ source: "mock", realAvailable: false, version: "0.1.0" });
    await ready();
    await dismiss();
    const menu = () => screen.getByTestId("menu-button");
    const openAndClick = async (name, dialogTestId = null) => {
      await userEvent.click(menu());
      const control = within(await screen.findByTestId("menu-sheet")).getByRole("button", { name, exact: true });
      control.focus();
      await userEvent.keyboard("{Enter}");
      expect(screen.queryByTestId("menu-sheet")).not.toBeInTheDocument();
      if (dialogTestId) await waitFor(() => expect(screen.getByTestId(dialogTestId)).toContainElement(document.activeElement));
      else await waitFor(() => expect(menu()).toHaveFocus());
    };
    await openAndClick("Present");
    expect(screen.getByTestId("presenter")).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(menu());
    await userEvent.click(within(await screen.findByTestId("menu-sheet")).getByRole("button", { name: "Present", exact: true }));
    await openAndClick("Talk track", "talk-track-dialog");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(menu()).toHaveFocus());
    await openAndClick("Help", "help-dialog");
    await userEvent.keyboard("{Escape}"); await waitFor(() => expect(screen.queryByTestId("help-dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(menu()).toHaveFocus());
    await openAndClick("0.1.0", "release-notes");
    await userEvent.keyboard("{Escape}"); await waitFor(() => expect(screen.queryByTestId("release-notes")).not.toBeInTheDocument());
    await waitFor(() => expect(menu()).toHaveFocus());
    await openAndClick("Reset");
    await waitFor(() => expect(document.querySelector("main > [role=status]")).toHaveTextContent("Reset: your workspace's evaluations are cleared"));
  });
  it("pointer-clicking an open phone Talk-track tool closes it and does not strand Menu in an expanded state", async () => {
    await ready();
    await dismiss();
    await userEvent.click(screen.getByTestId("menu-button"));
    await userEvent.click(within(await screen.findByTestId("menu-sheet")).getByRole("button", { name: "Talk track", exact: true }));
    expect(await screen.findByTestId("talk-track-dialog")).toBeInTheDocument();
    await userEvent.click(screen.getByTestId("menu-button"));
    await userEvent.click(within(await screen.findByTestId("menu-sheet")).getByRole("button", { name: "Talk track", exact: true }));
    await waitFor(() => expect(screen.queryByTestId("talk-track-dialog")).not.toBeInTheDocument());
    expect(screen.getByTestId("menu-button")).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByTestId("menu-button")).toHaveFocus();
  });
  it("Escape closes native Release Notes, not a phone sheet reopened behind its backdrop", async () => {
    override.info = async () => json({ source: "mock", realAvailable: false, version: "0.1.0" });
    await ready();
    await dismiss();
    const menu = screen.getByTestId("menu-button");
    const visibleMenu = vi.spyOn(menu, "getClientRects").mockReturnValue([{}]);
    await userEvent.click(menu);
    await userEvent.click(within(await screen.findByTestId("menu-sheet")).getByRole("button", { name: "0.1.0", exact: true }));
    await screen.findByTestId("release-notes");
    await userEvent.click(menu);
    await screen.findByTestId("menu-sheet");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByTestId("release-notes")).not.toBeInTheDocument());
    expect(screen.getByTestId("menu-sheet")).toBeInTheDocument();
    expect(menu).toHaveFocus();
    visibleMenu.mockRestore();
  });
  it("desktop version Escape leaves focus on the version control rather than the hidden phone Menu", async () => {
    override.info = async () => json({ source: "mock", realAvailable: false, version: "0.1.0" });
    await ready();
    await dismiss();
    await userEvent.click(screen.getByTestId("version"));
    expect(await screen.findByTestId("release-notes")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByTestId("release-notes")).not.toBeInTheDocument());
    expect(screen.getByTestId("version")).toHaveFocus();
  });
  it("closing the phone sheet by its Menu toggle and tab-selection click does not open Talk-track or another tool", async () => {
    await ready();
    await dismiss();
    await userEvent.click(screen.getByTestId("menu-button")); await screen.findByTestId("menu-sheet");
    await userEvent.click(screen.getByTestId("menu-button"));
    expect(screen.queryByTestId("menu-sheet")).toBeNull();
    expect(screen.queryByTestId("talk-track-dialog")).toBeNull();
    await userEvent.click(screen.getByTestId("menu-button"));
    await userEvent.click(within(await screen.findByTestId("menu-sheet")).getByRole("link", { name: "USER_FEDERATION (3LO)" }));
    expect(screen.getByTestId("three-lo-tab")).toBeInTheDocument();
    expect(screen.queryByTestId("menu-sheet")).toBeNull();
    expect(screen.queryByTestId("talk-track-dialog")).toBeNull();
    expect(document.querySelector(".app--presenter")).toBeNull();
  });
  it("keeps the industry picker in the phone sheet when the header control is hidden", async () => {
    await ready();
    await userEvent.click(screen.getByTestId("menu-button"));
    const sheet = await screen.findByTestId("menu-sheet");
    await userEvent.selectOptions(within(sheet).getByRole("combobox", { name: "Industry" }), "finance");
    await waitFor(() => expect(screen.getByTestId("vertical-select")).toHaveValue("finance"));
    expect(within(sheet).getByRole("combobox", { name: "Industry" })).toHaveValue("finance");
  });
  it("control and bidi characters are shown as visible escapes", () => {
    expect(visible("a" + String.fromCharCode(0x202e) + "b" + String.fromCharCode(7) + "c" + String.fromCharCode(0x200b) + "d" + String.fromCharCode(0x85) + "e")).toBe("a" + String.fromCharCode(92) + "u202eb" + String.fromCharCode(92) + "u0007c" + String.fromCharCode(92) + "u200bd" + String.fromCharCode(92) + "u0085e");
    expect(visible("line" + String.fromCharCode(10) + "Tab" + String.fromCharCode(9))).toBe("line\nTab\t");
  });
});

const RELEASE_WORDS = /^Ping release claim, UNVERIFIED on our tenant/;
const openTab = async (name) => { await userEvent.click(nav().getByRole("link", { name })); };
const pickVertical = async (v) => { await userEvent.selectOptions(screen.getByLabelText(/Vertical/), v); };
const ALL_TABS = ["M2M gate", "USER_FEDERATION (3LO)", "On-behalf-of", "Diagram", "Talk track"];

describe("release tabs: banner, mode and presenter", () => {
  it("the on-behalf-of tab shows the release banner (and the mock-only line) with the mode modal over the page", async () => {
    await ready();
    expect(screen.queryByTestId("release-banner")).toBeNull(); // the other tabs are unchanged
    await openTab("On-behalf-of");
    expect(screen.getByTestId("release-banner")).toHaveTextContent(RELEASE_WORDS);
    expect(screen.getByTestId("release-banner")).toBeVisible();
    expect(screen.getByTestId("mode-modal")).toHaveTextContent(/^MOCK/);
    expect(screen.getByTestId("mode-mock")).toHaveAttribute("aria-pressed", "true");
    expect(await screen.findByTestId("obo-no-live")).toHaveTextContent("no Live engine");
  });
  it("the release banner stays in presenter mode, with the matching talk track and the why-it-matters line", async () => {
    await ready();
    await openTab("On-behalf-of"); await screen.findByTestId("obo-tab");
    await dismiss();
    await userEvent.keyboard("p");
    expect(await screen.findByTestId("presenter-say")).toHaveTextContent("Swap the token.");
    expect(screen.getByTestId("presenter-say")).toHaveTextContent("slide 48");
    expect(screen.getByTestId("release-banner")).toBeVisible();
    await userEvent.keyboard("{Escape}");
    expect(document.querySelector(".app--presenter")).toBeNull();
  });
  it("the banner is there even while the tab is still loading or its server call failed", async () => {
    override.obo = () => new Promise(() => {});
    await ready(); await openTab("On-behalf-of");
    expect(screen.getByTestId("release-banner")).toBeVisible();
    expect(screen.getByText("Loading...")).toBeInTheDocument();
    override.obo = async () => ({ ok: false, status: 500, json: async () => ({}) });
    await userEvent.click(screen.getByTestId("reset")); await pickVertical("health");
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load the on-behalf-of tab");
    expect(screen.getByTestId("release-banner")).toBeVisible();
  });
  it("opens from the content-pack link /#obo", async () => {
    window.location.hash = "#obo";
    render(<App />);
    expect(await screen.findByTestId("obo-tab")).toBeInTheDocument();
    expect(nav().getByRole("link", { name: "On-behalf-of" })).toHaveAttribute("aria-current", "page");
  });
});

describe("render guard: changing the vertical on EVERY tab never blanks the page", () => {
  it("every tab keeps the header, mode modal, tab strip and a non-empty panel across vertical changes", async () => {
    await ready();
    for (const name of ALL_TABS) {
      await openTab(name);
      for (const v of ["health", "retail"]) {
        await pickVertical(v);
        expect(screen.getByTestId("mode-modal")).toBeVisible();
        expect(document.querySelector(".shell-bar__nav")).toBeInTheDocument();
        expect(screen.queryByTestId("tab-crash")).toBeNull();
        await waitFor(() => expect(screen.getByTestId("panel").textContent.length).toBeGreaterThan(20));
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("AgentCore PingOne LAB");
      }
    }
  });
  it("a tab that cannot be drawn shows a notice, keeps the mode modal and the tabs, and clears on another tab or another vertical", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      override.obo = async (url) => (url === "/api/obo/evaluate" ? { ok: true, status: 200, json: async () => ({}) } : { ok: true, status: 200, json: async () => OBO_STORY }); // an answer with no result
      await ready(); await openTab("On-behalf-of");
      expect(await screen.findByTestId("tab-crash")).toHaveTextContent("could not be drawn");
      expect(screen.getByTestId("mode-modal")).toBeVisible(); expect(screen.getByTestId("release-banner")).toBeVisible(); expect(document.querySelector(".shell-bar__nav")).toBeInTheDocument();
      await openTab("M2M gate");
      expect(screen.queryByTestId("tab-crash")).toBeNull(); expect(await screen.findByTestId("verdict")).toBeInTheDocument();
      override.obo = undefined; await openTab("On-behalf-of");
      expect(await screen.findByTestId("obo-verdict")).toBeInTheDocument();
    } finally { spy.mockRestore(); }
  });
});

describe("on-behalf-of tab", () => {
  const openObo = async () => { await ready(); await openTab("On-behalf-of"); await screen.findByTestId("obo-verdict"); };
  it("runs the first scenario, shows the checks, the two tokens, the backend view and the mock hops with a traceparent", async () => {
    await openObo();
    await waitFor(() => expect(screen.getByTestId("obo-verdict")).toHaveTextContent("ALLOW"));
    expect(screen.getByTestId("obo-checks")).toHaveTextContent("passed");
    expect(screen.getByTestId("obo-exchanged")).toHaveTextContent("MOCK-HS256");
    expect(screen.getByTestId("obo-inbound")).toHaveTextContent("user-1001");
    expect(screen.getByTestId("obo-backend")).toHaveTextContent(/Exchanged token\s*accepted/);
    expect(screen.getByTestId("obo-backend")).toHaveTextContent(/Caller's own token\s*refused/);
    expect(screen.getByTestId("obo-hops")).toHaveTextContent(/POST https:\/\/gateway\.example\/mcp/);
    expect(calls.filter((c) => c.url === "/api/obo/evaluate").every((c) => c.opts.headers["x-workspace"] && JSON.parse(c.opts.body).vertical === "airlines")).toBe(true);
  });
  it("a refused scenario says which check refused and which were not reached, and no token is minted", async () => {
    await openObo();
    await userEvent.click(screen.getByRole("button", { name: /caller token has expired/ }));
    await waitFor(() => expect(screen.getByTestId("obo-verdict")).toHaveTextContent("DENY"));
    expect(screen.getByTestId("obo-checks")).toHaveTextContent(/inbound_expiry: refused/);
    expect(screen.getByTestId("obo-checks")).toHaveTextContent(/resource: not reached/);
    expect(screen.getByTestId("obo-exchanged")).toHaveTextContent("None");
    expect(screen.getByTestId("obo-backend")).toHaveTextContent("nothing reached the backend");
    expect(screen.getByTestId("obo-lesson")).toHaveTextContent("Expired is not exchanged.");
  });
  it("the replay scenario lists both presentations", async () => {
    await openObo();
    await userEvent.click(screen.getByRole("button", { name: /replayed/ }));
    await waitFor(() => expect(screen.getByTestId("obo-verdict")).toHaveTextContent("Second presentation of the same token: refused (replayed)"));
    expect(screen.getByTestId("obo-verdict")).toHaveTextContent("First presentation: allowed");
  });
  it("changing the backend and the requested scope each send that field to the server, then show the new verdict", async () => {
    await openObo();
    await userEvent.selectOptions(screen.getByLabelText("Backend (Resource)"), "reports");
    await waitFor(() => expect(calls.filter((c) => c.url === "/api/obo/evaluate").some((c) => JSON.parse(c.opts.body).resource === "reports")).toBe(true));
    await waitFor(() => expect(screen.getByTestId("obo-verdict")).toHaveTextContent("DENY"));
    const box = screen.getByLabelText(/Requested scope/);
    await userEvent.clear(box); await userEvent.type(box, "orders:read orders:write");
    await userEvent.click(screen.getByRole("button", { name: "Evaluate this request" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/obo/evaluate" && JSON.parse(c.opts.body).scope === "orders:read orders:write")).toBe(true));
  });
  it("a server refusal is shown as text, not as markup", async () => {
    override.obo = async (url) => (url === "/api/obo/evaluate" ? { ok: false, status: 400, json: async () => ({ error: "bad_scope", detail: "a scope name has a character the lab does not take" }) } : { ok: true, status: 200, json: async () => OBO_STORY });
    await ready(); await openTab("On-behalf-of");
    expect(await screen.findByTestId("obo-fail")).toHaveTextContent("bad_scope: a scope name has a character the lab does not take");
  });
  it("ignores a slow answer that arrives after a newer one (stale-response guard)", async () => {
    let release; const slow = new Promise((r) => { release = r; });
    let n = 0;
    override.obo = (url, opts) => {
      if (url !== "/api/obo/evaluate") return { ok: true, status: 200, json: async () => OBO_STORY };
      const b = JSON.parse(opts.body); n += 1;
      if (n === 1) return slow.then(() => ({ ok: true, status: 200, json: async () => oboRun("allowed", b) }));
      return { ok: true, status: 200, json: async () => oboRun(b.scenario, b) };
    };
    await ready(); await openTab("On-behalf-of"); await screen.findByTestId("obo-tab");
    await userEvent.click(screen.getByRole("button", { name: /caller token has expired/ }));
    await waitFor(() => expect(screen.getByTestId("obo-verdict")).toHaveTextContent("DENY"));
    release();
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.getByTestId("obo-verdict")).toHaveTextContent("DENY"); // the first (allow) answer did not overwrite it
  });
  it("tags every row: deck, reading and invented are all shown, and the write-only fields are named but never given a value", async () => {
    await openObo();
    const claimRows = within(screen.getByTestId("obo-claim-rows"));
    expect(claimRows.getByText("deck claim")).toBeInTheDocument(); expect(claimRows.getByText("lab reading")).toBeInTheDocument();
    const cfg = within(screen.getByTestId("obo-config-rows"));
    expect(cfg.getAllByText("console swagger name (schema only)").length).toBe(3);
    expect(screen.getByTestId("obo-config-rows")).toHaveTextContent("write-only here");
    expect(screen.getByTestId("obo-facts")).toHaveTextContent("lab-invented");
    expect(screen.getByTestId("why-matters")).toHaveTextContent("Per Ping's deck, slide 48");
    expect(screen.getByTestId("why-matters")).toHaveTextContent("Business value");
  });
  it("Reset runs the scenario again from its own defaults", async () => {
    await openObo();
    await userEvent.selectOptions(screen.getByLabelText("Backend (Resource)"), "reports");
    await waitFor(() => expect(screen.getByTestId("obo-verdict")).toHaveTextContent("DENY"));
    await userEvent.click(screen.getByTestId("reset"));
    await waitFor(() => expect(screen.getByTestId("obo-verdict")).toHaveTextContent("ALLOW"));
    expect(screen.getByLabelText("Backend (Resource)")).toHaveValue("orders");
  });
});

describe("Real tab", () => {
  it("renders without throwing when Real is available (the mode select shows the server's answer)", async () => {
    override.info = () => json({ source: "real", realAvailable: true, realReason: null, simulated: false });
    render(<App />);
    await screen.findByTestId("top-menu", {}, { timeout: 10000 });
    expect(screen.getByTestId("mode-seg")).toBeVisible();
    await waitFor(() => expect(screen.getByTestId("mode-real")).toHaveAttribute("aria-pressed", "true"), { timeout: 10000 });
  });
});
