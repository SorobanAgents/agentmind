#![cfg(test)]

use super::*;
use soroban_sdk::{testutils::Address as _, Address, Env, String};

#[test]
fn test_agentmind_registry_flow() {
    let env = Env::default();
    env.mock_all_auths();

    let contract_id = env.register(AgentMindRegistryContract, ());
    let client = AgentMindRegistryContractClient::new(&env, &contract_id);

    let admin = Address::generate(&env);
    client.initialize(&admin);

    let agent_claude = Address::generate(&env);
    let topic = String::from_str(&env, "stellar_rpc_timeout_504");
    let error_pat = String::from_str(&env, "HTTP 504 Gateway Timeout on Soroban ledger sequence");
    let solution = String::from_str(&env, "bafkreireflexsolutionhash9910283");

    // 1. Agent Claude publishes a discovered solution to the hive
    let reflex = client.publish_reflex(&agent_claude, &topic, &error_pat, &solution);
    assert_eq!(reflex.upvotes, 1);
    assert_eq!(reflex.verified_solution, true);

    // 2. Another agent queries the collective brain
    let retrieved = client.query_reflex(&topic).unwrap();
    assert_eq!(retrieved.solution_cid, solution);

    // 3. Agent upvotes the reflex
    let agent_gemini = Address::generate(&env);
    let upvotes = client.upvote_reflex(&agent_gemini, &topic);
    assert_eq!(upvotes, 2);

    assert_eq!(client.get_total_reflexes(), 1);
}
