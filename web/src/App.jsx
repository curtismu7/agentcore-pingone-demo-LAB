import { useCallback, useEffect, useRef, useState } from "react";
import ClaimGate from "./components/ClaimGate";
import ThreeLo from "./components/ThreeLo";
import OnBehalfOf from "./components/OnBehalfOf";
import ErrorBoundary from "./components/ErrorBoundary";
import DiagramTab from "./components/DiagramTab";
import TalkTrack from "./components/TalkTrack";
import RealRun from "./components/RealRun";
import AgentRunTab from "./AgentRunTab";
import { getJson, resetWorkspace, requestModeSwitch } from "./api";
import { NO_LIVE, RELEASE_BANNER } from "./releaseText";
import ModeModal from "./mode-modal/ModeModal.jsx";
import ShelfLink from "./components/ShelfLink.jsx";
import VerifyMark from "./components/VerifyMark.jsx";
import TopMenu, { applyFontSize } from "./top-menu/TopMenu.jsx";
import ReleaseNotes from "./top-menu/ReleaseNotes.jsx";
import TalkTrackDialog from "./talk-track/TalkTrackDialog.jsx";
import HelpDialog from "./help-dialog/HelpDialog.jsx";
import { HELP_SECTIONS } from "./helpContent";
import talkMd from "../../docs/talk-track.md?raw";

const THEME_KEY = "agentcore.theme";
const THEMES = [["auto", "Auto"], ["light", "Light"], ["dark", "Dark"]];
const FONT_KEY = "agentcore.font";
function initialFont() {
  try { const f = localStorage.getItem(FONT_KEY); if (["S", "M", "L"].includes(f)) return f; } catch { /* storage blocked */ }
  return "M";
}
function initialTheme() {
  try { const t = localStorage.getItem(THEME_KEY); if (t === "light" || t === "dark") return t; } catch { /* storage blocked */ }
  return "auto";
}

export const TABS = [
  { id: "agent", label: "Agent run" },
  { id: "gate", label: "M2M gate" },
  { id: "three-lo", label: "USER_FEDERATION (3LO)" },
  { id: "obo", label: "On-behalf-of" },
  { id: "real", label: "Real" },
  { id: "diagram", label: "Diagram" },
  { id: "talk", label: "Talk track" },
];
// The H2 2026 release tab carries its own release-claim banner (an UNVERIFIED label, not the simulation banner), in presenter mode too.
export const RELEASE_TABS = ["obo"];
// The Real-or-mock modal's lines (it replaced the simulation banner, which said the same two things from the server's story and a fixed fallback).
// Until /api/info answers, or if it fails, the mode is not known and the modal shows nothing (mode={null}).
export const MODE_LINES = {
  mock: "Everything on this page is simulated: a mock PingOne token and mock AgentCore checks. Nothing here calls a real gateway, identity provider, AWS account or tenant.",
  real: "The Real tab makes live calls to AWS AgentCore Identity and PingOne: an M2M token mint and a 3LO sign-in by a real PingOne user. Those tokens are real and short-lived. The scenario gate and the other tabs are still the mock model.",
};

const hashParts = () => {
  const h = window.location.hash.replace("#", "");
  const m = /^scenario-([a-z0-9-]+)$/.exec(h);
  // A malformed or unknown scenario link still opens the M2M gate's safe first case, as before the Agent tab was added.
  if (h.startsWith("scenario-")) return { tab: "gate", scenario: m ? m[1] : null };
  return { tab: TABS.some((t) => t.id === h) ? h : "agent", scenario: null };
};

