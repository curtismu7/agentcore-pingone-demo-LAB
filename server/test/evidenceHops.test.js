import test from 'node:test';
import assert from 'node:assert/strict';
import { withServer, isolateSharedEnv } from './helpers.js';
import catalog from '../src/vendor/hop-detail/hop-catalog.json' with { type: 'json' };
import { validateHop } from '../src/vendor/hop-detail/hopDetail.mjs';
import { evidenceHopsOf } from '../src/evidenceHops.js';

isolateSharedEnv();

// The Agent run is another view of the engine's three recorded M2M hops, never a new engine.
test('every M2M evaluation adds valid demo-hop/1 evidence for exactly the three recorded hops, preserving the legacy hops', async () => {
  await withServer(async (url) => {
    const scenarios = (await (await fetch(`${url}/api/scenarios`)).json()).scenarios;
    for (const scenario of scenarios) {
      const response = await fetch(`${url}/api/evaluate`, {
        method: 'POST', headers: { 'content-type': 'application/json', origin: url }, body: JSON.stringify({ scenario: scenario.id }),
      });
      assert.equal(response.status, 200, scenario.id);
      const run = await response.json();
      assert.equal(run.hops.length, 3, scenario.id);
      assert.equal(run.evidenceHops.length, 3, scenario.id);
      assert.deepEqual(run.evidenceHops.map((hop) => hop.n), [1, 2, 3]);
      assert.deepEqual(run.evidenceHops.map((hop) => hop.from), ['agent', 'gateway', 'authorize']);
      assert.deepEqual(run.evidenceHops.map((hop) => hop.to), ['gateway', 'authorize', 'gateway']);
      for (const [index, hop] of run.evidenceHops.entries()) {
        assert.deepEqual(validateHop(hop, catalog, { tokens: 'raw' }), [], `${scenario.id}, hop ${hop.n}`);
        assert.equal(hop.mock, true);
        // Every recorded step ran; only the decision/enforcement hop carries the final denial.
        assert.equal(hop.verdict, index === 2 && scenario.expected === 'deny' ? 'deny' : 'ok');
        assert.equal(hop.traceparent, run.hops[index].traceparent);
        assert.equal(hop.request, run.hops[index].request);
        assert.equal(hop.response, run.hops[index].response);
        assert.ok(!/^(GET|POST|PUT|PATCH|DELETE)\b|^[a-z]+\/[a-z]|\w\(|[a-z]_[a-z]/i.test(hop.title), hop.title);
      }
      assert.equal(run.evidenceHops[2].decision.outcome, scenario.expected === 'allow' ? 'PERMIT' : 'DENY');
      for (const [index, hop] of run.evidenceHops.entries()) {
        // These are this lab's three in-process hops, not the catalog's live gateway/PDP lessons.
        assert.equal(hop.spec.none, true);
        assert.match(hop.spec.why, /lab|mock|in-process|recorded/i);
        assert.ok(!/signature|audience|expiry|introspect|XACML|RFC 6750|RFC 9068/i.test(JSON.stringify(hop.spec)), `${scenario.id}, hop ${index + 1} overclaims external checks`);
        const catalogFacts = new Set(Object.values(catalog.kinds).flatMap((entry) => entry.fact ? [entry.fact] : []));
        assert.ok(!catalogFacts.has(hop.fact), `${scenario.id}, hop ${index + 1} must use the lab's recorded in-process fact, not a live-gateway catalog fact`);
      }
    }
  });
});

test('a denied recorded trace does not announce that the run stopped before its policy step', () => {
  const legacy = [
    { n: 1, from: 'agent', to: 'app', label: 'Agent calls the P1 Privilege Agent App', request: 'first', response: 'recorded' },
    { n: 2, from: 'app', to: 'rule', label: 'App flattens claims and asks the rule', request: 'second', response: 'recorded' },
    { n: 3, from: 'rule', to: 'app', label: 'Rule answers allow or deny', request: 'third', response: 'recorded' },
  ];
  const hops = evidenceHopsOf(legacy, { decision: 'deny', reasons: ['parent_not_object'] });
  assert.deepEqual(hops.map((hop) => hop.verdict), ['ok', 'ok', 'deny']);
  assert.equal(hops[0].decision, undefined);
  assert.equal(hops[1].decision, undefined);
  assert.match(hops[0].spec.why, /eventual reply recorded for the whole run/);
  assert.deepEqual(hops[2].decision.reasons, ['parent_not_object']);
});
