import { useEffect, useRef, useState } from "react";
import AgentColumn from "./agent-run/AgentColumn.jsx";
import EvidenceColumn from "./agent-run/EvidenceColumn.jsx";
import AgentRunLayout from "./agent-run/AgentRunLayout.jsx";
import useRevealedHops from "./agent-run/useRevealedHops.js";
import { nowOf } from "./agent-run/nowLine.js";
import { governanceOf } from "./agent-run/governance.js";
import { Json } from "./components/JsonPane.jsx";
import { evaluate } from "./api";

// Every control calls ask(text). A prompt maps to exactly the scenario title/id returned by the existing M2M engine;
// unknown words ask a question and send nothing. 3LO and OBO intentionally have no canonical hop adapter here.
export const promptOf = (scenario) => `Run ${scenario.title.charAt(0).toLowerCase()}${scenario.title.slice(1)}`;
const normalize = (text) => String(text).trim().toLowerCase().replace(/\s+/g, " ");
const caseFor = (text, scenarios) => {
  const typed = normalize(text);
  return scenarios.find((scenario) => {
    const prompt = normalize(promptOf(scenario));
    return typed === prompt || typed === normalize(scenario.title) || typed === `run ${scenario.id.toLowerCase()}`
      || typed === prompt.replace(/^run /, "").replace(/^(allowed|denied): /, "");
  });
};

// The response, its expected lesson and its recorded evidence decide this line. There is no separate chatbot answer.
export const replyOf = (result, scenario) => {
  if (!result?.ok) return { who: "Mock engine", error: true, text: `The mock engine returned HTTP ${result?.status || "error"}, not a policy decision. ${result?.body?.detail || result?.body?.message || "Try the prompt again."}` };
  const allow = result.body.decision === "allow";
  return {
    who: "Registered agent rule (mock)",
    outcome: allow ? "PERMIT" : "DENY",
    text: allow ? `ALLOW. ${scenario.lesson}` : `DENY. ${scenario.lesson}`,
  };
};

