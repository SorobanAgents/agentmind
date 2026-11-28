#![no_std]
use soroban_sdk::{
    contract, contractimpl, contracttype, symbol_short, Address, Env, String, Vec,
};

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SynapticReflex {
    pub topic_hash: String,
    pub error_pattern: String,
    pub solution_cid: String,
    pub author_agent: Address,
    pub upvotes: u32,
    pub timestamp: u64,
    pub verified_solution: bool,
}

#[contracttype]
pub enum DataKey {
    Admin,
    Reflex(String),
    AllTopics,
    TotalReflexes,
}

#[contract]
pub struct AgentMindRegistryContract;

#[contractimpl]
impl AgentMindRegistryContract {
    pub fn initialize(env: Env, admin: Address) {
        if env.storage().instance().has(&DataKey::Admin) {
            panic!("Already initialized");
        }
        env.storage().instance().set(&DataKey::Admin, &admin);
        env.storage().instance().set(&DataKey::TotalReflexes, &0u32);
        let empty_list: Vec<String> = Vec::new(&env);
        env.storage().instance().set(&DataKey::AllTopics, &empty_list);
    }

    /// Publish a discovered error-solution reflex pair to the collective memory.
    pub fn publish_reflex(
        env: Env,
        author: Address,
        topic_hash: String,
        error_pattern: String,
        solution_cid: String,
    ) -> SynapticReflex {
        author.require_auth();

        let reflex = SynapticReflex {
            topic_hash: topic_hash.clone(),
            error_pattern,
            solution_cid,
            author_agent: author,
            upvotes: 1,
            timestamp: env.ledger().timestamp(),
            verified_solution: true,
        };

        env.storage().persistent().set(&DataKey::Reflex(topic_hash.clone()), &reflex);

        let mut topics: Vec<String> = env
            .storage()
            .instance()
            .get(&DataKey::AllTopics)
            .unwrap_or(Vec::new(&env));
        
        let mut exists = false;
        for t in topics.iter() {
            if t == topic_hash {
                exists = true;
                break;
            }
        }
        if !exists {
            topics.push_back(topic_hash.clone());
            env.storage().instance().set(&DataKey::AllTopics, &topics);
        }

        let total: u32 = env.storage().instance().get(&DataKey::TotalReflexes).unwrap_or(0);
        env.storage().instance().set(&DataKey::TotalReflexes, &(total + 1));

        env.events().publish(
            (symbol_short!("mind"), symbol_short!("reflex")),
            reflex.clone(),
        );

        reflex
    }

    /// Query the collective reflex solution for an error pattern hash
    pub fn query_reflex(env: Env, topic_hash: String) -> Option<SynapticReflex> {
        env.storage().persistent().get(&DataKey::Reflex(topic_hash))
    }

    /// Upvote a verified working reflex to increase its network reputation
    pub fn upvote_reflex(env: Env, voter: Address, topic_hash: String) -> u32 {
        voter.require_auth();
        let mut reflex: SynapticReflex = match env.storage().persistent().get(&DataKey::Reflex(topic_hash.clone())) {
            Some(r) => r,
            None => panic!("Reflex not found"),
        };

        reflex.upvotes += 1;
        let new_upvotes = reflex.upvotes;
        env.storage().persistent().set(&DataKey::Reflex(topic_hash), &reflex);
        new_upvotes
    }

    pub fn get_total_reflexes(env: Env) -> u32 {
        env.storage().instance().get(&DataKey::TotalReflexes).unwrap_or(0)
    }
}

mod test;