export default function App() {
  const [vertical, setVerticalState] = useState("airlines");
  const setVertical = useCallback((next) => {
    setLastRun(null); // a previous pack's run must not appear on a new pack's Diagram
    setVerticalState(next);
  }, []);
  const [talkOpen, setTalkOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const talkSteps = (() => {
    const steps = []; let n = 0;
    for (const line of talkMd.split("\n")) {
      const m = line.match(/^\d+\.\s+(?:"(.+?)"|\*\*(.+?)\.\*\*\s*(.*))$/);
      if (m) { n += 1; steps.push({ id: `s${n}`, title: (m[1] || m[2]).slice(0, 60), say: m[1] || m[3] }); }
    }
    return steps.length ? steps : [{ id: "s1", title: "Talk track", say: talkMd.slice(0, 600) }];
  })();
  const [story, setStory] = useState(null);
  const [info, setInfo] = useState(undefined); // undefined = loading, null = failed
  const [error, setError] = useState(null);
  const [tab, setTab] = useState(hashParts().tab);
  const [requested, setRequested] = useState(hashParts().scenario);
  const [lastRun, setLastRun] = useState(null); // Agent run / M2M gate's shared last run, shown in the expanded diagram boxes
  const [presenter, setPresenter] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [resetMsg, setResetMsg] = useState("");
  const [theme, setTheme] = useState(initialTheme);
  const [fontStep, setFontStep] = useState(initialFont);
  const pickTheme = (next) => {
    try { if (next === "auto") localStorage.removeItem(THEME_KEY); else localStorage.setItem(THEME_KEY, next); } catch { /* not remembered */ }
    setTheme(next);
  };
  // The picker only sets data-theme; the shared stylesheet does the rest ("auto" follows the system setting).
  useEffect(() => { if (theme === "auto") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => {
    applyFontSize(fontStep);
    try { localStorage.setItem(FONT_KEY, fontStep); } catch { /* not remembered */ }
  }, [fontStep]);

  useEffect(() => { getJson("/api/info").then(setInfo, () => setInfo(null)); }, []);
  const storySeq = useRef(0);
  useEffect(() => {
    const mine = ++storySeq.current;
    getJson(`/api/scenarios?vertical=${encodeURIComponent(vertical)}`).then((j) => { if (mine === storySeq.current) { setStory(j); setError(null); } }, (e) => { if (mine === storySeq.current) setError(e.message); });
  }, [vertical]);
  useEffect(() => {
    const on = () => { const p = hashParts(); setTab(p.tab); setRequested(p.scenario); };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  const select = (id) => { setTab(id); setRequested(null); try { window.history.replaceState(null, "", `#${id}`); } catch { /* ignore */ } };
  const pickScenario = (sid) => { try { window.history.replaceState(null, "", `#scenario-${sid}`); } catch { /* ignore */ } };
  const headerRef = useRef(null);
  const notesOpener = useRef(null);
  const phoneNotesOpener = useRef(null);
  const menuButton = () => headerRef.current?.querySelector('[data-testid="menu-button"]');
  // Canonical TopMenu owns the phone sheet; this lab adapter restores keyboard focus without changing its pinned bytes.
  useEffect(() => {
    const on = (e) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const menu = menuButton();
      // A rotated/resized desktop header can retain a stale phone sheet, but its hidden Menu cannot own keys.
      if (menu?.getAttribute("aria-expanded") !== "true" || !menu.getClientRects().length) return;
      const dialogs = [...document.querySelectorAll('dialog[open], [role="dialog"], [aria-modal="true"]')];
      if (dialogs.length) {
        // Talk-track is intentionally non-modal and normally closes only from its own focus. If Menu reopened a
        // sheet underneath it, close that panel instead of trapping the top dialog behind the lower sheet.
        const talk = dialogs.length === 1 && talkOpen && dialogs[0].dataset.testid === "talk-track-dialog" ? dialogs[0] : null;
        if (talk && !talk.contains(e.target)) {
          e.preventDefault();
          e.stopPropagation();
          setTalkOpen(false);
        }
        return;
      }
      e.preventDefault();
      e.stopPropagation(); // App's Escape below is Present-only; it must not undo a phone-sheet Present action.
      menu.click();
      menu.focus({ preventScroll: true });
    };
    document.addEventListener("keydown", on, true);
    return () => document.removeEventListener("keydown", on, true);
  }, [talkOpen]);
  const focusMenuAfterTool = (event) => {
    const control = event.target.closest(".sheet__tools button, .sheet__tools a[href]");
    if (!control) return;
    // Canonical FloatingDialog reads the opener during its render, after this capture handler.
    // TopMenu closes the version sheet before invoking onVersion; carry its explicit origin through that synchronous action.
    if (info?.version && control.matches(".sheet__tools button") && control.textContent === info.version) phoneNotesOpener.current = menuButton();
    // Before React removes the sheet or a shared dialog records its opener, focus a stable control.
    // The dialog can then take focus normally and return it here on close; Reset needs no timer or effect.
    menuButton()?.focus({ preventScroll: true });
  };

  useEffect(() => {
    const on = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; // Cmd/Ctrl/Alt + P is the browser's (print), not ours
      if (e.target && (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable)) return;
      if (e.key === "p" || e.key === "P") setPresenter((v) => !v);
      else if (e.key === "Escape") setPresenter(false);
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);

  const onMode = useCallback(async (next) => {
    if (next === (info?.source ?? "mock")) return; // picking the current mode is a no-op, not a request
    try {
      const r = await requestModeSwitch(next);
      setInfo(r);
      setResetSignal((n) => n + 1); // reload all data after a switch (rule 19)
    } catch (e) { /* Real unconfigured: the toggle stays on Mock; the button's tooltip carries the how-to */ }
  }, [info?.source]);

  const reset = useCallback(async () => {
    const ok = await resetWorkspace().catch(() => false);
    setLastRun(null);
    setResetSignal((n) => n + 1);
    setResetMsg(ok ? "Reset: your workspace's evaluations are cleared, the modelled gateway is back as it was, and the diagram boxes are back in place." : "Reset failed on the server; the view was reset.");
  }, []);

  const openNotes = () => {
    const fromPhone = phoneNotesOpener.current;
    phoneNotesOpener.current = null;
    notesOpener.current = fromPhone || document.activeElement;
    setNotesOpen(true);
  };
  const closeNotes = useCallback(() => {
    setNotesOpen(false);
    // TopMenu's integration point lets App restore the visible trigger on desktop or Menu after a phone tool closes.
    if (notesOpener.current?.isConnected) notesOpener.current.focus({ preventScroll: true });
  }, []);

  const closeMenuOnTab = (event) => {
    const link = event.target.closest(".sheet__nav a");
    if (!link || !event.currentTarget.contains(link)) return;
    const menu = event.currentTarget.querySelector('[data-testid="menu-button"]');
    if (menu?.getAttribute("aria-expanded") === "true") {
      menu.click();
      menu.focus({ preventScroll: true }); // the chosen link has been removed; return focus to a stable control
    }
  };

  return (
    <div className={`app${presenter ? " app--presenter" : ""}`}>
      <header ref={headerRef} className="shell-bar" onClickCapture={focusMenuAfterTool} onClick={closeMenuOnTab}>
        <span className="shell-brand">
          <span className="shell-logo" aria-hidden="true">AC</span>
          <h1>AgentCore PingOne LAB</h1>
        </span>
        <nav className="shell-nav shell-bar__nav" aria-label="Lab sections">
          {TABS.map((t) => (
            <a key={t.id} href={`#${t.id}`} aria-current={tab === t.id ? "page" : undefined}
              onClick={(e) => { e.preventDefault(); select(t.id); }}>{t.label}</a>
          ))}
        </nav>
        <TopMenu
          mode={info ? { value: info.source === "real" ? "real" : "mock", onChange: onMode, realAvailable: info.realAvailable === true, realHint: info.realReason || "Real mode is not available." } : undefined}
          vertical={{ value: vertical, onChange: setVertical, options: story ? story.verticals : ["airlines"] }}
          theme={{ value: theme, onChange: pickTheme }}
          fontSize={{ value: fontStep, onChange: setFontStep }}
          present={{ active: presenter, onToggle: () => setPresenter((v) => !v), label: "Presenter (P)" }}
          talkTrack={{ active: talkOpen, onToggle: () => setTalkOpen((v) => !v) }}
          help={{ onClick: () => setHelpOpen(true), title: "What this lab is, and what is simulated" }}
          version={info?.version || null}
          onVersion={info?.version ? openNotes : undefined}
          onReset={reset}
          extra={<VerifyMark id="agentcore-pingone-demo-lab" />}
        >
          <nav className="sheet__nav" aria-label="Lab sections">
            {TABS.map((t) => (
              <a key={t.id} href={`#${t.id}`} aria-current={tab === t.id ? "page" : undefined}
                onClick={(e) => { e.preventDefault(); select(t.id); }}>{t.label}</a>
            ))}
            <label className="sheet__vertical">Industry
              <select aria-label="Industry" data-testid="sheet-vertical-select" value={vertical} onChange={(event) => setVertical(event.target.value)}>
                {(story?.verticals || ["airlines"]).map((id) => <option key={id} value={id}>{id}</option>)}
              </select>
            </label>
            {/* The persistent extra badge stays visible beside Menu; do not duplicate its fetch in the sheet. */}
          </nav>
          <ShelfLink />
        </TopMenu>
      </header>
      <div className="accent-rule" aria-hidden="true" />
      <main className="page">
        {error && <p className="app-error" role="alert">Could not load the lab ({error}). Is the server running?</p>}
        <p className="sr-only" role="status" aria-live="polite">{resetMsg}</p>
        {!presenter && story && (tab === "agent" || tab === "gate") && <p className="intro page-intro">{story.intro}</p>}
        <div id={`panel-${tab}`} className="page-panel" data-testid="panel">
          {RELEASE_TABS.includes(tab) && <p className="banner banner--release" role="note" data-testid="release-banner">{RELEASE_BANNER}</p>}
          <ErrorBoundary resetKey={`${tab}|${vertical}`}>
          {error ? null : !story ? <p className="muted">Loading...</p> : (
            <>
              {presenter && tab !== "talk" && (
                <aside className="presenter-say" data-testid="presenter-say" aria-label="Talk track">
                  {story.talkTrack.filter((t) => (tab === "agent" || tab === "gate" ? ["say-first", "m2m", "trap", "unverified"] : tab === "three-lo" ? ["three-lo", "three-lo-vs-m2m", "unverified"] : tab === "obo" ? ["obo", "why-obo"] : tab === "real" ? ["say-first", "real-m2m", "real-3lo", "real-contrast"] : ["m2m"]).includes(t.id)).map((t) => <p key={t.id}><strong>{t.title}.</strong> {t.say}</p>)}
                </aside>
              )}
              {tab === "agent" && <AgentRunTab key={vertical} story={story} vertical={vertical} resetSignal={resetSignal} onRun={setLastRun} />}
              {tab === "gate" && <ClaimGate key={vertical} story={story} vertical={vertical} resetSignal={resetSignal} requestedId={requested} onSelect={pickScenario} onRun={setLastRun} />}
              {tab === "three-lo" && <ThreeLo key={vertical} vertical={vertical} resetSignal={resetSignal} />}
              {tab === "obo" && <OnBehalfOf key={vertical} vertical={vertical} resetSignal={resetSignal} />}
              {tab === "real" && <RealRun info={info} />}
              {tab === "diagram" && <DiagramTab vertical={vertical} resetSignal={resetSignal} run={lastRun} />}
              {tab === "talk" && <TalkTrack talk={story.talkTrack} />}
            </>
          )}
          </ErrorBoundary>
        </div>
      <TalkTrackDialog isOpen={talkOpen} onClose={() => setTalkOpen(false)} talk={talkSteps} />
      <HelpDialog isOpen={helpOpen} onClose={() => setHelpOpen(false)} sections={HELP_SECTIONS} docsUrl="https://github.com/curtismu7/agentcore-pingone-demo-LAB#readme" />
      {notesOpen && <ReleaseNotes version={info?.version || ""} onClose={closeNotes} />}

      </main>
      <ModeModal mode={info ? (info.source === "real" ? "real" : "mock") : null} lines={MODE_LINES} storageKey="apd-mode" />
    </div>
  );
}