export default function AgentRunTab({ story, vertical = "airlines", resetSignal = 0, onRun }) {
  const scenarios = story?.scenarios || [];
  const [run, setRun] = useState({ hops: [], key: 0, result: null, scenario: null, turns: [] });
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const live = useRevealedHops({ hops: run.hops, runKey: run.key });
  const turns = run.turns;
  const last = turns[turns.length - 1];
  const requestSeq = useRef(0);
  const turnSeq = useRef(0);
  const alive = useRef(true);
  const previousReset = useRef({ resetSignal, story });
  useEffect(() => () => { alive.current = false; requestSeq.current += 1; }, []);
  const reply = live.done && run.reply ? run.reply : null;

  useEffect(() => { setSelected(live.last?.n ?? null); }, [live.revealed, run.key]);
  useEffect(() => {
    const previous = previousReset.current;
    previousReset.current = { resetSignal, story };
    if (previous.resetSignal === resetSignal && previous.story === story) return; // mounting is not a workspace Reset
    requestSeq.current += 1;
    setRun({ hops: [], key: 0, result: null, reply: null, scenario: null, turns: [] });
    setSelected(null);
    setBusy(false);
    onRun?.(null);
  }, [resetSignal, story]);

  const ask = async (text) => {
    if (busy) return;
    const words = String(text).trim();
    if (!words) return;
    const scenario = caseFor(words, scenarios);
    if (!scenario) {
      setRun((old) => ({ ...old, turns: [...old.turns, { id: `${Date.now()}-${++turnSeq.current}-question`, you: words, who: "Agent",
        text: "I can only run the listed M2M scenarios. Pick a prompt, or type Run allowed or Run act-text. The 3LO and on-behalf-of models stay in their own tabs; I will not invent a run for them." }] }));
      return;
    }
    const id = Date.now() + Math.random();
    const mine = ++requestSeq.current;
    setBusy(true);
    setSelected(null);
    onRun?.(null); // a request never leaves a previous run in Diagram or under the failed turn
    setRun((old) => ({ ...old, hops: [], key: old.key + 1, result: null, reply: null, scenario: null, turnId: null,
      turns: [...old.turns, { id, you: words, working: true }] }));
    let result;
    try { result = await evaluate({ scenario: scenario.id }, vertical); }
    catch (error) {
      if (!alive.current || mine !== requestSeq.current) return;
      const failure = { ok: false, body: { detail: `The mock engine could not be reached (${error?.message || "network error"}). No decision was made. Try the prompt again.` } };
      setRun((old) => ({ ...old, result: failure, turns: old.turns.map((turn) => turn.id === id ? { id, you: words, working: false, error: true, who: "Mock engine", text: failure.body.detail } : turn) }));
      setBusy(false);
      return;
    }
    if (!alive.current || mine !== requestSeq.current) return;
    const hops = result.ok && Array.isArray(result.body.evidenceHops) ? result.body.evidenceHops : [];
    const replay = scenario.id === "act-text"
      ? "This run used the recorded mock rule answer: the parent act claim is text, so act.sub cannot match. No live token or gateway was called."
      : scenario.lesson;
    const outcome = result.ok ? (result.body.decision === "allow" ? "PERMIT" : "DENY") : undefined;
    const settledReply = replyOf(result, { ...scenario, lesson: replay });
    setRun((old) => ({ hops, key: old.key + 1, result, reply: settledReply, turnId: id, scenario,
      turns: old.turns.map((turn) => turn.id === id ? { id, you: words, working: false, ...settledReply,
        outcome, governance: result.ok ? governanceOf(hops) : null } : turn) }));
    if (result.ok) onRun?.({ ...result.body, scenario: scenario.id });
    setBusy(false);
  };
  const promptItems = scenarios.map((scenario) => ({ id: scenario.id, text: promptOf(scenario), title: scenario.title,
    stops: scenario.expected === "deny", onPick: () => ask(promptOf(scenario)) }));
  const status = busy || live.playing ? "running" : live.held ? "held" : !last ? "ready"
    : last.outcome === "DENY" ? "refused" : last.outcome === "PERMIT" ? "done" : "ready";
  const decision = reply ? { outcome: reply.outcome, text: reply.text } : null;

  return (
    <AgentRunLayout
      agent={<AgentColumn
        agent={{ initials: "AI", name: "AgentCore identity guide", actingFor: `${story?.cast?.castBrand || "AirGuard Airlines"} · ${story?.cast?.castAgentId || "Mock agent"}` }}
        now={nowOf(live)}
        status={status}
        starter={{ title: `Ask ${story?.cast?.castBrand || "AirGuard Airlines"} about a matching M2M identity`, blurb: "Chat with the AgentCore identity guide. Pick an M2M scenario or type the same request. The reply comes from the mock rule result; the evidence draws only the three recorded trace hops. This Agent run teaches M2M only — 3LO and on-behalf-of stay in their own tabs." }}
        turns={turns}
        scrollKey={`${last?.id || "starter"}:${last?.text || ""}`}
        chips={{ label: "Try one", items: promptItems }}
        picker={{ heading: "All prompts", label: "Pick an M2M prompt to run", groups: [{ label: "M2M scenarios", items: promptItems }] }}
        composer={{ kind: "chat", onSubmit: ask, running: busy || live.playing, maxLength: 400,
          placeholder: "Type a listed M2M request",
          suggestions: { label: "Possible M2M prompts", items: promptItems } }} />}
      evidence={<EvidenceColumn
        hops={run.hops} shown={live.shown} started={live.revealed > 0} selected={selected} onSelect={setSelected}
        onCloseDetail={() => setSelected(null)} working={live.playing || busy} runKey={run.key}
        decision={decision} JsonView={Json} onReplay={live.replay} saveTurns={turns.filter((turn) => turn.id === run.turnId)}
        views={["sequence", "reel", "topology", "tokens"]} defaultView="sequence"
        starterCast={["agent", "gateway", "authorize"]}
        viewContent={{
          ...(!run.hops.length ? {
            topology: <p className="ev-muted ev-starter__line" data-testid="topology-starter">The recorded M2M path draws here: Agent, Gateway and Authorize. No browser, IdP or tool hop is added.</p>,
            tokens: <p className="ev-muted ev-starter__line" data-testid="tokens-starter">This M2M engine evaluates a supplied mock token and records no token-issuing hop. The Tokens view reports that no run token is available.</p>,
          } : {}),
        }}
        hint="Select a hop for its recorded mock request and response. Opaque keys and tokens remain placeholders."
        lead={live.done && run.scenario ? <p className="ev-muted" data-testid="agent-evidence-note">Recorded Mock M2M trace: {run.scenario.id}. No 3LO, OBO or Real hop has been added. The Tokens view stays empty because this engine evaluates a supplied mock token and records no token-issuing hop.</p> : null}
      />} />
  );
}
