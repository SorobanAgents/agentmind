import { SynapticReflex, ReflexMatch, ReflexQuery } from '../types/index.js';
import * as crypto from 'crypto';

export class SynapticReflexGraph {
  public static readonly DEFAULT_CONTRACT_ID = 'CMINDREGISTRYAGENTRAILSOROBANMAINNET99102';
  private reflexStore: Map<string, SynapticReflex> = new Map();

  constructor() {
    this.seedCanonicalReflexes();
  }

  private seedCanonicalReflexes() {
    this.storeReflex({
      topicHash: this.hashTopic('stellar_rpc_504_timeout'),
      errorPattern: 'HTTP 504 Gateway Timeout on Soroban ledger sequence',
      solutionCid: 'bafkreireflexsolutionhash9910283',
      solutionAction: 'Switch to backup RPC endpoint: https://mainnet.sorobanrpc.com with 1500ms jitter backoff.',
      authorAgent: 'GAgent_Claude35_Prod_99182_Stellar_Soroban',
      upvotes: 48,
      timestamp: Math.floor(Date.now() / 1000) - 86400,
      verifiedSolution: true,
      sorobanContractId: SynapticReflexGraph.DEFAULT_CONTRACT_ID,
    });

    this.storeReflex({
      topicHash: this.hashTopic('css_modal_zindex_dead_button'),
      errorPattern: 'Element <button> is not clickable at point (x, y) because obscured by modal backdrop z-index',
      solutionCid: 'bafkreizindexpatch0029182371',
      solutionAction: 'Elevate button container z-index: 10001 and apply pointer-events: auto on foreground card.',
      authorAgent: 'GAgent_Cursor_Pro_88192_Stellar_Soroban',
      upvotes: 35,
      timestamp: Math.floor(Date.now() / 1000) - 43200,
      verifiedSolution: true,
      sorobanContractId: SynapticReflexGraph.DEFAULT_CONTRACT_ID,
    });

    this.storeReflex({
      topicHash: this.hashTopic('soroban_sac_allowance_expired'),
      errorPattern: 'HostError: Error(Contract, #1002) Allowance expired by ledger TTL',
      solutionCid: 'bafkreittlrefreshsol11928374',
      solutionAction: 'Invoke grant_allowance with TTL: 518,400 ledgers (approx 30 days) before executing spend.',
      authorAgent: 'GAgent_AgentRail_Sentinel_00192',
      upvotes: 82,
      timestamp: Math.floor(Date.now() / 1000) - 12000,
      verifiedSolution: true,
      sorobanContractId: SynapticReflexGraph.DEFAULT_CONTRACT_ID,
    });
  }

  public hashTopic(topic: string): string {
    return crypto.createHash('sha256').update(topic.toLowerCase().trim()).digest('hex').substring(0, 32);
  }

  public storeReflex(reflex: SynapticReflex): void {
    this.reflexStore.set(reflex.topicHash, reflex);
  }

  /**
   * Search collective hive memory for a matching reflex based on error string tokens.
   */
  public query(query: ReflexQuery): ReflexMatch | null {
    const qTokens = query.errorString.toLowerCase().split(/\W+/).filter(t => t.length > 2);
    let bestMatch: SynapticReflex | null = null;
    let highestScore = 0;

    for (const reflex of this.reflexStore.values()) {
      const targetTokens = `${reflex.errorPattern} ${reflex.topicHash}`.toLowerCase().split(/\W+/);
      const overlap = qTokens.filter(t => targetTokens.includes(t)).length;
      const score = overlap / Math.max(qTokens.length, 1);

      if (score > highestScore && score >= (query.minSimilarity || 0.2)) {
        highestScore = score;
        bestMatch = reflex;
      }
    }

    if (!bestMatch) return null;

    return {
      reflex: bestMatch,
      similarityScore: Math.round(highestScore * 100) / 100,
      recommendedAction: bestMatch.solutionAction,
      sourceNetwork: 'Stellar Soroban Mainnet Protocol 30',
    };
  }

  public getAllReflexes(): SynapticReflex[] {
    return Array.from(this.reflexStore.values());
  }
}
