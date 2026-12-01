#![cfg(test)]

use super::*;
use soroban_sdk::{
    testutils::Address as _,
    token::StellarAssetClient,
    Env, String,
};

#[test]
fn test_reflex_publishing_and_sac_royalty_upvote() {
    let env = Env::default();
    env.mock_all_auths();

    let admin = Address::generate(&env);
    let author = Address::generate(&env);
    let voter = Address::generate(&env);

    let sac = env.register_stellar_asset_contract_v2(admin.clone());
    let sac_admin = StellarAssetClient::new(&env, &sac.address());
    let token_client = token::Client::new(&env, &sac.address());
    sac_admin.mint(&voter, &10_000_000);

    let contract_id = env.register(AgentMindRegistryContract, ());
    let client = AgentMindRegistryContractClient::new(&env, &contract_id);
    client.initialize(&admin, &sac.address(), &500_000);

    let topic = String::from_str(&env, "wasm32-auth-mismatch");
    let reflex = client.publish_reflex(
        &author,
        &topic,
        &String::from_str(&env, "HostError(Auth, InvalidAction)"),
        &String::from_str(&env, "ipfs://bafybeireflexfix123"),
        &BytesN::from_array(&env, &[5u8; 32]),
    );
    assert_eq!(reflex.upvotes, 1);

    let votes = client.upvote_reflex(&voter, &topic);
    assert_eq!(votes, 2);
    assert_eq!(token_client.balance(&author), 500_000);
    assert_eq!(token_client.balance(&voter), 9_500_000);
    assert_eq!(client.query_reflex(&topic).unwrap().total_royalties_stroops, 500_000);
}

#[test]
#[should_panic(expected = "Error(Contract, #5)")]
fn test_duplicate_upvote_blocked() {
    let env = Env::default();
    env.mock_all_auths();

    let admin = Address::generate(&env);
    let author = Address::generate(&env);
    let voter = Address::generate(&env);
    let sac = env.register_stellar_asset_contract_v2(admin.clone());
    StellarAssetClient::new(&env, &sac.address()).mint(&voter, &5_000_000);

    let contract_id = env.register(AgentMindRegistryContract, ());
    let client = AgentMindRegistryContractClient::new(&env, &contract_id);
    client.initialize(&admin, &sac.address(), &500_000);

    let topic = String::from_str(&env, "err-x");
    client.publish_reflex(
        &author,
        &topic,
        &String::from_str(&env, "pattern"),
        &String::from_str(&env, "cid"),
        &BytesN::from_array(&env, &[1u8; 32]),
    );

    client.upvote_reflex(&voter, &topic);
    client.upvote_reflex(&voter, &topic);
}
