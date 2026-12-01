import {
  Contract,
  Networks,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";

export const SOROBAN_TESTNET_DEPLOYMENT = {
  repo: "agentmind",
  network: "Stellar Testnet",
  rpcUrl: "https://soroban-testnet.stellar.org",
  networkPassphrase: Networks.TESTNET,
  contractId: "CAZRS5QLN4JXPGUQAYZ7AXC5QH7AIZZMOTF2YZ7ZP6XM2FC6B2WTK656",
  tokenAddress: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
  wasmHashHex: "b5a87807795bc074a6f94402313c0388c9fb6cde3b64904756b447bac242c3a7",
  explorerUrl: "https://stellar.expert/explorer/testnet/contract/CAZRS5QLN4JXPGUQAYZ7AXC5QH7AIZZMOTF2YZ7ZP6XM2FC6B2WTK656",
  verifiedTxs: {
  "initTx": "40787021d7f9f2e264f5c0b9038b7b7ce4fee07ac2a0a54d115e41e4bf6f20c4",
  "publishReflexTx": "0a96138f780e1f3eaf6e5e4445769fd3f1dcaaaa5231fb5c38b618758181bcc3",
  "upvoteRoyaltyTx": "2a3a5b45a7f53c326d66da9da86b14d40d5e7057bad686ae45011d1494b70aaa"
},
} as const;

export class SorobanModuleClient {
  public readonly server: rpc.Server;
  public readonly contract: Contract;
  public readonly networkPassphrase: string;

  constructor(
    contractId: string = SOROBAN_TESTNET_DEPLOYMENT.contractId,
    rpcUrl: string = SOROBAN_TESTNET_DEPLOYMENT.rpcUrl,
    networkPassphrase: string = SOROBAN_TESTNET_DEPLOYMENT.networkPassphrase
  ) {
    this.server = new rpc.Server(rpcUrl);
    this.contract = new Contract(contractId);
    this.networkPassphrase = networkPassphrase;
  }

  public buildCallOperation(method: string, ...args: xdr.ScVal[]): xdr.Operation {
    return this.contract.call(method, ...args);
  }

  public async simulateRead<T = unknown>(
    callerPublicKey: string,
    method: string,
    ...args: xdr.ScVal[]
  ): Promise<T> {
    const account = await this.server.getAccount(callerPublicKey);
    const tx = new TransactionBuilder(account, {
      fee: "100000",
      networkPassphrase: this.networkPassphrase,
    })
      .addOperation(this.contract.call(method, ...args))
      .setTimeout(30)
      .build();

    const sim = await this.server.simulateTransaction(tx);
    if (rpc.Api.isSimulationError(sim)) {
      throw new Error(`Soroban simulation failed for ${method}: ${sim.error}`);
    }
    const retval = sim.result?.retval;
    return (retval ? scValToNative(retval) : undefined) as T;
  }

  public static address(addr: string): xdr.ScVal {
    return nativeToScVal(addr, { type: "address" });
  }
}
