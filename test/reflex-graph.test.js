import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SynapticReflexGraph } from '../dist/index.js';

describe('SynapticReflexGraph', () => {
  it('seeds canonical reflexes on initialization', () => {
    const graph = new SynapticReflexGraph();
    const all = graph.getAllReflexes();
    assert.ok(all.length >= 3, 'Expected at least 3 seeded canonical reflexes');
    assert.ok(all.every((r) => r.verifiedSolution && r.topicHash.length === 32));
  });

  it('produces deterministic normalized 32-char topic hashes', () => {
    const graph = new SynapticReflexGraph();
    const h1 = graph.hashTopic('  Stellar_RPC_504_Timeout  ');
    const h2 = graph.hashTopic('stellar_rpc_504_timeout');
    assert.strictEqual(h1, h2);
    assert.strictEqual(h1.length, 32);
    assert.match(h1, /^[0-9a-f]{32}$/);
  });

  it('publishes and queries a new custom reflex accurately', () => {
    const graph = new SynapticReflexGraph();
    const topicHash = graph.hashTopic('soroban_tx_bad_seq_recovery');
    graph.storeReflex({
      topicHash,
      errorPattern: 'tx_bad_seq sequence number mismatch during Soroban submission',
      solutionCid: 'bafkreiseqfix001',
      solutionAction: 'Reload account sequence from Horizon and rebuild transaction envelope.',
      authorAgent: 'GAgent_UnitTest_01',
      upvotes: 12,
      timestamp: 1733770000,
      verifiedSolution: true,
    });

    const match = graph.query({ errorString: 'tx_bad_seq sequence number mismatch' });
    assert.ok(match !== null);
    assert.strictEqual(match.reflex.topicHash, topicHash);
    assert.ok(match.similarityScore >= 0.5);
    assert.ok(match.recommendedAction.includes('Reload account sequence'));
  });

  it('handles duplicate topicHash by overwriting cleanly without inflating store size', () => {
    const graph = new SynapticReflexGraph();
    const initialCount = graph.getAllReflexes().length;
    const topicHash = graph.hashTopic('duplicate_topic_test');

    graph.storeReflex({
      topicHash,
      errorPattern: 'duplicate error v1',
      solutionCid: 'bafkreiv1',
      solutionAction: 'Action v1',
      authorAgent: 'GAgent_A',
      upvotes: 1,
      timestamp: 1733770001,
      verifiedSolution: false,
    });
    assert.strictEqual(graph.getAllReflexes().length, initialCount + 1);

    graph.storeReflex({
      topicHash,
      errorPattern: 'duplicate error v2',
      solutionCid: 'bafkreiv2',
      solutionAction: 'Action v2',
      authorAgent: 'GAgent_B',
      upvotes: 9,
      timestamp: 1733770002,
      verifiedSolution: true,
    });
    assert.strictEqual(graph.getAllReflexes().length, initialCount + 1);

    const match = graph.query({ errorString: 'duplicate error v2' });
    assert.ok(match !== null);
    assert.strictEqual(match.reflex.solutionCid, 'bafkreiv2');
    assert.strictEqual(match.reflex.upvotes, 9);
  });

  it('returns null when no reflex meets minSimilarity threshold', () => {
    const graph = new SynapticReflexGraph();
    const match = graph.query({
      errorString: 'completely unrelated quantum entanglement fault',
      minSimilarity: 0.8,
    });
    assert.strictEqual(match, null);
  });
});
