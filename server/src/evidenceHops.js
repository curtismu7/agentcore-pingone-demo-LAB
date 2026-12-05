// Map the existing M2M trace to demo-hop/1 for the shared evidence views. Every title comes from the engine's own
// trace label; actors become the canonical Agent / Gateway / Authorize lanes. No 3LO, OBO or illustrative diagram
// step enters this mapper because those models do not record the same request/response hops.
import { enrichHop } from './vendor/hop-detail/hopDetail.mjs';
import catalog from './vendor/hop-detail/hop-catalog.json' with { type: 'json' };

const KIND = ['gateway-check', 'policy-check', 'verdict'];
const ACTOR = { app: 'gateway', rule: 'authorize' };
// Lab-owned text for these three recorded, in-process M2M steps. Do not attach the catalog's live-gateway/PDP lessons:
// this engine neither validates a JWT nor calls an external policy engine.
const SPEC = [
  { fact: 'mock credential handed to the mocked Agent App', none: true, why: "The lab's recorded in-process mock trace submits a supplied mock credential to the mocked Agent App. No live gateway validates it. The earlier hop's response carries the eventual reply recorded for the whole run, not a new decision at this hop.", failure: 'Reading this recorded hand-off as proof that a live gateway accepted the caller.' },
  { fact: 'mock claims compared in process', none: true, why: 'The lab flattens mock token claims and compares client_id and act.sub in process.', failure: 'Mistaking this bounded model for a live policy-engine decision.' },
  { fact: 'mock decision recorded', none: true, why: "The mock rule returns the decision shown in this run's final recorded hop.", failure: 'Treating this modelled outcome as an observed tenant or AWS rejection.' },
];

export function evidenceHopsOf(hops, { decision, reasons = [], mode = 'mock' } = {}) {
  return hops.map((hop, index) => {
    const isDecision = index === hops.length - 1;
    // All three engine steps ran; the deny belongs to the final decision/enforcement point, not the earlier hand-offs.
    const verdict = isDecision && decision === 'deny' ? 'deny' : 'ok';
    const plainTitle = hop.label;
    const enriched = enrichHop({
      n: hop.n,
      kind: KIND[index] || 'verdict',
      title: hop.label,
      label: hop.label,
      from: ACTOR[hop.from] || hop.from,
      to: ACTOR[hop.to] || hop.to,
      verdict,
      mock: mode === 'mock',
      traceparent: hop.traceparent,
      request: { text: hop.request },
      response: hop.response,
    }, catalog, isDecision ? {
      decision: { outcome: decision === 'allow' ? 'PERMIT' : 'DENY', by: 'Registered agent only (mock)', reasons },
    } : {}, { tokens: mode === 'mock' ? 'raw' : 'redact' });
    // enrichHop replaces title with its catalog title; the standard requires the lab's plain title afterwards.
    enriched.title = plainTitle;
    const { fact, ...spec } = SPEC[index] || SPEC[SPEC.length - 1];
    enriched.fact = fact;
    enriched.spec = spec;
    // The masker deliberately leaves the old string request/response panes opaque. Keep the same recorded text in
    // demo-hop/1; wrapping it as { text } would catch and erase the placeholder Authorization line before display.
    enriched.request = hop.request;
    return enriched;
  });
}
