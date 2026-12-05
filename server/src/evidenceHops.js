// Map the existing M2M trace to demo-hop/1 for the shared evidence views. Every title comes from the engine's own
// trace label; actors become the canonical Agent / Gateway / Authorize lanes. No 3LO, OBO or illustrative diagram
// step enters this mapper because those models do not record the same request/response hops.
import { enrichHop } from './vendor/hop-detail/hopDetail.mjs';
import catalog from './vendor/hop-detail/hop-catalog.json' with { type: 'json' };

const KIND = ['gateway-check', 'policy-check', 'verdict'];
const ACTOR = { app: 'gateway', rule: 'authorize' };

export function evidenceHopsOf(hops, { decision, reasons = [], mode = 'mock' } = {}) {
  return hops.map((hop, index) => {
    const verdict = decision === 'allow' ? 'ok' : 'deny';
    const isDecision = index === hops.length - 1;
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
    // The masker deliberately leaves the old string request/response panes opaque. Keep the same recorded text in
    // demo-hop/1; wrapping it as { text } would catch and erase the placeholder Authorization line before display.
    enriched.request = hop.request;
    return enriched;
  });
}
