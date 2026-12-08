#!/usr/bin/env node

import { nativeToScVal } from '@stellar/stellar-sdk';
import { SynapticReflexGraph } from '../engine/reflex-graph';
import { SorobanModuleClient, SOROBAN_TESTNET_DEPLOYMENT } from '../soroban-adapter';

export interface MindSorobanClientLike {
  simulateRead<T = unknown>(callerPublicKey: string, method: string, ...args: any[]): Promise<T>;
  buildCallOperation(method: string, ...args: any[]): { toXDR(format: 'base64'): string };
}

export async function queryLiveReflex(
  topicHash: string,
  callerPubkey: string,
  client: MindSorobanClientLike = new SorobanModuleClient()
): Promise<unknown> {
  return client.simulateRead(
    callerPubkey,
    'query_reflex',
    nativeToScVal(topicHash, { type: 'string' })
  );
}

export function buildPublishReflexOperation(
  authorPubkey: string,
  topicHash: string,
  errorPattern: string,
  solutionCid: string,
  solutionSha256Hex: string,
  client: MindSorobanClientLike = new SorobanModuleClient()
): { method: string; contractId: string; topicHash: string; operationXdr: string } {
  const cleanHex = solutionSha256Hex.replace(/^0x/i, '');
  if (!/^[0-9a-fA-F]{64}$/.test(cleanHex)) {
    throw new Error('solutionSha256Hex must be a 64-character hex string (32 bytes)');
  }
  const op = client.buildCallOperation(
    'publish_reflex',
    SorobanModuleClient.address(authorPubkey),
    nativeToScVal(topicHash, { type: 'string' }),
    nativeToScVal(errorPattern, { type: 'string' }),
    nativeToScVal(solutionCid, { type: 'string' }),
    nativeToScVal(Buffer.from(cleanHex, 'hex'), { type: 'bytes' })
  );
  return {
    method: 'publish_reflex',
    contractId: SOROBAN_TESTNET_DEPLOYMENT.contractId,
    topicHash,
    operationXdr: op.toXDR('base64'),
  };
}

export async function runAgentMindCli(
  args: string[],
  client: MindSorobanClientLike = new SorobanModuleClient()
): Promise<void> {
  const command = args[0] || 'query';
  const graph = new SynapticReflexGraph();

  if (command === 'query') {
    const topicOrText = args[1] || 'Soroban ledger sequence timeout 504';
    const liveFlagIndex = args.indexOf('--live');
    if (liveFlagIndex !== -1) {
      const callerPubkey = args[liveFlagIndex + 1];
      if (!callerPubkey) {
        throw new Error('Usage: agentmind query <topicHash> --live <callerPubkey>');
      }
      const live = await queryLiveReflex(topicOrText, callerPubkey, client);
      console.log(JSON.stringify(live ?? { topicHash: topicOrText, found: false }, (_k, v) => (typeof v === 'bigint' ? v.toString() : v), 2));
      return;
    }

    console.log(`\n🧠 AGENTMIND: QUERYING COLLECTIVE SYNAPTIC REFLEX GRAPH...`);
    console.log(`Error Pattern: "${topicOrText}"\n`);

    const match = graph.query({ errorString: topicOrText });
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
    return;
  }

  if (command === 'build-publish') {
    const [authorPubkey, topicHash, errorPattern, solutionCid, sha256Hex] = args.slice(1);
    if (!authorPubkey || !topicHash || !errorPattern || !solutionCid || !sha256Hex) {
      throw new Error('Usage: agentmind build-publish <authorPubkey> <topicHash> <errorPattern> <solutionCid> <sha256Hex>');
    }
    const built = buildPublishReflexOperation(authorPubkey, topicHash, errorPattern, solutionCid, sha256Hex, client);
    console.log(JSON.stringify(built, null, 2));
    return;
  }

  if (command === 'list') {
    console.log(`\n🧠 ALL REGISTERED SYNAPTIC REFLEXES (HIVE MEMORY):\n`);
    for (const r of graph.getAllReflexes()) {
      console.log(`- [${r.topicHash}] ${r.errorPattern.substring(0, 50)}... (👍 ${r.upvotes})`);
    }
  }
}

if (require.main === module) {
  runAgentMindCli(process.argv.slice(2)).catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
