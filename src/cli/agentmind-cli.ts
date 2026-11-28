#!/usr/bin/env node

import { SynapticReflexGraph } from '../engine/reflex-graph.js';

async function main() {
  const args = process.argv.slice(2);
  const command = args[0] || 'query';
  const queryText = args[1] || 'Soroban ledger sequence timeout 504';

  const graph = new SynapticReflexGraph();

  if (command === 'query') {
    console.log(`\n🧠 AGENTMIND: QUERYING COLLECTIVE SYNAPTIC REFLEX GRAPH...`);
    console.log(`Error Pattern: "${queryText}"\n`);

    const match = graph.query({ errorString: queryText });
    if (match) {
      console.log(`✨ HIVE MEMORY HIT! (Similarity: ${(match.similarityScore * 100).toFixed(0)}%)`);
      console.log(`Topic Hash:     ${match.reflex.topicHash}`);
      console.log(`Known Pattern:  ${match.reflex.errorPattern}`);
      console.log(`Solution CID:   ${match.reflex.solutionCid}`);
      console.log(`Recommended:    💡 ${match.recommendedAction}`);
      console.log(`Author Agent:   ${match.reflex.authorAgent}`);
      console.log(`Reputation:     👍 ${match.reflex.upvotes} Upvotes on Stellar Soroban`);
    } else {
      console.log(`No existing reflex found. Agent should investigate and publish new reflex.`);
    }
  } else if (command === 'list') {
    console.log(`\n🧠 ALL REGISTERED SYNAPTIC REFLEXES (HIVE MEMORY):\n`);
    for (const r of graph.getAllReflexes()) {
      console.log(`- [${r.topicHash}] ${r.errorPattern.substring(0, 50)}... (👍 ${r.upvotes})`);
    }
  }
}

main();
