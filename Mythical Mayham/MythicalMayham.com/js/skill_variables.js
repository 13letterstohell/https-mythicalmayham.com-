// skill_variables.js

/**
 * Build the variables object used for skill descriptions.
 * 
 * @param {object} src      The skill data object (e.g. from AJAX or tooltip data).
 * @param {object} overrides Optional overrides (e.g. custom cs_skill_level).
 */
function buildSkillVariables(src, overrides = {}) {
  const vars = {
    attack_flat_increase: src.attack_flat_increase,
    attack_flat_increase_delta: src.attack_flat_increase_delta,

    attack_mult_increase: src.attack_mult_increase,
    attack_mult_increase_delta: src.attack_mult_increase_delta,

    attack_mult_by_energy_increase: src.attack_mult_by_energy_increase,
    attack_mult_by_energy_increase_delta: src.attack_mult_by_energy_increase_delta,

    attack_mult_by_vitality_increase: src.attack_mult_by_vitality_increase,
    attack_mult_by_vitality_increase_delta: src.attack_mult_by_vitality_increase_delta,

    attack_mult_by_incoming_damage_increase: src.attack_mult_by_incoming_damage_increase,
    attack_mult_by_incoming_damage_increase_delta: src.attack_mult_by_incoming_damage_increase_delta,

    core_damage_reversal: src.core_damage_reversal,
    core_damage_reversal_delta: src.core_damage_reversal_delta,
    
    all_damage_reversal: src.all_damage_reversal,
    all_damage_reversal_delta: src.all_damage_reversal_delta,

    attack_mult_by_opponent_catnip: src.attack_mult_by_opponent_catnip,
    attack_mult_by_opponent_catnip_delta: src.attack_mult_by_opponent_catnip_delta,

    damage_cap_by_attack_mult: src.damage_cap_by_attack_mult,
    damage_cap_by_attack_mult_delta: src.damage_cap_by_attack_mult_delta,

    defense_flat_increase: src.defense_flat_increase,
    defense_flat_increase_delta: src.defense_flat_increase_delta,

    defense_mult_increase: src.defense_mult_increase,
    defense_mult_increase_delta: src.defense_mult_increase_delta,

    defense_mult_decrease: src.defense_mult_decrease,
    defense_mult_decrease_delta: src.defense_mult_decrease_delta,

    evade_incoming_mult: src.evade_incoming_mult,
    evade_incoming_mult_delta: src.evade_incoming_mult_delta,

    dodge: src.dodge,
    dodge_delta: src.dodge_delta,

    reflection: src.reflection,
    reflection_delta: src.reflection_delta,

    missing_health_mult_as_attack: src.missing_health_mult_as_attack,
    missing_health_mult_as_attack_delta: src.missing_health_mult_as_attack_delta,

    vitality_mult_self_drain: src.vitality_mult_self_drain,
    vitality_mult_self_drain_delta: src.vitality_mult_self_drain_delta,

    vitality_mult_opponent_drain: src.vitality_mult_opponent_drain,
    vitality_mult_opponent_drain_delta: src.vitality_mult_opponent_drain_delta,

    vitality_flat_restore: src.vitality_flat_restore,
    vitality_flat_restore_delta: src.vitality_flat_restore_delta,

    vitality_mult_restore: src.vitality_mult_restore,
    vitality_mult_restore_delta: src.vitality_mult_restore_delta,

    vitality_mult_restore_self_drain: src.vitality_mult_restore_self_drain,
    vitality_mult_restore_self_drain_delta: src.vitality_mult_restore_self_drain_delta,

    vitality_mult_steal: src.vitality_mult_steal,
    vitality_mult_steal_delta: src.vitality_mult_steal_delta,

    stasis: src.stasis,
    stasis_delta: src.stasis_delta,

    antistasis_opponent: src.antistasis_opponent,
    antistasis_opponent_delta: src.antistasis_opponent_delta,

    catnip_per_damage: src.catnip_per_damage,
    catnip_per_damage_delta: src.catnip_per_damage_delta,

    catnip_mult_steal: src.catnip_mult_steal,
    catnip_mult_steal_delta: src.catnip_mult_steal_delta,

    catnip_mult_steal_always: src.catnip_mult_steal_always,
    catnip_mult_steal_always_delta: src.catnip_mult_steal_always_delta,

    catnip_burn_per_damage : src.catnip_burn_per_damage,
    catnip_burn_per_damage_delta : src.catnip_burn_per_damage_delta,

    catnip_burn_mult : src.catnip_burn_mult,
    catnip_burn_mult_delta : src.catnip_burn_mult_delta,

    energy_flat_drain : src.energy_flat_drain,
    energy_flat_drain_delta : src.energy_flat_drain_delta,

    energy_mult_drain : src.energy_mult_drain,
    energy_mult_drain_delta : src.energy_mult_drain_delta,

    energy_mult_drain_always : src.energy_mult_drain_always,
    energy_mult_drain_always_delta : src.energy_mult_drain_always_delta,

    special_attack_chance_gain : src.special_attack_chance_gain,
    special_attack_chance_gain_delta : src.special_attack_chance_gain_delta,

    special_attack_flat_gain : src.special_attack_flat_gain,
    special_attack_flat_gain_delta : src.special_attack_flat_gain_delta,
	
    special_defense_chance_gain : src.special_defense_chance_gain,
    special_defense_chance_gain_delta : src.special_defense_chance_gain_delta,
	
    special_defense_flat_gain : src.special_defense_flat_gain,
    special_defense_flat_gain_delta : src.special_defense_flat_gain_delta,

    exp_mult: src.exp_mult,
    exp_mult_delta: src.exp_mult_delta,

    // Default skill level; can be overridden per use-site
    cs_skill_level: src.skill_level || 0,
  };

  // Allow callers to override / extend specific values (e.g. cs_skill_level)
  return Object.assign(vars, overrides);
}