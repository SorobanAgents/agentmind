export interface SynapticReflex {
  topicHash: string;
  errorPattern: string;
  solutionCid: string;
  solutionAction: string;
  authorAgent: string;
  upvotes: number;
  timestamp: number;
  verifiedSolution: boolean;
  sorobanContractId?: string;
  sorobanTxHash?: string;
}

export interface ReflexQuery {
  errorString: string;
  minSimilarity?: number; // 0.0 - 1.0
}

export interface ReflexMatch {
  reflex: SynapticReflex;
  similarityScore: number;
  recommendedAction: string;
  sourceNetwork: string;
}
