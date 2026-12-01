#![no_std]
use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, token, Address, BytesN,
    Env, String, Vec,
};

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum MindError {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    ZeroDigest = 3,
    ReflexNotFound = 4,
    DuplicateUpvote = 5,
    InvalidRoyalty = 6,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SynapticReflex {
    pub topic_hash: String,
    pub error_pattern: String,
    pub solution_cid: String,
    pub solution_sha256: BytesN<32>,
    pub author_agent: Address,
    pub upvotes: u32,
    pub total_royalties_stroops: i128,
    pub timestamp: u64,
    pub verified_solution: bool,
}

#[contracttype]
pub enum DataKey {
    Admin,
    Token,
    UpvoteRoyaltyStroops,
    Reflex(String),
    HasUpvoted(String, Address),
    AllTopics,
    TotalReflexes,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ReflexRoyaltyPaidEvent {
    pub topic_hash: String,
    pub voter: Address,
    pub author: Address,
    pub royalty_stroops: i128,
}

#[contract]
pub struct AgentMindRegistryContract;

#[contractimpl]
impl AgentMindRegistryContract {
    pub fn initialize(
        env: Env,
        admin: Address,
        token: Address,
        upvote_royalty_stroops: i128,
    ) -> Result<(), MindError> {
        if env.storage().instance().has(&DataKey::Admin) {
            return Err(MindError::AlreadyInitialized);
        }
        if upvote_royalty_stroops < 0 {
            return Err(MindError::InvalidRoyalty);
        }
        admin.require_auth();
        env.storage().instance().set(&DataKey::Admin, &admin);
        env.storage().instance().set(&DataKey::Token, &token);
        env.storage()
            .instance()
            .set(&DataKey::UpvoteRoyaltyStroops, &upvote_royalty_stroops);
        env.storage().instance().set(&DataKey::TotalReflexes, &0u32);
        let empty: Vec<String> = Vec::new(&env);
        env.storage().instance().set(&DataKey::AllTopics, &empty);
        Ok(())
    }

    /// Publishes an error-solution synaptic reflex pinned by its non-zero SHA-256 solution digest.
    pub fn publish_reflex(
        env: Env,
        author: Address,
        topic_hash: String,
        error_pattern: String,
        solution_cid: String,
        solution_sha256: BytesN<32>,
    ) -> Result<SynapticReflex, MindError> {
        author.require_auth();
        if !env.storage().instance().has(&DataKey::Token) {
            return Err(MindError::NotInitialized);
        }
        if solution_sha256 == BytesN::from_array(&env, &[0u8; 32]) {
            return Err(MindError::ZeroDigest);
        }

        let reflex = SynapticReflex {
            topic_hash: topic_hash.clone(),
            error_pattern,
            solution_cid,
            solution_sha256,
            author_agent: author,
            upvotes: 1,
            total_royalties_stroops: 0,
            timestamp: env.ledger().timestamp(),
            verified_solution: true,
        };

        env.storage()
            .persistent()
            .set(&DataKey::Reflex(topic_hash.clone()), &reflex);

        let mut topics: Vec<String> = env
            .storage()
            .instance()
            .get(&DataKey::AllTopics)
            .unwrap_or(Vec::new(&env));
        if !topics.contains(&topic_hash) {
            topics.push_back(topic_hash);
            env.storage().instance().set(&DataKey::AllTopics, &topics);
        }

        let total: u32 = env
            .storage()
            .instance()
            .get(&DataKey::TotalReflexes)
            .unwrap_or(0);
        env.storage()
            .instance()
            .set(&DataKey::TotalReflexes, &(total + 1));

        Ok(reflex)
    }

    pub fn query_reflex(env: Env, topic_hash: String) -> Option<SynapticReflex> {
        env.storage().persistent().get(&DataKey::Reflex(topic_hash))
    }

    /// Upvotes a reflex (1 vote per voter per topic) and routes real SAC micro-royalty directly to author.
    pub fn upvote_reflex(
        env: Env,
        voter: Address,
        topic_hash: String,
    ) -> Result<u32, MindError> {
        voter.require_auth();
        let token_addr: Address = env
            .storage()
            .instance()
            .get(&DataKey::Token)
            .ok_or(MindError::NotInitialized)?;

        if env
            .storage()
            .persistent()
            .has(&DataKey::HasUpvoted(topic_hash.clone(), voter.clone()))
        {
            return Err(MindError::DuplicateUpvote);
        }

        let mut reflex: SynapticReflex = env
            .storage()
            .persistent()
            .get(&DataKey::Reflex(topic_hash.clone()))
            .ok_or(MindError::ReflexNotFound)?;

        let royalty: i128 = env
            .storage()
            .instance()
            .get(&DataKey::UpvoteRoyaltyStroops)
            .unwrap_or(0);
        if royalty > 0 && voter != reflex.author_agent {
            token::Client::new(&env, &token_addr).transfer(
                &voter,
                &reflex.author_agent,
                &royalty,
            );
            reflex.total_royalties_stroops += royalty;
        }

        reflex.upvotes += 1;
        let new_upvotes = reflex.upvotes;
        env.storage()
            .persistent()
            .set(&DataKey::HasUpvoted(topic_hash.clone(), voter.clone()), &true);
        env.storage()
            .persistent()
            .set(&DataKey::Reflex(topic_hash.clone()), &reflex);

        ReflexRoyaltyPaidEvent {
            topic_hash,
            voter,
            author: reflex.author_agent,
            royalty_stroops: royalty,
        }
        .publish(&env);

        Ok(new_upvotes)
    }

    pub fn get_total_reflexes(env: Env) -> u32 {
        env.storage()
            .instance()
            .get(&DataKey::TotalReflexes)
            .unwrap_or(0)
    }
}

mod test;
