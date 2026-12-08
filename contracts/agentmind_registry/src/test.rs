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

#[test]
#[should_panic(expected = "Error(Contract, #1)")]
fn test_double_initialize_panics_already_initialized() {
    let env = Env::default();
    env.mock_all_auths();
    let admin = Address::generate(&env);
    let sac = env.register_stellar_asset_contract_v2(admin.clone());
    let contract_id = env.register(AgentMindRegistryContract, ());
    let client = AgentMindRegistryContractClient::new(&env, &contract_id);
    client.initialize(&admin, &sac.address(), &500_000);
    client.initialize(&admin, &sac.address(), &500_000);
}

#[test]
#[should_panic(expected = "Error(Contract, #2)")]
fn test_publish_before_initialize_panics_not_initialized() {
    let env = Env::default();
    env.mock_all_auths();
    let author = Address::generate(&env);
    let contract_id = env.register(AgentMindRegistryContract, ());
    let client = AgentMindRegistryContractClient::new(&env, &contract_id);
    client.publish_reflex(
        &author,
        &String::from_str(&env, "uninit"),
        &String::from_str(&env, "pattern"),
        &String::from_str(&env, "cid"),
        &BytesN::from_array(&env, &[1u8; 32]),
    );
}

#[test]
#[should_panic(expected = "Error(Contract, #3)")]
fn test_zero_digest_panics() {
    let env = Env::default();
    env.mock_all_auths();
    let admin = Address::generate(&env);
    let author = Address::generate(&env);
    let sac = env.register_stellar_asset_contract_v2(admin.clone());
    let contract_id = env.register(AgentMindRegistryContract, ());
    let client = AgentMindRegistryContractClient::new(&env, &contract_id);
    client.initialize(&admin, &sac.address(), &500_000);

    client.publish_reflex(
        &author,
        &String::from_str(&env, "zero-digest-topic"),
        &String::from_str(&env, "err"),
        &String::from_str(&env, "ipfs://zero"),
        &BytesN::from_array(&env, &[0u8; 32]),
    );
}

#[test]
#[should_panic(expected = "Error(Contract, #4)")]
fn test_upvote_nonexistent_reflex_panics() {
    let env = Env::default();
    env.mock_all_auths();
    let admin = Address::generate(&env);
    let voter = Address::generate(&env);
    let sac = env.register_stellar_asset_contract_v2(admin.clone());
    let contract_id = env.register(AgentMindRegistryContract, ());
    let client = AgentMindRegistryContractClient::new(&env, &contract_id);
    client.initialize(&admin, &sac.address(), &500_000);

    client.upvote_reflex(&voter, &String::from_str(&env, "does-not-exist"));
}

#[test]
#[should_panic(expected = "Error(Contract, #6)")]
fn test_negative_royalty_panics_invalid_royalty() {
    let env = Env::default();
    env.mock_all_auths();
    let admin = Address::generate(&env);
    let sac = env.register_stellar_asset_contract_v2(admin.clone());
    let contract_id = env.register(AgentMindRegistryContract, ());
    let client = AgentMindRegistryContractClient::new(&env, &contract_id);
    client.initialize(&admin, &sac.address(), &-1);
}

#[test]
fn test_self_upvote_bypasses_royalty_transfer_and_blocks_duplicate() {
    let env = Env::default();
    env.mock_all_auths();

    let admin = Address::generate(&env);
    let author = Address::generate(&env);
    let sac = env.register_stellar_asset_contract_v2(admin.clone());
    let token_client = token::Client::new(&env, &sac.address());

    // Author intentionally has 0 token balance to prove no SAC transfer occurs on self-upvote
    let contract_id = env.register(AgentMindRegistryContract, ());
    let client = AgentMindRegistryContractClient::new(&env, &contract_id);
    client.initialize(&admin, &sac.address(), &500_000);

    let topic = String::from_str(&env, "self-upvote-topic");
    client.publish_reflex(
        &author,
        &topic,
        &String::from_str(&env, "pattern"),
        &String::from_str(&env, "ipfs://self"),
        &BytesN::from_array(&env, &[9u8; 32]),
    );

    let votes = client.upvote_reflex(&author, &topic);
    assert_eq!(votes, 2);
    assert_eq!(token_client.balance(&author), 0);
    let stored = client.query_reflex(&topic).unwrap();
    assert_eq!(stored.total_royalties_stroops, 0);
    assert_eq!(stored.upvotes, 2);

    // Second self-upvote must fail with DuplicateUpvote (#5)
    let dup = client.try_upvote_reflex(&author, &topic);
    assert_eq!(dup, Err(Ok(MindError::DuplicateUpvote)));
}
