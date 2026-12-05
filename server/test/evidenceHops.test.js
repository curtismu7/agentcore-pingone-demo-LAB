import test from 'node:test';
import assert from 'node:assert/strict';
import { withServer, isolateSharedEnv } from './helpers.js';
import catalog from '../src/vendor/hop-detail/hop-catalog.json' with { type: 'json' };
import { validateHop } from '../src/vendor/hop-detail/hopDetail.mjs';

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
        assert.equal(hop.verdict, scenario.expected === 'allow' ? 'ok' : 'deny');
        assert.equal(hop.traceparent, run.hops[index].traceparent);
        assert.equal(hop.request, run.hops[index].request);
        assert.equal(hop.response, run.hops[index].response);
        assert.ok(!/^(GET|POST|PUT|PATCH|DELETE)\b|^[a-z]+\/[a-z]|\w\(|[a-z]_[a-z]/i.test(hop.title), hop.title);
      }
      assert.equal(run.evidenceHops[2].decision.outcome, scenario.expected === 'allow' ? 'PERMIT' : 'DENY');
    }
  });
});
