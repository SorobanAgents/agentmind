const assert = require('assert');
const { Keypair, xdr } = require('@stellar/stellar-sdk');
const {
  queryLiveReflex,
  buildPublishReflexOperation,
  runAgentMindCli
} = require('../dist/cli/agentmind-cli.js');
const { SorobanModuleClient, SOROBAN_TESTNET_DEPLOYMENT } = require('../dist/soroban-adapter.js');

async function runTests() {
  console.log('--- Testing AgentMind CLI SorobanModuleClient Integration ---');
  const authorPub = Keypair.random().publicKey();
  const shaHex = 'cd'.repeat(32);

  // Test 1: queryLiveReflex invokes simulateRead('query_reflex', string(topicHash))
  let readCalls = 0;
  const mockClient = {
    async simulateRead(caller, method, ...args) {
      readCalls++;
      assert.strictEqual(caller, authorPub);
      assert.strictEqual(method, 'query_reflex');
      assert.strictEqual(args.length, 1);
      return {
        topic_hash: 'wasm32-auth-mismatch',
        solution_cid: 'ipfs://bafybeireflexfix123',
        upvotes: 4
      };
    },
    buildCallOperation(method, ...args) {
      return new SorobanModuleClient().buildCallOperation(method, ...args);
    }
  };
  const reflex = await queryLiveReflex('wasm32-auth-mismatch', authorPub, mockClient);
  assert.strictEqual(readCalls, 1);
  assert.strictEqual(reflex.upvotes, 4);
  console.log('  ✓ Test 1 Passed: queryLiveReflex calls simulateRead("query_reflex", ...)');

  // Test 2: buildPublishReflexOperation builds valid Soroban XDR operation
  const built = buildPublishReflexOperation(
    authorPub,
    'wasm32-auth-mismatch',
    'HostError(Auth, InvalidAction)',
    'ipfs://bafybeireflexfix123',
    shaHex,
    new SorobanModuleClient()
  );
  assert.strictEqual(built.method, 'publish_reflex');
  assert.strictEqual(built.contractId, SOROBAN_TESTNET_DEPLOYMENT.contractId);
  const parsedOp = xdr.Operation.fromXDR(built.operationXdr, 'base64');
  assert.strictEqual(parsedOp.body().switch().name, 'invokeHostFunction');
  console.log('  ✓ Test 2 Passed: buildPublishReflexOperation produces valid publish_reflex XDR');

  // Test 3: Malformed SHA-256 digest rejected
  assert.throws(
    () => buildPublishReflexOperation(authorPub, 't', 'e', 'cid', 'bad-hex'),
    /64-character hex/
  );
  console.log('  ✓ Test 3 Passed: Invalid SHA-256 hex digest rejected cleanly');

  // Test 4: CLI `query <topic> --live <caller>` and `build-publish` run end-to-end
  await runAgentMindCli(['query', 'wasm32-auth-mismatch', '--live', authorPub], mockClient);
  await runAgentMindCli(
    ['build-publish', authorPub, 'wasm32-auth-mismatch', 'HostError', 'ipfs://cid', shaHex],
    new SorobanModuleClient()
  );
  assert.strictEqual(readCalls, 2);
  console.log('  ✓ Test 4 Passed: CLI live query and build-publish subcommands run cleanly');

  // Test 5: Missing caller on --live throws usage error
  await assert.rejects(
    () => runAgentMindCli(['query', 'wasm32-auth-mismatch', '--live'], mockClient),
    /Usage: agentmind query/
  );
  console.log('  ✓ Test 5 Passed: Missing --live caller argument rejected cleanly');

  console.log('\n🎉 ALL 5 AGENTMIND CLI SOROBAN TESTS PASSED!\n');
}

runTests().catch(err => {
  console.error('Test Failed:', err);
  process.exit(1);
});
