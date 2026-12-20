// src/systems.js
// Core ARPG math, attributes, modules, shards, phases, contracts, and descent systems for NeonCore v2.0.

const NeonSystems = (() => {
  'use strict';

  const MAX_MODULE_INVENTORY = 36;

  const ATTRIBUTE_DEFS = {
    destructivePower: {
      id: 'destructivePower',
      name: 'Destructive Power',
      desc: 'Amplifies base output and knockback impulse.'
    },
    kineticCadence: {
      id: 'kineticCadence',
      name: 'Kinetic Cadence',
      desc: 'Improves fire cadence, vector speed, and Phase Evasion.'
    },
    structuralVitality: {
      id: 'structuralVitality',
      name: 'Structural Vitality',
      desc: 'Reinforces Max Hull, Barrier capacity, and Attenuation Rating.'
    },
    signalResonance: {
      id: 'signalResonance',
      name: 'Signal Resonance',
      desc: 'Boosts Discovery Multiplier, Critical Frequency, and Matter yield.'
    }
  };

  const ATTRIBUTE_KEYS = Object.keys(ATTRIBUTE_DEFS);

  const MODULE_SLOTS = {
    emitter: 'Pulse Emitter',
    lens: 'Vector Lens',
    shell: 'Aegis Shell',
    relay: 'Singularity Relay'
  };

  const SLOT_KEYS = Object.keys(MODULE_SLOTS);

  const ALL_EQUIPMENT_SLOTS = {
    emitter: 'Pulse Emitter',
    lens: 'Vector Lens',
    shell: 'Aegis Shell',
    relay: 'Singularity Relay',
    auxiliary: 'Auxiliary Core',
    relic: 'Apex Relic'
  };

  const ALL_SLOT_KEYS = Object.keys(ALL_EQUIPMENT_SLOTS);

  const MODULE_QUALITIES = {
    standard: {
      id: 'standard',
      name: 'Standard',
      propCount: 1,
      socketCount: 0,
      color: '#aaddff',
      salvageMatter: 10
    },
    refined: {
      id: 'refined',
      name: 'Refined',
      propCount: 2,
      socketCount: 1,
      color: '#00eeff',
      salvageMatter: 20
    },
    harmonic: {
      id: 'harmonic',
      name: 'Harmonic',
      propCount: 3,
      socketCount: 2,
      color: '#ffd700',
      salvageMatter: 35
    },
    signature: {
      id: 'signature',
      name: 'Signature',
      propCount: 2,
      socketCount: 2,
      color: '#ff6622',
      salvageMatter: 50
    },
    mythic: {
      id: 'mythic',
      name: 'Mythic Relic',
      propCount: 3,
      socketCount: 2,
      color: '#ffcc33',
      salvageMatter: 140
    }
  };

  const MODULE_PROPERTIES = {
    powerOutput: {
      id: 'powerOutput',
      name: 'Power Output',
      min: 0.06,
      max: 0.28,
      decimals: 3,
      isPercent: true,
      statLabel: 'Damage Output'
    },
    fireCadence: {
      id: 'fireCadence',
      name: 'Fire Cadence',
      min: 0.05,
      max: 0.22,
      decimals: 3,
      isPercent: true,
      statLabel: 'Fire Cadence'
    },
    vectorVelocity: {
      id: 'vectorVelocity',
      name: 'Vector Velocity',
      min: 18,
      max: 85,
      decimals: 0,
      isPercent: false,
      statLabel: 'Projectile Speed'
    },
    hullCapacity: {
      id: 'hullCapacity',
      name: 'Hull Capacity',
      min: 18,
      max: 95,
      decimals: 0,
      isPercent: false,
      statLabel: 'Max Hull'
    },
    barrierCapacity: {
      id: 'barrierCapacity',
      name: 'Barrier Capacity',
      min: 16,
      max: 85,
      decimals: 0,
      isPercent: false,
      statLabel: 'Max Barrier'
    },
    attenuationRating: {
      id: 'attenuationRating',
      name: 'Attenuation Rating',
      min: 12,
      max: 65,
      decimals: 0,
      isPercent: false,
      statLabel: 'Attenuation'
    },
    critFrequency: {
      id: 'critFrequency',
      name: 'Critical Frequency',
      min: 0.03,
      max: 0.14,
      decimals: 3,
      isPercent: true,
      statLabel: 'Crit Frequency'
    },
    vitalSiphon: {
      id: 'vitalSiphon',
      name: 'Vital Siphon',
      min: 1,
      max: 4,
      decimals: 0,
      isPercent: false,
      statLabel: 'Hull / Kill'
    },
    signalGain: {
      id: 'signalGain',
      name: 'Signal Gain',
      min: 12,
      max: 45,
      secondaryMin: 0.08,
      secondaryMax: 0.25,
      decimals: 0,
      secondaryDecimals: 3,
      isPercent: false,
      statLabel: 'Pickup Range / Discovery'
    },
    thrusterDrift: {
      id: 'thrusterDrift',
      name: 'Thruster Drift',
      min: 8,
      max: 32,
      decimals: 0,
      isPercent: false,
      statLabel: 'Move Speed'
    }
  };

  const PROPERTY_KEYS = Object.keys(MODULE_PROPERTIES);

  const SLOT_IMPLICITS = {
    emitter: { key: 'damageFlat', values: [3, 6, 11, 18], format: v => `+${v} Base Weapon Damage` },
    lens: { key: 'critMultBonus', values: [0.12, 0.22, 0.35, 0.50], secondaryKey: 'projSpeedFlat', secondaryValues: [18, 34, 52, 75], format: (v, sv) => `+${Math.round(v * 100)}% Crit Dmg, +${sv} Velocity` },
    shell: { key: 'maxHpFlat', values: [20, 42, 72, 110], secondaryKey: 'attenuationFlat', secondaryValues: [8, 15, 24, 36], format: (v, sv) => `+${v} Max Hull, +${sv} Attenuation` },
    relay: { key: 'allElemBonus', values: [0.05, 0.10, 0.16, 0.24], secondaryKey: 'fireCadencePct', secondaryValues: [0.04, 0.07, 0.11, 0.16], format: (v, sv) => `+${Math.round(v * 100)}% Elem Dmg, +${Math.round(sv * 100)}% Cadence` }
  };

  const SLOT_PROPERTY_BIAS = {
    emitter: ['powerOutput', 'fireCadence', 'critFrequency', 'vitalSiphon'],
    lens: ['critFrequency', 'vectorVelocity', 'powerOutput', 'fireCadence'],
    shell: ['hullCapacity', 'barrierCapacity', 'attenuationRating', 'thrusterDrift'],
    relay: ['fireCadence', 'signalGain', 'vitalSiphon', 'barrierCapacity']
  };

  const SYNERGY_AFFIX_DEFS = {
    vs_burning: { id: 'vs_burning', min: 0.25, max: 0.48, decimals: 2, format: v => `+${Math.round(v * 100)}% Dmg vs Burning Targets` },
    vs_chilled: { id: 'vs_chilled', min: 0.25, max: 0.48, decimals: 2, format: v => `+${Math.round(v * 100)}% Dmg vs Chilled or Frozen Targets` },
    vs_tox_shock: { id: 'vs_tox_shock', min: 0.25, max: 0.48, decimals: 2, format: v => `+${Math.round(v * 100)}% Dmg vs Poisoned or Shocked Targets` },
    vs_bleed_holy: { id: 'vs_bleed_holy', min: 0.25, max: 0.48, decimals: 2, format: v => `+${Math.round(v * 100)}% Dmg vs Bleeding or Holy-Marked Targets` },
    vs_petrified_exposed: { id: 'vs_petrified_exposed', min: 0.25, max: 0.48, decimals: 2, format: v => `+${Math.round(v * 100)}% Dmg vs Petrified or Exposed Targets` },
    elite_slayer: { id: 'elite_slayer', min: 0.22, max: 0.42, decimals: 2, format: v => `+${Math.round(v * 100)}% Dmg vs Elites & Bosses` },
    kill_haste: { id: 'kill_haste', min: 0.18, max: 0.28, decimals: 2, format: v => `Kills or Boss Break/8th Hit grant +${Math.round(v * 100)}% Fire Cadence (2.5s)` },
    kinetic_nova: { id: 'kinetic_nova', min: 8, max: 8, decimals: 0, pulseRadius: 95, pulseDamageMult: 0.85, format: () => 'Every 8th Hit releases a 95px Pulse (85% Dmg)' }
  };

  const SYNERGY_AFFIX_KEYS = Object.keys(SYNERGY_AFFIX_DEFS);

  const ATTRIBUTE_MILESTONES = {
    destructivePower: [
      { threshold: 15, key: 'dp15', label: '+15% Dmg vs Elites & Bosses' },
      { threshold: 30, key: 'dp30', label: '+25% Pulse & Blast Radius' },
      { threshold: 50, key: 'dp50', label: 'Ignore 25% Enemy Resist & Shield' }
    ],
    kineticCadence: [
      { threshold: 15, key: 'kc15', label: 'Up to +12% Fire Cadence while Moving' },
      { threshold: 30, key: 'kc30', label: '+30% Speed Burst (1.8s) on Hit Taken' },
      { threshold: 50, key: 'kc50', label: 'Every 5th Shot fires a Bonus Rapid Bolt' }
    ],
    structuralVitality: [
      { threshold: 15, key: 'sv15', label: 'Regenerate 0.5% Max Hull/sec' },
      { threshold: 30, key: 'sv30', label: '+30% Lifesteal & Vital Siphon' },
      { threshold: 50, key: 'sv50', label: 'Save lethal hit once/run at 25% Hull' }
    ],
    signalResonance: [
      { threshold: 15, key: 'sr15', label: '+30% Elemental Status & DoT Duration' },
      { threshold: 30, key: 'sr30', label: 'Crits 18% chance to drop +2 Matter' },
      { threshold: 50, key: 'sr50', label: '+10% Bonus Split, Fork & Ricochet Chance' }
    ]
  };

  const SIGNATURE_CATALOG = {
    sig_fire_core: {
      id: 'sig_fire_core',
      name: 'Pyroclast Core',
      slot: 'emitter',
      bossElement: 'fire',
      positiveText: '+45% Burn Multiplier',
      tradeoffText: '-12% Fire Rate',
      effects: { burnDamageMultBonus: 0.45, fireRateMult: 0.88 }
    },
    sig_frost_lens: {
      id: 'sig_frost_lens',
      name: 'Cryo Refraction Lens',
      slot: 'lens',
      bossElement: 'frost',
      positiveText: '+1 Bounce & Chills Hit Enemies (1.2s)',
      tradeoffText: '-12% Projectile Speed',
      effects: { bounceBonus: 1, chillOnHitSec: 1.2, projSpeedMult: 0.88 }
    },
    sig_storm_relay: {
      id: 'sig_storm_relay',
      name: 'Tempest Arc Relay',
      slot: 'relay',
      bossElement: 'storm',
      positiveText: 'Every 6th Shot Arcs to 2 Enemies (65% Dmg)',
      tradeoffText: '-10% Base Damage Mult',
      effects: { stormArcEvery: 6, stormArcTargets: 2, stormArcDmgFactor: 0.65, damageMult: 0.90 }
    },
    sig_toxin_shell: {
      id: 'sig_toxin_shell',
      name: 'Bio-Lattice Shell',
      slot: 'shell',
      bossElement: 'toxin',
      positiveText: '-60% Poison/Hazard Damage & +45 Barrier',
      tradeoffText: '-15% Max Hull',
      effects: { hazardResistBonus: 0.60, barrierBonus: 45, maxHpMult: 0.85 }
    },
    sig_blood_emitter: {
      id: 'sig_blood_emitter',
      name: 'Crimson Overdrive Emitter',
      slot: 'emitter',
      bossElement: 'blood',
      positiveText: '+28% Damage Below 65% Hull & +2 Vital Siphon',
      tradeoffText: '-20% Max Barrier',
      effects: { lowHullDmgBonus: 0.28, lowHullThreshold: 0.65, vitalSiphonBonus: 2, barrierMult: 0.80 }
    },
    sig_holy_shell: {
      id: 'sig_holy_shell',
      name: 'Astral Bastion Shell',
      slot: 'shell',
      bossElement: 'holy',
      positiveText: '+35 Attenuation Rating & +35% Barrier Recharge Speed',
      tradeoffText: '-10% Movement Speed',
      effects: { attenuationBonus: 35, shieldRechargeBonus: 0.35, moveSpeedMult: 0.90 }
    },
    sig_earth_lens: {
      id: 'sig_earth_lens',
      name: 'Tectonic Mass Lens',
      slot: 'lens',
      bossElement: 'earth',
      positiveText: '+1 Pierce & +35% Knockback',
      tradeoffText: '-12% Fire Rate',
      effects: { pierceBonus: 1, knockbackBonus: 0.35, fireRateMult: 0.88 }
    },
    sig_architect_prism: {
      id: 'sig_architect_prism',
      name: 'Singularity Convergence Lens',
      slot: 'lens',
      bossElement: 'architect',
      positiveText: '+1 Projectile',
      tradeoffText: '-18% Per-Projectile Damage Factor',
      effects: { projectileCountBonus: 1, damageMult: 0.82, perProjectileFactor: 0.82 }
    },
    sig_architect_relay: {
      id: 'sig_architect_relay',
      name: 'Harmonic Equilibrium Relay',
      slot: 'relay',
      bossElement: 'architect',
      positiveText: '+8 to All 4 Attributes',
      tradeoffText: '-10% Max Hull',
      effects: { allAttributesBonus: 8, maxHpMult: 0.90 }
    }
  };

  const APEX_RELIC_CATALOG = {
    relic_aegis_starforge: {
      id: 'relic_aegis_starforge',
      name: 'Aegis Starforge Core',
      slot: 'relic',
      poiId: 'mythic_vault_north',
      positiveText: 'Every 4th Shot Fires a Piercing Solar Lance (+145% Dmg) & +45 Attenuation',
      tradeoffText: '-8% Movement Speed',
      effects: {
        starforgeLanceEvery: 4,
        starforgeLanceDmgMult: 1.45,
        attenuationBonus: 45,
        moveSpeedMult: 0.92
      }
    },
    relic_chrono_singularity: {
      id: 'relic_chrono_singularity',
      name: 'Chrono-Singularity Heart',
      slot: 'relic',
      poiId: 'mythic_vault_sw',
      positiveText: 'Periodic Stagger & Chill Pulse (220px every 4.5s) & +18% Fire Cadence',
      tradeoffText: '-10% Max Hull',
      effects: {
        chronoPulseInterval: 4.5,
        chronoPulseRadius: 220,
        fireRateMult: 1.18,
        maxHpMult: 0.90
      }
    },
    relic_void_harvester: {
      id: 'relic_void_harvester',
      name: 'Void Harvester Engine',
      slot: 'relic',
      poiId: 'mythic_vault_se',
      positiveText: '+28% Matter Yield, +35% Discovery, Kill & Boss-Cadence Plasma Surge & +6 All Attributes',
      tradeoffText: '-15% Max Barrier',
      effects: {
        matterMultBonus: 0.28,
        discoveryBonus: 0.35,
        harvesterSurgeDmg: 0.35,
        allAttributesBonus: 6,
        barrierMult: 0.85
      }
    }
  };

  const SHARD_ELEMENTS = ['fire', 'frost', 'storm', 'toxin', 'blood', 'holy', 'earth'];

  const SHARD_TIER_BONUSES = {
    1: { elemDamage: 0.07, attenuation: 7 },
    2: { elemDamage: 0.13, attenuation: 14 }
  };

  const HARMONIC_SEQUENCES = {
    'fire+storm': {
      id: 'fire+storm',
      name: 'Plasma Surge',
      elements: ['fire', 'storm'],
      bonus: 0.10,
      desc: '+10% Fire & Storm Damage, +10% Output Synergy'
    },
    'frost+earth': {
      id: 'frost+earth',
      name: 'Crystalline Bastion',
      elements: ['frost', 'earth'],
      bonus: 0.10,
      desc: '+10% Frost & Earth Damage, +10% Barrier Recharge & +15 Attenuation'
    },
    'blood+toxin': {
      id: 'blood+toxin',
      name: 'Bio-Siphon',
      elements: ['blood', 'toxin'],
      bonus: 0.10,
      desc: '+10% Blood & Toxin Damage, +10% Siphon Synergy'
    },
    'holy+fire': {
      id: 'holy+fire',
      name: 'Solar Equilibrium',
      elements: ['holy', 'fire'],
      bonus: 0.10,
      desc: '+10% Holy & Fire Damage, +10% Discovery & Burn Synergy'
    }
  };

  const WORLD_PHASES = {
    1: {
      phase: 1,
      name: 'Phase I: Harmonic',
      hpMult: 1.0,
      dmgMult: 1.0,
      attenuationPenalty: 0,
      rewardMult: 1.0,
      eliteMods: 0
    },
    2: {
      phase: 2,
      name: 'Phase II: Overclocked',
      hpMult: 2.0,
      dmgMult: 1.35,
      attenuationPenalty: 25,
      rewardMult: 1.55,
      eliteMods: 1
    },
    3: {
      phase: 3,
      name: 'Phase III: Critical',
      hpMult: 3.8,
      dmgMult: 1.7,
      attenuationPenalty: 55,
      rewardMult: 2.25,
      eliteMods: 2
    },
    4: {
      phase: 4,
      name: 'Phase IV: Singularity',
      hpMult: 6.0,
      dmgMult: 2.1,
      attenuationPenalty: 75,
      rewardMult: 3.0,
      eliteMods: 2
    }
  };

  const ELITE_MODIFIER_DEFS = {
    thermal_nova: { id: 'thermal_nova', name: 'Thermal Nova', color: '#ff5522' },
    phase_blink: { id: 'phase_blink', name: 'Phase Blink', color: '#aa66ff' },
    barrier_matrix: { id: 'barrier_matrix', name: 'Barrier Matrix', color: '#00ddff' },
    gravity_tether: { id: 'gravity_tether', name: 'Gravity Tether', color: '#ff44cc' },
    siphon_field: { id: 'siphon_field', name: 'Siphon Field', color: '#ff2255' },
    split_lattice: { id: 'split_lattice', name: 'Split Lattice', color: '#66ff88' }
  };

  const FRACTURE_KEY_DEFS = {
    dense_lattice: {
      id: 'dense_lattice',
      name: 'Dense Lattice Key',
      desc: '+45% Pack Density, +30% Discovery, +25% Matter Yield.',
      packMult: 1.45,
      eliteMult: 1.15,
      hazardRateMult: 1.0,
      discoveryBonus: 0.30,
      matterBonus: 0.25,
      guaranteedBossHarmonic: false
    },
    twin_wardens: {
      id: 'twin_wardens',
      name: 'Twin Wardens Key',
      desc: '+85% Elite Presence, +35% Matter Yield, Guaranteed Harmonic Boss Drop.',
      packMult: 1.15,
      eliteMult: 1.85,
      hazardRateMult: 1.15,
      discoveryBonus: 0.20,
      matterBonus: 0.35,
      guaranteedBossHarmonic: true
    },
    volatile_flux: {
      id: 'volatile_flux',
      name: 'Volatile Flux Key',
      desc: '+75% Hazard Rate, +55% Discovery, +45% Matter Yield, Guaranteed Harmonic Boss Drop.',
      packMult: 1.25,
      eliteMult: 1.35,
      hazardRateMult: 1.75,
      discoveryBonus: 0.55,
      matterBonus: 0.45,
      guaranteedBossHarmonic: true
    }
  };

  const CONTRACT_TYPES = ['kill_sector', 'clear_shrines', 'defeat_boss', 'reach_depth', 'collect_vault'];
  const FRACTURE_KEY_IDS = Object.keys(FRACTURE_KEY_DEFS);

  const SECTOR_LABELS = {
    fire: 'Ember Rift',
    frost: 'Cryo Spire',
    storm: 'Storm Conduit',
    toxin: 'Blight Basin',
    blood: 'Crimson Altar',
    holy: 'Astral Choir',
    earth: 'Tectonic Vault'
  };

  const TIER_BANDS = {
    1: [0.00, 0.35],
    2: [0.25, 0.60],
    3: [0.50, 0.82],
    4: [0.72, 1.00]
  };

  const QUALITY_NAME_PREFIXES = {
    standard: ['Basic', 'Linear', 'Direct', 'Compact'],
    refined: ['Tuned', 'Aligned', 'Focused', 'Calibrated'],
    harmonic: ['Harmonic', 'Resonant', 'Apex', 'Coherent'],
    signature: ['Singular']
  };

  const SLOT_SHORT_NOUNS = {
    emitter: 'Emitter',
    lens: 'Lens',
    shell: 'Shell',
    relay: 'Relay'
  };

  let _uidCounter = 0;

  function _hyp(x, k, maxVal) {
    if (!(x > 0) || !(k > 0)) return 0;
    return maxVal * (x / (x + k));
  }

  function _clampInt(val, min, max, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.floor(n)));
  }

  function _roundTo(val, decimals) {
    if (!decimals) return Math.round(val);
    const factor = Math.pow(10, decimals);
    return Math.round(val * factor) / factor;
  }

  function _nextUid(prefix, rng) {
    _uidCounter += 1;
    const randPart = Math.floor((rng || Math.random)() * 0xffffff).toString(36);
    return `${prefix}_${_uidCounter.toString(36)}_${randPart}`;
  }

  function _pickRandom(arr, rng) {
    return arr[Math.floor(rng() * arr.length)];
  }

  function _resolveMeta(metaObj) {
    if (!metaObj || typeof metaObj !== 'object') return null;
    const state = (metaObj.data && typeof metaObj.data === 'object') ? metaObj.data : metaObj;
    if (!state.spentAttributes || typeof state.spentAttributes !== 'object') {
      state.spentAttributes = { destructivePower: 0, kineticCadence: 0, structuralVitality: 0, signalResonance: 0 };
    }
    if (!state.equippedModules || typeof state.equippedModules !== 'object') {
      state.equippedModules = { emitter: null, lens: null, shell: null, relay: null, auxiliary: null, relic: null };
    } else {
      for (const k of ALL_SLOT_KEYS) {
        if (state.equippedModules[k] === undefined) state.equippedModules[k] = null;
      }
    }
    if (!state.unlockedSlots || typeof state.unlockedSlots !== 'object') {
      state.unlockedSlots = {
        auxiliary: Boolean(state.equippedModules.auxiliary),
        relic: Boolean(state.equippedModules.relic)
      };
    }
    if (!Array.isArray(state.moduleInventory)) state.moduleInventory = [];
    if (!state.frequencyShards || typeof state.frequencyShards !== 'object') {
      state.frequencyShards = {};
    }
    for (const el of SHARD_ELEMENTS) {
      if (!Array.isArray(state.frequencyShards[el])) {
        state.frequencyShards[el] = [0, 0];
      }
    }
    if (!state.fractureKeys || typeof state.fractureKeys !== 'object') {
      state.fractureKeys = { dense_lattice: 1, twin_wardens: 0, volatile_flux: 0 };
    }
    if (!Array.isArray(state.activeContracts)) state.activeContracts = [];
    return { meta: metaObj, state };
  }

  function _persist(meta) {
    if (meta && typeof meta.save === 'function') meta.save();
  }

  function _getMatter(meta, state) {
    if (meta && typeof meta.getCurrency === 'function') return meta.getCurrency();
    return Math.max(0, Math.floor(Number(state.currency) || 0));
  }

  function _addMatter(meta, state, amount) {
    const clean = Math.max(0, Math.floor(Number(amount) || 0));
    if (clean <= 0) return;
    if (meta && typeof meta.addCurrency === 'function') {
      meta.addCurrency(clean);
    } else {
      state.currency = Math.max(0, Math.floor(Number(state.currency) || 0)) + clean;
    }
  }

  function _spendMatter(meta, state, amount) {
    const cost = Math.max(0, Math.floor(Number(amount) || 0));
    if (meta && typeof meta.spendCurrency === 'function') {
      return meta.spendCurrency(cost);
    }
    const cur = _getMatter(meta, state);
    if (cur < cost) return false;
    state.currency = cur - cost;
    return true;
  }

  function _rollProperty(key, itemTier, rng, minBias = 0, itemLevelMult = 1.0) {
    const def = MODULE_PROPERTIES[key];
    const band = TIER_BANDS[_clampInt(itemTier, 1, 4, 1)];
    const u = minBias + (1 - minBias) * rng();
    const frac = band[0] + u * (band[1] - band[0]);
    const scaleM = Math.max(1.0, Math.min(1.6, Number(itemLevelMult) || 1.0));
    const prop = {
      key: def.id,
      value: _roundTo((def.min + frac * (def.max - def.min)) * scaleM, def.decimals)
    };
    if (def.secondaryMin !== undefined) {
      const u2 = minBias + (1 - minBias) * rng();
      const frac2 = band[0] + u2 * (band[1] - band[0]);
      prop.secondaryValue = _roundTo(
        (def.secondaryMin + frac2 * (def.secondaryMax - def.secondaryMin)) * scaleM,
        def.secondaryDecimals
      );
    }
    return prop;
  }

  function _buildModuleName(slot, quality, properties, rng) {
    const prefix = _pickRandom(QUALITY_NAME_PREFIXES[quality] || QUALITY_NAME_PREFIXES.standard, rng);
    const noun = SLOT_SHORT_NOUNS[slot] || 'Module';
    const primaryDef = properties && properties[0] ? MODULE_PROPERTIES[properties[0].key] : null;
    return primaryDef ? `${prefix} ${noun} of ${primaryDef.name}` : `${prefix} ${noun}`;
  }

  function _findModuleLocation(state, modUid) {
    if (!modUid) return null;
    for (const slot of ALL_SLOT_KEYS) {
      const eq = state.equippedModules[slot];
      if (eq && eq.uid === modUid) return { mod: eq, location: 'equipped', slot };
    }
    const idx = state.moduleInventory.findIndex(m => m && m.uid === modUid);
    if (idx !== -1) return { mod: state.moduleInventory[idx], location: 'inventory', index: idx };
    return null;
  }

  function _isSlotUnlocked(meta, state, slotKey) {
    if (slotKey === 'emitter' || slotKey === 'lens' || slotKey === 'shell' || slotKey === 'relay') {
      return true;
    }
    if (meta && typeof meta.isSlotUnlocked === 'function') {
      return Boolean(meta.isSlotUnlocked(slotKey));
    }
    return Boolean(state && state.unlockedSlots && state.unlockedSlots[slotKey]);
  }

  function getOverclockSyncCost(retries = 0) {
    const r = Math.max(0, Math.floor(Number(retries) || 0));
    return Math.min(90, 15 + r * 15);
  }

  function _boostPropertyValue(prop) {
    const def = MODULE_PROPERTIES[prop.key];
    if (!def) return;
    if (def.decimals === 0) {
      prop.value = prop.key === 'vitalSiphon'
        ? Math.max(prop.value + 1, Math.ceil(prop.value * 1.18))
        : Math.max(prop.value + 1, Math.round(prop.value * 1.18));
    } else {
      prop.value = _roundTo(prop.value * 1.18, def.decimals);
    }
    if (prop.secondaryValue !== undefined && def.secondaryDecimals !== undefined) {
      prop.secondaryValue = _roundTo(prop.secondaryValue * 1.18, def.secondaryDecimals);
    }
  }

  function getPhaseConfig(phase, singularityLevel = 1) {
    const p = _clampInt(phase, 1, 4, 1);
    const base = WORLD_PHASES[p];
    if (p < 4) {
      return { ...base, singularityLevel: 1 };
    }
    const singLvl = _clampInt(singularityLevel, 1, 99, 1);
    const step = singLvl - 1;
    return {
      phase: 4,
      singularityLevel: singLvl,
      name: singLvl > 1 ? `Phase IV: Singularity +${singLvl}` : base.name,
      hpMult: _roundTo(base.hpMult * Math.pow(1.45, step), 2),
      dmgMult: _roundTo(base.dmgMult + step * 0.28, 2),
      attenuationPenalty: base.attenuationPenalty + step * 15,
      rewardMult: _roundTo(base.rewardMult + step * 0.65, 2),
      eliteMods: base.eliteMods
    };
  }

  function _capFirst(s) {
    return s ? (s.charAt(0).toUpperCase() + s.slice(1)) : '';
  }

  function _buildSlotImplicit(slot, itemTier) {
    const def = SLOT_IMPLICITS[slot];
    if (!def) return null;
    const idx = Math.max(0, Math.min(3, _clampInt(itemTier, 1, 4, 1) - 1));
    const val = def.values[idx];
    const secVal = def.secondaryValues ? def.secondaryValues[idx] : undefined;
    const imp = {
      key: def.key,
      value: val,
      label: def.format(val, secVal)
    };
    if (def.secondaryKey && secVal !== undefined) {
      imp.secondaryKey = def.secondaryKey;
      imp.secondaryValue = secVal;
    }
    return imp;
  }

  function _rollSynergyAffix(itemTier, rng = Math.random, minBias = 0, itemLevelMult = 1.0) {
    const key = _pickRandom(SYNERGY_AFFIX_KEYS, rng);
    const def = SYNERGY_AFFIX_DEFS[key];
    const band = TIER_BANDS[_clampInt(itemTier, 1, 4, 1)];
    const u = minBias + (1 - minBias) * rng();
    const frac = band[0] + u * (band[1] - band[0]);
    const scaleM = Math.max(1.0, Math.min(1.5, Number(itemLevelMult) || 1.0));
    const val = _roundTo((def.min + frac * (def.max - def.min)) * scaleM, def.decimals);
    return {
      id: def.id,
      value: val,
      label: def.format(val)
    };
  }

  function _pickBiasedPropertyKeys(slot, count, rng, excludeSet = new Set()) {
    const biasedPool = (SLOT_PROPERTY_BIAS[slot] || PROPERTY_KEYS).filter(k => !excludeSet.has(k));
    const generalPool = PROPERTY_KEYS.filter(k => !excludeSet.has(k));
    const chosen = [];
    const chosenSet = new Set(excludeSet);
    for (let i = 0; i < count; i++) {
      const useBias = biasedPool.some(k => !chosenSet.has(k)) && rng() < 0.65;
      const source = useBias
        ? biasedPool.filter(k => !chosenSet.has(k))
        : generalPool.filter(k => !chosenSet.has(k));
      if (source.length === 0) break;
      const picked = source[Math.floor(rng() * source.length)];
      chosen.push(picked);
      chosenSet.add(picked);
    }
    return chosen;
  }

  function detectHarmonicSequence(mod) {
    if (!mod || !Array.isArray(mod.sockets) || mod.sockets.length < 2) return null;
    const s0 = mod.sockets[0];
    const s1 = mod.sockets[1];
    if (!s0 || !s1 || !s0.element || !s1.element) return null;
    const t0 = s0.tier === 2 ? 2 : 1;
    const t1 = s1.tier === 2 ? 2 : 1;
    const tierSum = t0 + t1;
    const seqTier = tierSum >= 4 ? 3 : (tierSum === 3 ? 2 : 1);
    const aspectPowerMult = seqTier === 3 ? 1.28 : (seqTier === 2 ? 1.15 : 1.0);
    const named = HARMONIC_SEQUENCES[`${s0.element}+${s1.element}`]
      || HARMONIC_SEQUENCES[`${s1.element}+${s0.element}`];
    if (named) {
      return {
        ...named,
        elements: [...named.elements],
        seqTier,
        aspectPowerMult
      };
    }
    if (!SHARD_ELEMENTS.includes(s0.element) || !SHARD_ELEMENTS.includes(s1.element)) return null;
    if (s0.element === s1.element) {
      const el = s0.element;
      return {
        id: `pure_${el}`,
        name: `Pure ${_capFirst(el)} Resonance`,
        elements: [el],
        bonus: 0.14,
        desc: `+14% ${_capFirst(el)} Damage, +15 Attenuation & 6th-Hit Overburst`,
        seqTier,
        aspectPowerMult
      };
    }
    const pair = [s0.element, s1.element].sort();
    return {
      id: `dual_${pair[0]}+${pair[1]}`,
      name: 'Dual Harmonic Link',
      elements: [pair[0], pair[1]],
      bonus: 0.08,
      desc: `+8% ${_capFirst(pair[0])}/${_capFirst(pair[1])} Damage, +6% Output & +10 Attenuation`,
      seqTier,
      aspectPowerMult
    };
  }

  function formatModuleProperty(prop) {
    if (!prop || !MODULE_PROPERTIES[prop.key]) return '';
    const def = MODULE_PROPERTIES[prop.key];
    if (prop.key === 'signalGain') {
      const discPct = Math.round((prop.secondaryValue || 0) * 100);
      return `+${Math.round(prop.value)} Pickup Range, +${discPct}% Discovery`;
    }
    if (def.isPercent) {
      return `+${Math.round(prop.value * 100)}% ${def.statLabel}`;
    }
    return `+${Math.round(prop.value)} ${def.statLabel}`;
  }

  function generateModule({
    itemTier = 1,
    quality = null,
    forceSlot = null,
    forceSignatureId = null,
    itemLevel = null,
    zoneLevel = null,
    reqLevel = null,
    rng = Math.random
  } = {}) {
    const cleanTier = _clampInt(itemTier, 1, 4, 1);
    const tierDefaultIlvl = cleanTier === 1 ? 1 : (cleanTier === 2 ? 10 : (cleanTier === 3 ? 25 : 45));
    const hasExplicitScale = (itemLevel != null) || (zoneLevel != null);
    const resolvedItemLevel = itemLevel != null
      ? _clampInt(itemLevel, 1, 99, tierDefaultIlvl)
      : (zoneLevel != null
          ? _clampInt(Math.round(Number(zoneLevel) + (cleanTier - 1) * 3 + rng() * 3), 1, 99, 1)
          : tierDefaultIlvl);
    const resolvedReqLevel = reqLevel != null
      ? _clampInt(reqLevel, 1, 99, 1)
      : (hasExplicitScale ? Math.max(1, Math.min(40, Math.floor((resolvedItemLevel - 1) / 4) + 1)) : 1);
    const iLvlScale = hasExplicitScale
      ? (1 + Math.min(0.45, Math.max(0, (resolvedItemLevel - 1) * 0.006)))
      : 1.0;

    let chosenSig = (forceSignatureId && SIGNATURE_CATALOG[forceSignatureId])
      ? SIGNATURE_CATALOG[forceSignatureId]
      : null;

    let resolvedQuality = chosenSig ? 'signature' : quality;
    if (!resolvedQuality || !MODULE_QUALITIES[resolvedQuality]) {
      const roll = rng();
      if (roll < 0.55) resolvedQuality = 'standard';
      else if (roll < 0.83) resolvedQuality = 'refined';
      else if (roll < 0.96) resolvedQuality = 'harmonic';
      else resolvedQuality = 'signature';
    }

    let slot = (forceSlot && MODULE_SLOTS[forceSlot]) ? forceSlot : _pickRandom(SLOT_KEYS, rng);
    if (chosenSig) {
      slot = chosenSig.slot;
    } else if (resolvedQuality === 'signature') {
      const candidates = Object.values(SIGNATURE_CATALOG).filter(
        s => !forceSlot || !MODULE_SLOTS[forceSlot] || s.slot === forceSlot
      );
      chosenSig = _pickRandom(candidates, rng);
      slot = chosenSig.slot;
    }

    const qDef = MODULE_QUALITIES[resolvedQuality];
    const pickedKeys = _pickBiasedPropertyKeys(slot, qDef.propCount, rng);
    const properties = pickedKeys.map(k => _rollProperty(k, cleanTier, rng, 0, iLvlScale));
    const implicit = _buildSlotImplicit(slot, cleanTier);
    const synergyAffix = (resolvedQuality === 'refined' || resolvedQuality === 'harmonic')
      ? _rollSynergyAffix(cleanTier, rng, 0, iLvlScale)
      : null;

    const sockets = Array.from({ length: qDef.socketCount }, () => null);
    const name = chosenSig ? chosenSig.name : _buildModuleName(slot, resolvedQuality, properties, rng);

    return {
      uid: _nextUid('mod', rng),
      name,
      slot,
      quality: resolvedQuality,
      itemTier: cleanTier,
      itemLevel: resolvedItemLevel,
      reqLevel: resolvedReqLevel,
      properties,
      sockets,
      implicit,
      synergyAffix,
      signatureId: chosenSig ? chosenSig.id : null,
      relicId: null,
      overdriven: false,
      stabilityPenalty: 0
    };
  }

  function generateApexRelic(relicId = null, rng = Math.random, opts = {}) {
    const keys = Object.keys(APEX_RELIC_CATALOG);
    const chosenId = (relicId && APEX_RELIC_CATALOG[relicId]) ? relicId : _pickRandom(keys, rng);
    const def = APEX_RELIC_CATALOG[chosenId];
    const resolvedItemLevel = opts && opts.itemLevel != null ? _clampInt(opts.itemLevel, 1, 99, 50) : 50;
    const resolvedReqLevel = opts && opts.reqLevel != null ? _clampInt(opts.reqLevel, 1, 99, 1) : 1;
    const iLvlScale = opts && opts.itemLevel != null ? (1 + Math.min(0.45, Math.max(0, (resolvedItemLevel - 1) * 0.006))) : 1.0;
    const pool = ['powerOutput', 'fireCadence', 'hullCapacity', 'barrierCapacity', 'attenuationRating', 'critFrequency'];
    const properties = [];
    for (let i = 0; i < 3 && pool.length > 0; i++) {
      const idx = Math.floor(rng() * pool.length);
      const key = pool.splice(idx, 1)[0];
      properties.push(_rollProperty(key, 4, rng, 0.55, iLvlScale));
    }
    return {
      uid: _nextUid('relic', rng),
      name: def.name,
      slot: 'relic',
      quality: 'mythic',
      itemTier: 4,
      itemLevel: resolvedItemLevel,
      reqLevel: resolvedReqLevel,
      properties,
      sockets: [null, null],
      implicit: null,
      synergyAffix: _rollSynergyAffix(4, rng, 0.5, iLvlScale),
      signatureId: null,
      relicId: def.id,
      overdriven: false,
      stabilityPenalty: 0
    };
  }

  function addModuleToInventory(meta, mod) {
    const resolved = _resolveMeta(meta);
    if (!resolved || !mod) return { added: false, reason: 'invalid_input' };
    const { state } = resolved;

    if (state.moduleInventory.length >= MAX_MODULE_INVENTORY) {
      let lowestIdx = -1;
      let lowestTier = Infinity;
      for (let i = 0; i < state.moduleInventory.length; i++) {
        const candidate = state.moduleInventory[i];
        if (candidate && candidate.quality === 'standard') {
          const tier = candidate.itemTier || 1;
          if (tier < lowestTier) {
            lowestTier = tier;
            lowestIdx = i;
          }
        }
      }

      if (lowestIdx !== -1) {
        const salvaged = state.moduleInventory.splice(lowestIdx, 1)[0];
        _addMatter(meta, state, 12);
        state.moduleInventory.push(mod);
        _persist(meta);
        return { added: true, autoSalvaged: salvaged, matterGained: 12 };
      }

      if (mod.quality === 'standard') {
        _addMatter(meta, state, 12);
        _persist(meta);
        return { added: false, autoSalvaged: mod, matterGained: 12 };
      }

      return { added: false, reason: 'inventory_full' };
    }

    state.moduleInventory.push(mod);
    _persist(meta);
    return { added: true, autoSalvaged: null, matterGained: 0 };
  }

  function equipModule(meta, modUid, targetSlot = null, opts = {}) {
    const resolved = _resolveMeta(meta);
    if (!resolved) return { ok: false, reason: 'invalid_meta' };
    const { state } = resolved;
    const idx = state.moduleInventory.findIndex(m => m && m.uid === modUid);
    if (idx === -1) {
      for (const [eqSlot, eqMod] of Object.entries(state.equippedModules || {})) {
        if (eqMod && eqMod.uid === modUid) {
          const desired = targetSlot || eqSlot;
          if (desired === eqSlot || eqMod.slot === 'relic') {
            return { ok: true, equipped: eqMod, unequipped: null, slot: eqSlot, alreadyEquipped: true };
          }
          if (desired === 'auxiliary' && !_isSlotUnlocked(meta, state, 'auxiliary')) {
            return { ok: false, reason: 'slot_locked', slot: 'auxiliary' };
          }
          if ((desired === eqMod.slot || desired === 'auxiliary') && ALL_EQUIPMENT_SLOTS[desired]) {
            const displaced = state.equippedModules[desired] || null;
            state.equippedModules[desired] = eqMod;
            state.equippedModules[eqSlot] = displaced;
            _persist(meta);
            return { ok: true, equipped: eqMod, unequipped: displaced, slot: desired };
          }
        }
      }
      return { ok: false, reason: 'not_found' };
    }

    const mod = state.moduleInventory[idx];
    if (!ALL_EQUIPMENT_SLOTS[mod.slot]) return { ok: false, reason: 'invalid_slot' };

    const modReq = Math.max(1, Math.floor(Number(mod.reqLevel) || 1));
    const metaLv = (meta && typeof meta.getGlobalLevel === 'function') ? meta.getGlobalLevel() : (state.globalLevel || 1);
    const effLv = Math.max(metaLv, Math.floor(Number(opts && opts.inRunLevel) || 0));
    if (effLv < modReq) {
      return { ok: false, reason: 'level_too_low', reqLevel: modReq, currentLevel: effLv };
    }

    let slotToUse = targetSlot || mod.slot;
    if (!ALL_EQUIPMENT_SLOTS[slotToUse]) return { ok: false, reason: 'invalid_slot' };

    if (slotToUse === 'auxiliary') {
      if (mod.slot === 'relic') return { ok: false, reason: 'invalid_slot' };
      if (!_isSlotUnlocked(meta, state, 'auxiliary')) {
        return { ok: false, reason: 'slot_locked', slot: 'auxiliary' };
      }
    } else if (mod.slot === 'relic') {
      slotToUse = 'relic';
      if (!_isSlotUnlocked(meta, state, 'relic')) {
        return { ok: false, reason: 'slot_locked', slot: 'relic' };
      }
    } else if (slotToUse !== mod.slot) {
      return { ok: false, reason: 'invalid_slot' };
    }

    const prev = state.equippedModules[slotToUse] || null;
    if (prev) {
      state.moduleInventory[idx] = prev;
    } else {
      state.moduleInventory.splice(idx, 1);
    }
    state.equippedModules[slotToUse] = mod;
    _persist(meta);
    return { ok: true, equipped: mod, unequipped: prev, slot: slotToUse };
  }

  function unequipModule(meta, slot) {
    const resolved = _resolveMeta(meta);
    if (!resolved || !ALL_EQUIPMENT_SLOTS[slot]) return { ok: false, reason: 'invalid_slot' };
    const { state } = resolved;
    const prev = state.equippedModules[slot];
    if (!prev) return { ok: false, reason: 'slot_empty' };
    if (state.moduleInventory.length >= MAX_MODULE_INVENTORY) {
      return { ok: false, reason: 'inventory_full' };
    }

    state.equippedModules[slot] = null;
    state.moduleInventory.push(prev);
    _persist(meta);
    return { ok: true, module: prev };
  }

  function salvageModule(meta, modUid) {
    const resolved = _resolveMeta(meta);
    if (!resolved) return { ok: false, reason: 'invalid_meta' };
    const { state } = resolved;
    const idx = state.moduleInventory.findIndex(m => m && m.uid === modUid);
    if (idx === -1) return { ok: false, reason: 'not_found' };

    const mod = state.moduleInventory.splice(idx, 1)[0];
    const qDef = MODULE_QUALITIES[mod.quality] || MODULE_QUALITIES.standard;
    const matterGained = qDef.salvageMatter;
    _addMatter(meta, state, matterGained);
    _persist(meta);
    return { ok: true, matterGained, module: mod };
  }

  function socketShard(meta, modUid, socketIndex, element, tier = 1) {
    const resolved = _resolveMeta(meta);
    if (!resolved) return { ok: false, reason: 'invalid_meta' };
    if (!SHARD_ELEMENTS.includes(element)) return { ok: false, reason: 'invalid_element' };
    const cleanTier = tier === 2 ? 2 : 1;
    const { state } = resolved;
    const found = _findModuleLocation(state, modUid);
    if (!found) return { ok: false, reason: 'not_found' };

    const mod = found.mod;
    if (!Array.isArray(mod.sockets) || socketIndex < 0 || socketIndex >= mod.sockets.length) {
      return { ok: false, reason: 'invalid_socket' };
    }

    const tierIdx = cleanTier - 1;
    const counts = state.frequencyShards[element];
    if (!counts || (counts[tierIdx] || 0) < 1) {
      return { ok: false, reason: 'insufficient_shards' };
    }

    const previous = mod.sockets[socketIndex];
    if (previous && SHARD_ELEMENTS.includes(previous.element)) {
      const prevTierIdx = previous.tier === 2 ? 1 : 0;
      state.frequencyShards[previous.element][prevTierIdx] += 1;
    }

    counts[tierIdx] -= 1;
    mod.sockets[socketIndex] = { element, tier: cleanTier };
    const harmonicSequence = detectHarmonicSequence(mod);
    _persist(meta);
    return { ok: true, module: mod, replaced: previous || null, harmonicSequence };
  }

  function unsocketShard(meta, modUid, socketIndex) {
    const resolved = _resolveMeta(meta);
    if (!resolved) return { ok: false, reason: 'invalid_meta' };
    const { state } = resolved;
    const found = _findModuleLocation(state, modUid);
    if (!found) return { ok: false, reason: 'not_found' };

    const mod = found.mod;
    if (!Array.isArray(mod.sockets) || socketIndex < 0 || socketIndex >= mod.sockets.length) {
      return { ok: false, reason: 'invalid_socket' };
    }
    const existing = mod.sockets[socketIndex];
    if (!existing) return { ok: false, reason: 'socket_empty' };

    if (SHARD_ELEMENTS.includes(existing.element)) {
      const tierIdx = existing.tier === 2 ? 1 : 0;
      state.frequencyShards[existing.element][tierIdx] += 1;
    }
    mod.sockets[socketIndex] = null;
    _persist(meta);
    return { ok: true, removed: existing, module: mod };
  }

  function synthesizeShards(meta, element) {
    const resolved = _resolveMeta(meta);
    if (!resolved) return { ok: false, reason: 'invalid_meta' };
    if (!SHARD_ELEMENTS.includes(element)) return { ok: false, reason: 'invalid_element' };
    const { state } = resolved;
    const counts = state.frequencyShards[element];
    if (!counts || (counts[0] || 0) < 3) {
      return { ok: false, reason: 'insufficient_shards' };
    }

    counts[0] -= 3;
    counts[1] = (counts[1] || 0) + 1;
    _persist(meta);
    return { ok: true, element, tier1: counts[0], tier2: counts[1] };
  }

  function recalibrateModule(meta, modUid, bonusQuality = false, rng = Math.random) {
    const resolved = _resolveMeta(meta);
    if (!resolved) return { ok: false, reason: 'invalid_meta' };
    const { state } = resolved;
    const found = _findModuleLocation(state, modUid);
    if (!found) return { ok: false, reason: 'not_found' };

    const mod = found.mod;
    const tier = _clampInt(mod.itemTier, 1, 4, 1);
    const cost = 35 * tier;
    if (!_spendMatter(meta, state, cost)) {
      return { ok: false, reason: 'insufficient_matter', cost };
    }

    const minBias = bonusQuality ? 0.35 : 0;
    const targetCount = (mod.properties && mod.properties.length > 0)
      ? mod.properties.length
      : (MODULE_QUALITIES[mod.quality] ? MODULE_QUALITIES[mod.quality].propCount : 1);

    const pickedKeys = _pickBiasedPropertyKeys(mod.slot, targetCount, rng);
    mod.properties = pickedKeys.map(key => _rollProperty(key, tier, rng, minBias));
    if (!mod.implicit && SLOT_IMPLICITS[mod.slot]) {
      mod.implicit = _buildSlotImplicit(mod.slot, tier);
    }
    if (mod.quality === 'refined' || mod.quality === 'harmonic' || mod.quality === 'mythic') {
      mod.synergyAffix = _rollSynergyAffix(tier, rng, minBias);
    }
    if (!mod.signatureId) {
      mod.name = _buildModuleName(mod.slot, mod.quality, mod.properties, rng);
    }
    _persist(meta);
    return { ok: true, module: mod, cost };
  }

  function amplifyModule(meta, modUid, preferredElement = null, rng = Math.random) {
    const resolved = _resolveMeta(meta);
    if (!resolved) return { ok: false, reason: 'invalid_meta' };
    const { state } = resolved;
    const found = _findModuleLocation(state, modUid);
    if (!found) return { ok: false, reason: 'not_found' };

    const mod = found.mod;
    const nextQuality = mod.quality === 'standard' ? 'refined' : (mod.quality === 'refined' ? 'harmonic' : null);
    if (!nextQuality) {
      return { ok: false, reason: 'cannot_amplify' };
    }

    const tier = _clampInt(mod.itemTier, 1, 4, 1);
    const cost = 60 * tier;
    if (_getMatter(meta, state) < cost) {
      return { ok: false, reason: 'insufficient_matter', cost };
    }

    // Find an available shard before spending Matter
    const searchOrder = (preferredElement && SHARD_ELEMENTS.includes(preferredElement))
      ? [preferredElement, ...SHARD_ELEMENTS.filter(e => e !== preferredElement)]
      : SHARD_ELEMENTS;

    let shardPick = null;
    for (const el of searchOrder) {
      const counts = state.frequencyShards[el];
      if (counts && counts[0] > 0) {
        shardPick = { element: el, tierIdx: 0, tier: 1 };
        break;
      }
    }
    if (!shardPick) {
      for (const el of searchOrder) {
        const counts = state.frequencyShards[el];
        if (counts && counts[1] > 0) {
          shardPick = { element: el, tierIdx: 1, tier: 2 };
          break;
        }
      }
    }
    if (!shardPick) {
      return { ok: false, reason: 'insufficient_shards', cost };
    }

    _spendMatter(meta, state, cost);
    state.frequencyShards[shardPick.element][shardPick.tierIdx] -= 1;

    mod.quality = nextQuality;
    if (!Array.isArray(mod.properties)) mod.properties = [];
    const usedKeys = new Set(mod.properties.map(p => p.key));
    const newKeys = _pickBiasedPropertyKeys(mod.slot, 1, rng, usedKeys);
    if (newKeys.length > 0) {
      mod.properties.push(_rollProperty(newKeys[0], tier, rng));
    }
    if (!mod.implicit && SLOT_IMPLICITS[mod.slot]) {
      mod.implicit = _buildSlotImplicit(mod.slot, tier);
    }
    if (!mod.synergyAffix && (nextQuality === 'refined' || nextQuality === 'harmonic')) {
      mod.synergyAffix = _rollSynergyAffix(tier, rng);
    }

    if (!Array.isArray(mod.sockets)) mod.sockets = [];
    const targetSockets = MODULE_QUALITIES[nextQuality].socketCount;
    while (mod.sockets.length < targetSockets) mod.sockets.push(null);

    if (!mod.signatureId) {
      mod.name = _buildModuleName(mod.slot, mod.quality, mod.properties, rng);
    }

    _persist(meta);
    return { ok: true, module: mod, cost, shardUsed: { element: shardPick.element, tier: shardPick.tier } };
  }

  function overdriveModule(meta, modUid, bonusQuality = false, rng = Math.random) {
    const resolved = _resolveMeta(meta);
    if (!resolved) return { ok: false, reason: 'invalid_meta' };
    const { state } = resolved;
    const found = _findModuleLocation(state, modUid);
    if (!found) return { ok: false, reason: 'not_found' };

    const mod = found.mod;
    if (mod.overdriven) {
      return { ok: false, reason: 'already_overdriven' };
    }

    const tier = _clampInt(mod.itemTier, 1, 4, 1);
    const cost = 90 * tier;
    if (!_spendMatter(meta, state, cost)) {
      return { ok: false, reason: 'insufficient_matter', cost };
    }

    mod.overdriven = true;
    const roll = rng();
    const boostCutoff = bonusQuality ? 0.60 : 0.40;
    const mutateCutoff = bonusQuality ? 0.90 : 0.75;

    let outcome;
    if (roll < boostCutoff) {
      outcome = 'boost';
      if (Array.isArray(mod.properties)) {
        for (const prop of mod.properties) {
          _boostPropertyValue(prop);
        }
      }
    } else if (roll < mutateCutoff) {
      outcome = 'mutate';
      if (!Array.isArray(mod.properties)) mod.properties = [];
      if (mod.properties.length > 0) {
        const replaceIdx = Math.floor(rng() * mod.properties.length);
        const usedKeys = new Set(mod.properties.map(p => p.key));
        const unused = PROPERTY_KEYS.filter(k => !usedKeys.has(k));
        const newKey = unused.length > 0 ? _pickRandom(unused, rng) : mod.properties[replaceIdx].key;
        mod.properties[replaceIdx] = _rollProperty(newKey, tier, rng, bonusQuality ? 0.35 : 0.15);
      } else {
        mod.properties.push(_rollProperty(_pickRandom(PROPERTY_KEYS, rng), tier, rng, 0.25));
      }
    } else {
      outcome = 'destabilize';
      mod.stabilityPenalty = _roundTo((mod.stabilityPenalty || 0) + 0.08, 3);
    }

    _persist(meta);
    return { ok: true, module: mod, outcome, cost };
  }

  function autoSynthesizeAllShards(meta) {
    const resolved = _resolveMeta(meta);
    if (!resolved) return { ok: false, reason: 'invalid_meta', mergedCount: 0 };
    const { state } = resolved;
    let mergedCount = 0;
    const mergedByElement = {};
    for (const el of SHARD_ELEMENTS) {
      const counts = state.frequencyShards[el];
      if (!counts) continue;
      const fusions = Math.floor((counts[0] || 0) / 3);
      if (fusions > 0) {
        counts[0] -= fusions * 3;
        counts[1] = (counts[1] || 0) + fusions;
        mergedCount += fusions;
        mergedByElement[el] = fusions;
      }
    }
    if (mergedCount > 0) _persist(meta);
    return { ok: true, mergedCount, mergedByElement };
  }

  function addFrequencyShard(meta, element, tier = 1, opts = {}) {
    const resolved = _resolveMeta(meta);
    if (!resolved) return { ok: false, reason: 'invalid_meta' };
    if (!SHARD_ELEMENTS.includes(element)) return { ok: false, reason: 'invalid_element' };
    const { state } = resolved;
    if (!Array.isArray(state.frequencyShards[element])) state.frequencyShards[element] = [0, 0];
    const tIdx = tier === 2 ? 1 : 0;
    state.frequencyShards[element][tIdx] = (state.frequencyShards[element][tIdx] || 0) + 1;
    let merged = 0;
    if (!opts || opts.autoMerge !== false) {
      const counts = state.frequencyShards[element];
      const fusions = Math.floor((counts[0] || 0) / 3);
      if (fusions > 0) {
        counts[0] -= fusions * 3;
        counts[1] = (counts[1] || 0) + fusions;
        merged = fusions;
      }
    }
    _persist(meta);
    return { ok: true, element, counts: [...state.frequencyShards[element]], merged };
  }

  function getAutoResonanceBonuses(meta) {
    const resolved = _resolveMeta(meta);
    const elemBonuses = {};
    let totalUnits = 0;
    let dominantElement = null;
    let bestUnits = 0;
    for (const el of SHARD_ELEMENTS) {
      const pair = (resolved && resolved.state.frequencyShards && resolved.state.frequencyShards[el]) || [0, 0];
      const units = Math.max(0, Math.floor(Number(pair[0]) || 0)) + Math.max(0, Math.floor(Number(pair[1]) || 0)) * 3;
      totalUnits += units;
      elemBonuses[el] = units > 0 ? _roundTo(_hyp(units, 12, 0.36), 4) : 0;
      if (units > bestUnits) {
        bestUnits = units;
        dominantElement = el;
      }
    }
    const rawAttenuation = totalUnits > 0 ? Math.round(_hyp(totalUnits, 20, 42)) : 0;
    return { elemBonuses, rawAttenuation, totalUnits, dominantElement };
  }

  function getModuleUpgradeCost(mod) {
    if (!mod || typeof mod !== 'object') return 999;
    const iLv = Math.max(1, Math.floor(Number(mod.itemLevel) || (mod.itemTier || 1) * 10));
    const up = Math.max(0, Math.floor(Number(mod.upgradeCount) || 0));
    return Math.round(35 + iLv * 6 + up * 18);
  }

  function upgradeModuleLevel(meta, modUid) {
    const resolved = _resolveMeta(meta);
    if (!resolved) return { ok: false, reason: 'invalid_meta' };
    const { state } = resolved;
    const found = _findModuleLocation(state, modUid);
    if (!found) return { ok: false, reason: 'not_found' };

    const mod = found.mod;
    const up = Math.max(0, Math.floor(Number(mod.upgradeCount) || 0));
    if (up >= 10) {
      return { ok: false, reason: 'max_upgraded', module: mod };
    }
    const cost = getModuleUpgradeCost(mod);
    if (!_spendMatter(meta, state, cost)) {
      return { ok: false, reason: 'insufficient_matter', cost };
    }

    mod.upgradeCount = up + 1;
    mod.itemLevel = Math.min(99, Math.max(1, Math.floor(Number(mod.itemLevel) || (mod.itemTier || 1) * 10)) + 2);
    if (Array.isArray(mod.properties)) {
      for (const prop of mod.properties) {
        if (!prop || !prop.key) continue;
        const def = MODULE_PROPERTIES[prop.key];
        const dec = def && def.decimals !== undefined ? def.decimals : 2;
        const nextVal = dec === 0
          ? Math.max(prop.value + 1, Math.round(prop.value * 1.06))
          : _roundTo(prop.value * 1.06, dec);
        prop.value = nextVal;
        if (prop.secondaryValue !== undefined && def && def.secondaryDecimals !== undefined) {
          prop.secondaryValue = _roundTo(prop.secondaryValue * 1.05, def.secondaryDecimals);
        }
      }
    }
    if (mod.implicit && Number.isFinite(Number(mod.implicit.value))) {
      const nextImp = mod.implicit.value < 1
        ? _roundTo(mod.implicit.value * 1.05, 3)
        : Math.max(mod.implicit.value + 1, Math.round(mod.implicit.value * 1.05));
      mod.implicit.value = nextImp;
      if (mod.implicit.key === 'damageFlat') mod.implicit.label = `+${Math.round(nextImp)} Base Damage`;
      else if (mod.implicit.key === 'critMultBonus') mod.implicit.label = `+${Math.round(nextImp * 100)}% Crit Damage`;
      else if (mod.implicit.key === 'maxHpFlat') mod.implicit.label = `+${Math.round(nextImp)} Max Hull`;
      else if (mod.implicit.key === 'fireCadencePct') mod.implicit.label = `+${Math.round(nextImp * 100)}% Fire Rate`;
    }
    _persist(meta);
    return { ok: true, module: mod, cost, newItemLevel: mod.itemLevel, upgradeCount: mod.upgradeCount };
  }

  function autoEquipBestModules(meta, opts = {}) {
    const resolved = _resolveMeta(meta);
    if (!resolved) return { ok: false, reason: 'invalid_meta' };
    const { state } = resolved;
    const powerBefore = getEquippedGearPower(meta);
    const metaLv = (meta && typeof meta.getGlobalLevel === 'function') ? meta.getGlobalLevel() : (state.globalLevel || 1);
    const effLv = Math.max(metaLv, Math.floor(Number(opts && opts.inRunLevel) || 0));
    let changedCount = 0;

    const coreSlots = ['emitter', 'lens', 'shell', 'relay'];
    if (_isSlotUnlocked(meta, state, 'relic')) coreSlots.push('relic');

    for (const slot of coreSlots) {
      const curMod = state.equippedModules[slot];
      const curScore = curMod ? getModulePowerScore(curMod) : -1;
      let bestIdx = -1;
      let bestScore = curScore;
      for (let i = 0; i < state.moduleInventory.length; i++) {
        const cand = state.moduleInventory[i];
        if (!cand || cand.slot !== slot) continue;
        if (Math.max(1, Math.floor(Number(cand.reqLevel) || 1)) > effLv) continue;
        const sc = getModulePowerScore(cand);
        if (sc > bestScore) {
          bestScore = sc;
          bestIdx = i;
        }
      }
      if (bestIdx !== -1) {
        const picked = state.moduleInventory[bestIdx];
        if (curMod) state.moduleInventory[bestIdx] = curMod;
        else state.moduleInventory.splice(bestIdx, 1);
        state.equippedModules[slot] = picked;
        changedCount++;
      }
    }

    if (_isSlotUnlocked(meta, state, 'auxiliary')) {
      const curAux = state.equippedModules.auxiliary;
      const curAuxScore = curAux ? getModulePowerScore(curAux) : -1;
      let bestAuxIdx = -1;
      let bestAuxScore = curAuxScore;
      for (let i = 0; i < state.moduleInventory.length; i++) {
        const cand = state.moduleInventory[i];
        if (!cand || cand.slot === 'relic') continue;
        if (Math.max(1, Math.floor(Number(cand.reqLevel) || 1)) > effLv) continue;
        const sc = getModulePowerScore(cand);
        if (sc > bestAuxScore) {
          bestAuxScore = sc;
          bestAuxIdx = i;
        }
      }
      if (bestAuxIdx !== -1) {
        const picked = state.moduleInventory[bestAuxIdx];
        if (curAux) state.moduleInventory[bestAuxIdx] = curAux;
        else state.moduleInventory.splice(bestAuxIdx, 1);
        state.equippedModules.auxiliary = picked;
        changedCount++;
      }
    }

    if (changedCount > 0) _persist(meta);
    return {
      ok: true,
      changedCount,
      powerBefore,
      powerAfter: getEquippedGearPower(meta)
    };
  }

  function salvageWorseModules(meta, opts = {}) {
    const resolved = _resolveMeta(meta);
    if (!resolved) return { ok: false, reason: 'invalid_meta', salvagedCount: 0, matterGained: 0 };
    const { state } = resolved;
    const metaLv = (meta && typeof meta.getGlobalLevel === 'function') ? meta.getGlobalLevel() : (state.globalLevel || 1);
    const effLv = Math.max(metaLv, Math.floor(Number(opts && opts.inRunLevel) || 0));

    let salvagedCount = 0;
    let matterGained = 0;
    const kept = [];
    for (const mod of state.moduleInventory) {
      if (!mod) continue;
      if (mod.quality === 'signature' || mod.quality === 'mythic') {
        kept.push(mod);
        continue;
      }
      const eqMod = state.equippedModules ? state.equippedModules[mod.slot] : null;
      if (!eqMod) {
        kept.push(mod);
        continue;
      }
      const modReq = Math.max(1, Math.floor(Number(mod.reqLevel) || 1));
      const eqScore = getModulePowerScore(eqMod);
      const candScore = getModulePowerScore(mod);
      if (modReq > effLv && candScore > eqScore) {
        kept.push(mod);
        continue;
      }
      if (candScore <= eqScore) {
        const qDef = MODULE_QUALITIES[mod.quality] || MODULE_QUALITIES.standard;
        matterGained += qDef.salvageMatter;
        salvagedCount++;
      } else {
        kept.push(mod);
      }
    }
    state.moduleInventory = kept;
    if (matterGained > 0) _addMatter(meta, state, matterGained);
    if (salvagedCount > 0) _persist(meta);
    return { ok: true, salvagedCount, matterGained };
  }

  function saveLoadoutPreset(meta, presetIdx, customName = null) {
    const resolved = _resolveMeta(meta);
    if (!resolved) return { ok: false, reason: 'invalid_meta' };
    const { state } = resolved;
    const idx = Math.max(0, Math.min(2, Math.floor(Number(presetIdx) || 0)));
    if (!Array.isArray(state.loadoutPresets)) state.loadoutPresets = [null, null, null];
    const slots = {};
    for (const sk of ALL_SLOT_KEYS) {
      slots[sk] = state.equippedModules[sk] ? state.equippedModules[sk].uid : null;
    }
    const existing = state.loadoutPresets[idx];
    const name = (typeof customName === 'string' && customName.trim())
      ? customName.trim().slice(0, 18)
      : ((existing && existing.name) ? existing.name : `SET ${idx + 1}`);
    state.loadoutPresets[idx] = { name, slots };
    state.activePresetIndex = idx;
    _persist(meta);
    return { ok: true, presetIndex: idx, preset: state.loadoutPresets[idx] };
  }

  function applyLoadoutPreset(meta, presetIdx, opts = {}) {
    const resolved = _resolveMeta(meta);
    if (!resolved) return { ok: false, reason: 'invalid_meta' };
    const { state } = resolved;
    const idx = Math.max(0, Math.min(2, Math.floor(Number(presetIdx) || 0)));
    const preset = Array.isArray(state.loadoutPresets) ? state.loadoutPresets[idx] : null;
    if (!preset || !preset.slots) return { ok: false, reason: 'empty_preset' };

    let equippedCount = 0;
    for (const sk of ALL_SLOT_KEYS) {
      const targetUid = preset.slots[sk];
      if (!targetUid) continue;
      if (state.equippedModules[sk] && state.equippedModules[sk].uid === targetUid) {
        equippedCount++;
        continue;
      }
      const res = equipModule(meta, targetUid, sk, opts);
      if (res && res.ok) equippedCount++;
    }
    state.activePresetIndex = idx;
    _persist(meta);
    return { ok: true, presetIndex: idx, equippedCount };
  }

  function claimAllCompletedContracts(meta) {
    const resolved = _resolveMeta(meta);
    if (!resolved) return { ok: false, reason: 'invalid_meta', claimedCount: 0, totalMatter: 0, totalAttrPoints: 0 };
    const { state } = resolved;
    ensureContracts(meta);
    const completedIds = state.activeContracts.filter(c => c && c.completed).map(c => c.id);
    let claimedCount = 0;
    let totalMatter = 0;
    let totalAttrPoints = 0;
    for (const cid of completedIds) {
      const res = claimContract(meta, cid);
      if (res && res.ok) {
        claimedCount++;
        totalMatter += (res.rewards && res.rewards.matter) || 0;
        totalAttrPoints += (res.rewards && res.rewards.bonusAttributePoints) || 0;
      }
    }
    return { ok: true, claimedCount, totalMatter, totalAttrPoints };
  }

  function getBrokerCapsuleCost(meta) {
    const resolved = _resolveMeta(meta);
    const bought = resolved ? Math.max(0, Math.floor(Number(resolved.state.brokerCapsulesBought) || 0)) : 0;
    const phase = resolved ? _clampInt(resolved.state.maxUnlockedPhase || resolved.state.selectedPhase || 1, 1, 4, 1) : 1;
    if (bought === 0 && phase <= 1) return 55;
    const base = 55 + (phase - 1) * 90;
    const scaled = base * Math.pow(1.38, Math.min(bought, 35));
    return Math.min(5000000, Math.round(scaled / 5) * 5);
  }

  function buyBrokerCapsule(meta, rng = Math.random) {
    const resolved = _resolveMeta(meta);
    if (!resolved) return { ok: false, reason: 'invalid_meta' };
    const { state } = resolved;
    const cost = getBrokerCapsuleCost(meta);
    if (!_spendMatter(meta, state, cost)) {
      return { ok: false, reason: 'insufficient_matter', cost };
    }
    state.brokerCapsulesBought = Math.max(0, Math.floor(Number(state.brokerCapsulesBought) || 0)) + 1;

    const phase = _clampInt(state.maxUnlockedPhase || state.selectedPhase || 1, 1, 4, 1);
    let itemTier = phase;
    if (phase === 1 && rng() < 0.25) itemTier = 2;
    else if (phase === 2 && rng() < 0.30) itemTier = 3;
    else if (phase === 3 && rng() < 0.30) itemTier = 4;
    else if (phase === 4 && rng() < 0.35) itemTier = 3;

    const qRoll = rng();
    let quality = 'refined';
    if (qRoll >= 0.86) quality = 'signature';
    else if (qRoll >= 0.52) quality = 'harmonic';

    const brokerZ = Math.max(1, (state.globalLevel || 1) * 3);
    const mod = generateModule({ itemTier, quality, zoneLevel: brokerZ, rng });
    const jackpot = mod.quality === 'signature';
    const inventoryResult = addModuleToInventory(meta, mod);
    _persist(meta);
    return {
      ok: true,
      mod,
      jackpot,
      cost,
      nextCost: getBrokerCapsuleCost(meta),
      capsulesBought: state.brokerCapsulesBought,
      inventoryResult
    };
  }

  const SIGNAL_MATRIX_STAKE_CRYSTALS = 2;

  function createSignalMatrixBoard(rng = Math.random, opts = {}) {
    const phase = _clampInt(opts.phase || 1, 1, 4, 1);
    const globalLevel = Math.max(1, Math.floor(Number(opts.globalLevel) || 1));
    const matterAmt = 350 + phase * 150;
    const shardElement = SHARD_ELEMENTS[Math.floor(rng() * SHARD_ELEMENTS.length)] || 'fire';
    const shardTier = phase >= 3 ? 2 : 1;
    const shardAmount = phase >= 3 ? 1 : 2;

    let specialTile;
    if (rng() < 0.70) {
      const quality = rng() < 0.25 ? 'signature' : 'harmonic';
      const itemTier = Math.min(4, phase + (rng() < 0.35 ? 1 : 0));
      const zoneLevel = Math.max(1, globalLevel * 3);
      specialTile = {
        kind: 'module',
        isMine: false,
        isDud: false,
        quality,
        itemTier,
        zoneLevel,
        shortLabel: quality === 'signature' ? '★ SIG' : '★ GEAR',
        label: `${quality === 'signature' ? 'Signature' : 'Harmonic'} T${itemTier} Module`
      };
    } else {
      const keyId = FRACTURE_KEY_IDS[Math.floor(rng() * FRACTURE_KEY_IDS.length)] || 'dense_lattice';
      specialTile = {
        kind: 'fracture_key',
        isMine: false,
        isDud: false,
        keyId,
        bonusMatter: 250,
        shortLabel: '★ KEY',
        label: 'Fracture Key + 250 M'
      };
    }

    const tiles = [
      { kind: 'mine', isMine: true, isDud: false, shortLabel: '✕', label: 'Spike Mine' },
      { kind: 'mine', isMine: true, isDud: false, shortLabel: '✕', label: 'Spike Mine' },
      { kind: 'dud', isMine: false, isDud: true, shortLabel: '∅ DUD', label: 'Signal Dud (Niete)' },
      { kind: 'dud', isMine: false, isDud: true, shortLabel: '∅ DUD', label: 'Signal Dud (Niete)' },
      { kind: 'crystals', isMine: false, isDud: false, amount: 1, shortLabel: '+1◆', label: '+1 Crystal' },
      { kind: 'crystals', isMine: false, isDud: false, amount: 2, shortLabel: '+2◆', label: '+2 Crystals' },
      { kind: 'matter', isMine: false, isDud: false, amount: matterAmt, shortLabel: `+${matterAmt}M`, label: `+${matterAmt} Void Matter` },
      {
        kind: 'shard',
        isMine: false,
        isDud: false,
        element: shardElement,
        tier: shardTier,
        amount: shardAmount,
        shortLabel: `+${shardAmount} SHD`,
        label: `+${shardAmount} ${shardElement.toUpperCase()} T${shardTier} Shard`
      },
      specialTile
    ];

    for (let i = tiles.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = tiles[i];
      tiles[i] = tiles[j];
      tiles[j] = tmp;
    }

    return { stake: SIGNAL_MATRIX_STAKE_CRYSTALS, tiles };
  }

  function createEmptySignalMatrixPot() {
    return {
      crystals: 0,
      matter: 0,
      shards: [],
      modules: [],
      fractureKeys: [],
      duds: 0,
      safePicks: 0
    };
  }

  function applySignalMatrixTileToPot(pot, tile) {
    if (!pot || !tile || tile.isMine) return pot;
    pot.safePicks = (pot.safePicks || 0) + 1;
    if (tile.kind === 'dud' || tile.isDud) {
      pot.duds = (pot.duds || 0) + 1;
      return pot;
    }
    if (tile.kind === 'crystals') {
      pot.crystals = (pot.crystals || 0) + Math.max(0, Math.floor(Number(tile.amount) || 0));
      return pot;
    }
    if (tile.kind === 'matter') {
      pot.matter = (pot.matter || 0) + Math.max(0, Math.floor(Number(tile.amount) || 0));
      return pot;
    }
    if (tile.kind === 'shard') {
      if (!Array.isArray(pot.shards)) pot.shards = [];
      pot.shards.push({
        element: tile.element || 'fire',
        tier: tile.tier === 2 ? 2 : 1,
        amount: Math.max(1, Math.floor(Number(tile.amount) || 1))
      });
      return pot;
    }
    if (tile.kind === 'module') {
      if (!Array.isArray(pot.modules)) pot.modules = [];
      pot.modules.push({
        quality: tile.quality === 'signature' ? 'signature' : 'harmonic',
        itemTier: _clampInt(tile.itemTier || 1, 1, 4, 1),
        zoneLevel: Math.max(1, Math.floor(Number(tile.zoneLevel) || 3))
      });
      return pot;
    }
    if (tile.kind === 'fracture_key') {
      if (!Array.isArray(pot.fractureKeys)) pot.fractureKeys = [];
      if (tile.keyId) pot.fractureKeys.push(tile.keyId);
      pot.matter = (pot.matter || 0) + Math.max(0, Math.floor(Number(tile.bonusMatter) || 0));
    }
    return pot;
  }

  function formatSignalMatrixPot(pot) {
    if (!pot) return 'Empty Pot';
    const parts = [];
    if ((pot.crystals || 0) > 0) parts.push(`+${pot.crystals} ◆`);
    if ((pot.matter || 0) > 0) parts.push(`+${pot.matter} M`);
    const shardCount = Array.isArray(pot.shards)
      ? pot.shards.reduce((acc, s) => acc + Math.max(1, Number(s && s.amount) || 1), 0)
      : 0;
    if (shardCount > 0) parts.push(`+${shardCount} Shard${shardCount > 1 ? 's' : ''}`);
    if (Array.isArray(pot.modules) && pot.modules.length > 0) {
      const hasSig = pot.modules.some(m => m && m.quality === 'signature');
      parts.push(`${pot.modules.length} ${hasSig ? 'Signature' : 'Harmonic'} Gear`);
    }
    if (Array.isArray(pot.fractureKeys) && pot.fractureKeys.length > 0) {
      parts.push(`${pot.fractureKeys.length} Fracture Key${pot.fractureKeys.length > 1 ? 's' : ''}`);
    }
    if (parts.length === 0) return 'Empty Signal (Dud only)';
    return parts.join(', ');
  }

  function claimSignalMatrixPot(meta, pot, rng = Math.random) {
    const resolved = _resolveMeta(meta);
    if (!resolved || !pot) return { ok: false, reason: 'invalid_pot' };
    const { state } = resolved;

    const crystals = Math.max(0, Math.floor(Number(pot.crystals) || 0));
    const matter = Math.max(0, Math.floor(Number(pot.matter) || 0));

    if (crystals > 0) {
      if (typeof meta.addPremium === 'function') meta.addPremium(crystals);
      else if (meta.globalData) {
        meta.globalData.premiumCurrency = (meta.globalData.premiumCurrency || 0) + crystals;
      }
    }
    if (matter > 0) {
      if (typeof meta.addCurrency === 'function') meta.addCurrency(matter);
      else state.currency = (state.currency || 0) + matter;
    }

    let shardsAwarded = 0;
    if (Array.isArray(pot.shards)) {
      for (const s of pot.shards) {
        if (!s || !SHARD_ELEMENTS.includes(s.element)) continue;
        const count = Math.max(1, Math.floor(Number(s.amount) || 1));
        for (let i = 0; i < count; i++) {
          const r = addFrequencyShard(meta, s.element, s.tier === 2 ? 2 : 1);
          if (r && r.ok) shardsAwarded += 1;
        }
      }
    }

    const modulesAwarded = [];
    if (Array.isArray(pot.modules)) {
      for (const m of pot.modules) {
        if (!m) continue;
        const mod = generateModule({
          itemTier: m.itemTier || 1,
          quality: m.quality === 'signature' ? 'signature' : 'harmonic',
          zoneLevel: m.zoneLevel || 3,
          rng
        });
        const invRes = addModuleToInventory(meta, mod);
        modulesAwarded.push({ mod, inventoryResult: invRes });
      }
    }

    const fractureKeysAwarded = [];
    if (Array.isArray(pot.fractureKeys) && pot.fractureKeys.length > 0) {
      if (!state.fractureKeys || typeof state.fractureKeys !== 'object') {
        state.fractureKeys = { dense_lattice: 0, twin_wardens: 0, volatile_flux: 0 };
      }
      for (const rawKey of pot.fractureKeys) {
        const keyId = FRACTURE_KEY_DEFS[rawKey] ? rawKey : FRACTURE_KEY_IDS[0];
        state.fractureKeys[keyId] = Math.max(0, Math.floor(Number(state.fractureKeys[keyId]) || 0)) + 1;
        fractureKeysAwarded.push(keyId);
      }
    }

    _persist(meta);
    return {
      ok: true,
      crystals,
      matter,
      shardsAwarded,
      modulesAwarded,
      fractureKeysAwarded,
      summaryText: formatSignalMatrixPot(pot)
    };
  }

  function _createContract(type, seedIndex, phaseHint) {
    const phase = _clampInt(phaseHint, 1, 4, 1);
    const elIdx = seedIndex % SHARD_ELEMENTS.length;
    const targetElement = SHARD_ELEMENTS[elIdx];
    const sectorName = SECTOR_LABELS[targetElement] || targetElement;
    const rewardShardElement = SHARD_ELEMENTS[(seedIndex + 2) % SHARD_ELEMENTS.length];
    const rewardKeyId = FRACTURE_KEY_IDS[seedIndex % FRACTURE_KEY_IDS.length];
    const rewardMatter = 45 + phase * 20;

    let title = '';
    let desc = '';
    let target = 1;
    let contractElement = null;

    switch (type) {
      case 'kill_sector':
        target = 25 + phase * 10;
        contractElement = targetElement;
        title = `Purge ${sectorName}`;
        desc = `Neutralize ${target} hostiles inside ${sectorName}.`;
        break;
      case 'clear_shrines':
        target = 2;
        title = 'Stabilize Volatile Shrines';
        desc = 'Activate 2 Volatile Shrines in the field.';
        break;
      case 'defeat_boss':
        target = 1;
        contractElement = targetElement;
        title = `Defeat ${sectorName} Warden`;
        desc = `Eliminate the ${sectorName} Warden or Architect Boss.`;
        break;
      case 'reach_depth':
        target = 1 + phase;
        title = 'Singularity Descent';
        desc = `Reach Depth ${target} in Singularity Descent.`;
        break;
      case 'collect_vault':
      default:
        target = 1;
        title = 'Vault Recovery';
        desc = 'Open 1 Hidden Vault or Deep Beacon cache.';
        break;
    }

    return {
      id: `ctr_${type}_${seedIndex}_${_nextUid('c', Math.random)}`,
      type,
      title,
      desc,
      target,
      progress: 0,
      completed: false,
      targetElement: contractElement,
      rewardMatter,
      rewardAttrPoints: 1,
      rewardShardElement,
      rewardShardTier: 1,
      rewardKeyId
    };
  }

  function ensureContracts(meta) {
    const resolved = _resolveMeta(meta);
    if (!resolved) return [];
    const { state } = resolved;
    let changed = false;

    state.activeContracts = state.activeContracts.filter(
      c => c && typeof c === 'object' && CONTRACT_TYPES.includes(c.type)
    );

    const completedBase = Math.max(0, Math.floor(Number(state.completedContracts) || 0));
    const phaseHint = _clampInt(state.maxUnlockedPhase || 1, 1, 4, 1);

    let cursor = 0;
    while (state.activeContracts.length < 3) {
      const existingTypes = new Set(state.activeContracts.map(c => c.type));
      let chosenType = null;
      for (let offset = 0; offset < CONTRACT_TYPES.length; offset++) {
        const candidate = CONTRACT_TYPES[(completedBase + state.activeContracts.length + cursor + offset) % CONTRACT_TYPES.length];
        if (!existingTypes.has(candidate)) {
          chosenType = candidate;
          break;
        }
      }
      if (!chosenType) chosenType = CONTRACT_TYPES[state.activeContracts.length % CONTRACT_TYPES.length];
      state.activeContracts.push(
        _createContract(chosenType, completedBase + state.activeContracts.length + cursor, phaseHint)
      );
      cursor += 1;
      changed = true;
    }

    if (changed) _persist(meta);
    return state.activeContracts;
  }

  function recordContractEvent(meta, type, payload = {}) {
    const resolved = _resolveMeta(meta);
    if (!resolved || !CONTRACT_TYPES.includes(type)) return [];
    const { state } = resolved;
    ensureContracts(meta);

    let changed = false;
    const newlyCompleted = [];

    for (const contract of state.activeContracts) {
      if (contract.type !== type || contract.completed) continue;

      if (type === 'reach_depth') {
        const depth = Math.max(0, Math.floor(Number(payload.depth ?? payload.count) || 0));
        if (depth > contract.progress) {
          contract.progress = Math.min(contract.target, depth);
          changed = true;
        }
      } else {
        if (contract.targetElement && payload.element && payload.element !== contract.targetElement && !payload.anyElement) {
          continue;
        }
        const inc = Math.max(1, Math.floor(Number(payload.count) || 1));
        contract.progress = Math.min(contract.target, contract.progress + inc);
        changed = true;
      }

      if (contract.progress >= contract.target && !contract.completed) {
        contract.completed = true;
        newlyCompleted.push(contract);
        changed = true;
      }
    }

    if (changed) _persist(meta);
    return newlyCompleted;
  }

  function claimContract(meta, contractId) {
    const resolved = _resolveMeta(meta);
    if (!resolved) return { ok: false, reason: 'invalid_meta' };
    const { state } = resolved;
    ensureContracts(meta);

    const idx = state.activeContracts.findIndex(c => c && c.id === contractId);
    if (idx === -1) return { ok: false, reason: 'not_found' };

    const contract = state.activeContracts[idx];
    if (!contract.completed) return { ok: false, reason: 'incomplete' };

    _addMatter(meta, state, contract.rewardMatter);
    const attrReward = Math.max(1, Math.floor(Number(contract.rewardAttrPoints) || 1));
    if (meta && typeof meta.addBonusAttributePoints === 'function') {
      meta.addBonusAttributePoints(attrReward);
    } else {
      state.bonusAttributePoints = Math.max(0, Math.floor(Number(state.bonusAttributePoints) || 0)) + attrReward;
    }

    const shardEl = SHARD_ELEMENTS.includes(contract.rewardShardElement)
      ? contract.rewardShardElement
      : SHARD_ELEMENTS[0];
    state.frequencyShards[shardEl][0] += 1;

    const keyId = FRACTURE_KEY_DEFS[contract.rewardKeyId] ? contract.rewardKeyId : FRACTURE_KEY_IDS[0];
    state.fractureKeys[keyId] = Math.max(0, Math.floor(Number(state.fractureKeys[keyId]) || 0)) + 1;

    state.completedContracts = Math.max(0, Math.floor(Number(state.completedContracts) || 0)) + 1;
    state.activeContracts.splice(idx, 1);
    ensureContracts(meta);
    _persist(meta);

    return {
      ok: true,
      claimed: contract,
      rewards: {
        matter: contract.rewardMatter,
        bonusAttributePoints: attrReward,
        shard: { element: shardEl, tier: 1 },
        fractureKey: keyId
      },
      contracts: state.activeContracts
    };
  }

  function getEffectiveAttributes(meta, equippedOverride = null) {
    const resolved = _resolveMeta(meta);
    const spent = resolved ? resolved.state.spentAttributes : {};
    const equipped = equippedOverride || (resolved ? resolved.state.equippedModules : {});
    let allBonus = 0;

    if (equipped && typeof equipped === 'object') {
      for (const slot of ALL_SLOT_KEYS) {
        const mod = equipped[slot];
        if (!mod) continue;
        if (mod.signatureId && SIGNATURE_CATALOG[mod.signatureId]) {
          allBonus += SIGNATURE_CATALOG[mod.signatureId].effects.allAttributesBonus || 0;
        }
        if (mod.relicId && APEX_RELIC_CATALOG[mod.relicId]) {
          allBonus += APEX_RELIC_CATALOG[mod.relicId].effects.allAttributesBonus || 0;
        }
      }
    }

    const result = {};
    for (const key of ATTRIBUTE_KEYS) {
      result[key] = Math.max(0, Math.floor(Number(spent[key]) || 0)) + allBonus;
    }
    return result;
  }

  function _applyHarmonicSynergy(seq, current, stateAcc, statMult = 1.0) {
    if (!seq) return;
    if (!current.socketedElemBonuses) {
      current.socketedElemBonuses = {
        fire: 0, frost: 0, storm: 0, toxin: 0, blood: 0, holy: 0, earth: 0
      };
    }
    if (!current.harmonicTraits) {
      current.harmonicTraits = {
        plasmaSurge: 0,
        crystallineBastion: 0,
        bioSiphon: 0,
        solarEquilibrium: 0,
        purePenBonus: 0,
        pureFocusWeights: {},
        pureResonances: {},
        dualReactionMult: 1.0,
        dualStatusDurMult: 1.0
      };
    }
    const sm = Number.isFinite(statMult) && statMult > 0 ? statMult : 1.0;
    const effTier = _clampInt(seq.seqTier, 1, 3, 1);
    const aspectMult = Number.isFinite(seq.aspectPowerMult) && seq.aspectPowerMult > 0
      ? seq.aspectPowerMult
      : (effTier === 3 ? 1.28 : (effTier === 2 ? 1.15 : 1.0));
    if (seq.id && seq.id.startsWith('pure_') && seq.elements && seq.elements[0]) {
      const el = seq.elements[0];
      current.elemBonuses[el] = (current.elemBonuses[el] || 0) + seq.bonus * sm;
      current.socketedElemBonuses[el] = (current.socketedElemBonuses[el] || 0) + seq.bonus * sm;
      stateAcc.rawAttenuation += Math.round(15 * sm);
      const purePen = effTier === 3 ? 0.08 : (effTier === 2 ? 0.06 : 0.04);
      current.harmonicTraits.purePenBonus = (current.harmonicTraits.purePenBonus || 0) + purePen;
      current.harmonicTraits.pureFocusWeights[el] = Math.max(current.harmonicTraits.pureFocusWeights[el] || 1.0, 1.75);
      if (!current.harmonicTraits.pureResonances) current.harmonicTraits.pureResonances = {};
      current.harmonicTraits.pureResonances[el] = Math.max(current.harmonicTraits.pureResonances[el] || 0, aspectMult);
      return;
    }
    if (seq.id && seq.id.startsWith('dual_') && Array.isArray(seq.elements)) {
      for (const el of seq.elements) {
        current.elemBonuses[el] = (current.elemBonuses[el] || 0) + seq.bonus * sm;
        current.socketedElemBonuses[el] = (current.socketedElemBonuses[el] || 0) + seq.bonus * sm;
      }
      stateAcc.additiveDamagePct += 0.06 * sm;
      stateAcc.rawAttenuation += Math.round(10 * sm);
      const tierDual = effTier === 3 ? 0.18 : (effTier === 2 ? 0.15 : 0.12);
      const dupCnt = Math.max(1, Math.floor(Number(seq.duplicateCount) || 1));
      const dupExtra = dupCnt > 1 ? (dupCnt - 1) * 0.03 : 0;
      const prevBonus = Math.max(0, (current.harmonicTraits.dualReactionMult || 1.0) - 1.0);
      const addedBonus = prevBonus > 0 ? (tierDual * 0.5 + dupExtra) : (tierDual + dupExtra);
      current.harmonicTraits.dualReactionMult = _roundTo(Math.min(1.24, 1.0 + prevBonus + addedBonus), 3);
      current.harmonicTraits.dualStatusDurMult = 1.15;
      return;
    }
    switch (seq.id) {
      case 'fire+storm':
        current.elemBonuses.fire += seq.bonus * sm;
        current.elemBonuses.storm += seq.bonus * sm;
        current.socketedElemBonuses.fire += seq.bonus * sm;
        current.socketedElemBonuses.storm += seq.bonus * sm;
        stateAcc.additiveDamagePct += seq.bonus * sm;
        current.harmonicTraits.plasmaSurge = Math.max(current.harmonicTraits.plasmaSurge || 0, aspectMult);
        break;
      case 'frost+earth':
        current.elemBonuses.frost += seq.bonus * sm;
        current.elemBonuses.earth += seq.bonus * sm;
        current.socketedElemBonuses.frost += seq.bonus * sm;
        current.socketedElemBonuses.earth += seq.bonus * sm;
        current.shieldRechargeMult += seq.bonus * sm;
        stateAcc.rawAttenuation += Math.round(15 * sm);
        current.harmonicTraits.crystallineBastion = Math.max(current.harmonicTraits.crystallineBastion || 0, aspectMult);
        break;
      case 'blood+toxin':
        current.elemBonuses.blood += seq.bonus * sm;
        current.elemBonuses.toxin += seq.bonus * sm;
        current.socketedElemBonuses.blood += seq.bonus * sm;
        current.socketedElemBonuses.toxin += seq.bonus * sm;
        current.lifesteal = (current.lifesteal || 0) + seq.bonus * sm;
        current.harmonicTraits.bioSiphon = Math.max(current.harmonicTraits.bioSiphon || 0, aspectMult);
        break;
      case 'holy+fire':
        current.elemBonuses.holy += seq.bonus * sm;
        current.elemBonuses.fire += seq.bonus * sm;
        current.socketedElemBonuses.holy += seq.bonus * sm;
        current.socketedElemBonuses.fire += seq.bonus * sm;
        current.discoveryMult += seq.bonus * sm;
        current.burnDamageMult += seq.bonus * sm;
        current.harmonicTraits.solarEquilibrium = Math.max(current.harmonicTraits.solarEquilibrium || 0, aspectMult);
        break;
    }
  }

  function _applyImplicitStats(imp, current, stateAcc) {
    if (!imp || !imp.key) return;
    const applyOne = (k, val) => {
      const num = Number(val) || 0;
      if (!num) return;
      switch (k) {
        case 'damageFlat': current.damage += num; break;
        case 'critMultBonus': current.critMultiplier += num; break;
        case 'projSpeedFlat': current.projectileSpeed += num; break;
        case 'maxHpFlat': current.maxHp += num; break;
        case 'attenuationFlat': stateAcc.rawAttenuation += num; break;
        case 'fireCadencePct': stateAcc.additiveFireRatePct += num; break;
        case 'allElemBonus':
          for (const el of SHARD_ELEMENTS) {
            current.elemBonuses[el] = (current.elemBonuses[el] || 0) + num;
          }
          break;
      }
    };
    applyOne(imp.key, imp.value);
    if (imp.secondaryKey) applyOne(imp.secondaryKey, imp.secondaryValue);
  }

  function _applySynergyAffix(affix, current) {
    if (!affix || !affix.id || !current.synergyBonuses) return;
    const v = Number(affix.value) || 0;
    switch (affix.id) {
      case 'vs_burning': current.synergyBonuses.vsBurning += v; break;
      case 'vs_chilled': current.synergyBonuses.vsChilled += v; break;
      case 'vs_tox_shock': current.synergyBonuses.vsToxShock += v; break;
      case 'vs_bleed_holy': current.synergyBonuses.vsBleedHoly += v; break;
      case 'vs_petrified_exposed': current.synergyBonuses.vsPetrifiedExposed += v; break;
      case 'elite_slayer': current.synergyBonuses.eliteSlayer += v; break;
      case 'kill_haste': current.synergyBonuses.killHaste += v; break;
      case 'kinetic_nova':
        if (v > 0) {
          current.synergyBonuses.kineticNovaEvery = current.synergyBonuses.kineticNovaEvery
            ? Math.min(current.synergyBonuses.kineticNovaEvery, Math.round(v))
            : Math.round(v);
        }
        break;
    }
  }

  function _applyModuleProperty(prop, current, stateAcc) {
    if (!prop) return;
    const v = Number(prop.value) || 0;
    switch (prop.key) {
      case 'powerOutput': stateAcc.additiveDamagePct += v; break;
      case 'fireCadence': stateAcc.additiveFireRatePct += v; break;
      case 'vectorVelocity': current.projectileSpeed += v; break;
      case 'hullCapacity': current.maxHp += v; break;
      case 'barrierCapacity': current.bonusEnergyShield += v; break;
      case 'attenuationRating': stateAcc.rawAttenuation += v; break;
      case 'critFrequency': current.critChance += v; break;
      case 'vitalSiphon': current.vitalSiphon += v; break;
      case 'signalGain':
        current.pickupRange += v;
        current.discoveryMult += Number(prop.secondaryValue) || 0;
        break;
      case 'thrusterDrift': current.speed += v; break;
    }
  }

  function _applySignatureEffects(sig, current, stateAcc) {
    const fx = sig.effects || {};
    if (fx.burnDamageMultBonus) current.burnDamageMult += fx.burnDamageMultBonus;
    if (fx.fireRateMult) stateAcc.fireRateMult *= fx.fireRateMult;
    if (fx.bounceBonus) current.bounce += fx.bounceBonus;
    if (fx.chillOnHitSec) {
      current.signatureTraits.chillOnHitSec = Math.max(current.signatureTraits.chillOnHitSec || 0, fx.chillOnHitSec);
    }
    if (fx.projSpeedMult) stateAcc.projSpeedMult *= fx.projSpeedMult;
    if (fx.stormArcEvery) {
      current.signatureTraits.stormArcEvery = fx.stormArcEvery;
      current.signatureTraits.stormArcTargets = fx.stormArcTargets;
      current.signatureTraits.stormArcDmgFactor = fx.stormArcDmgFactor;
    }
    if (fx.damageMult) stateAcc.damageMult *= fx.damageMult;
    if (fx.hazardResistBonus) current.hazardResist = Math.min(0.85, current.hazardResist + fx.hazardResistBonus);
    if (fx.barrierBonus) current.bonusEnergyShield += fx.barrierBonus;
    if (fx.maxHpMult) stateAcc.maxHpMult *= fx.maxHpMult;
    if (fx.lowHullDmgBonus) {
      current.lowHullDmgMult += fx.lowHullDmgBonus;
      current.signatureTraits.lowHullThreshold = fx.lowHullThreshold;
    }
    if (fx.vitalSiphonBonus) current.vitalSiphon += fx.vitalSiphonBonus;
    if (fx.barrierMult) current.barrierMult *= fx.barrierMult;
    if (fx.attenuationBonus) stateAcc.rawAttenuation += fx.attenuationBonus;
    if (fx.shieldRechargeBonus) current.shieldRechargeMult += fx.shieldRechargeBonus;
    if (fx.moveSpeedMult) stateAcc.moveSpeedMult *= fx.moveSpeedMult;
    if (fx.pierceBonus) current.pierce += fx.pierceBonus;
    if (fx.knockbackBonus) current.knockbackMult += fx.knockbackBonus;
    if (fx.projectileCountBonus) current.projectileCount += fx.projectileCountBonus;
    if (fx.perProjectileFactor) current.signatureTraits.perProjectileFactor = fx.perProjectileFactor;
    if (fx.allAttributesBonus) {
      current.signatureTraits.allAttributesBonus = (current.signatureTraits.allAttributesBonus || 0) + fx.allAttributesBonus;
    }
    if (fx.starforgeLanceEvery) {
      current.signatureTraits.starforgeLanceEvery = fx.starforgeLanceEvery;
      current.signatureTraits.starforgeLanceDmgMult = fx.starforgeLanceDmgMult || 1.45;
    }
    if (fx.chronoPulseInterval) {
      current.signatureTraits.chronoPulseInterval = fx.chronoPulseInterval;
      current.signatureTraits.chronoPulseRadius = fx.chronoPulseRadius || 220;
    }
    if (fx.matterMultBonus) current.matterMult += fx.matterMultBonus;
    if (fx.discoveryBonus) current.discoveryMult += fx.discoveryBonus;
    if (fx.harvesterSurgeDmg) current.signatureTraits.harvesterSurgeDmg = fx.harvesterSurgeDmg;
  }

  function applyAttributesAndModules(current, meta, context = {}) {
    if (!current || typeof current !== 'object') return current;

    for (const k of ['damage', 'fireRate', 'projectileSpeed', 'maxHp', 'speed', 'critChance', 'pickupRange', 'bounce', 'pierce', 'projectileCount']) {
      if (typeof current[k] !== 'number' || !Number.isFinite(current[k])) current[k] = 0;
    }
    if (typeof current.critMultiplier !== 'number' || !Number.isFinite(current.critMultiplier)) {
      current.critMultiplier = 2.0;
    }

    current.damageMitigation = current.damageMitigation || 0;
    current.phaseEvasion = current.phaseEvasion || 0;
    current.discoveryMult = current.discoveryMult || 1.0;
    current.matterMult = current.matterMult || 1.0;
    current.vitalSiphon = current.vitalSiphon || 0;
    current.bonusEnergyShield = current.bonusEnergyShield || 0;
    current.signatureTraits = current.signatureTraits || {};
    current.synergyBonuses = {
      vsBurning: 0,
      vsChilled: 0,
      vsToxShock: 0,
      vsBleedHoly: 0,
      vsPetrifiedExposed: 0,
      eliteSlayer: 0,
      killHaste: 0,
      kineticNovaEvery: 0
    };
    current.burnDamageMult = current.burnDamageMult || 1.0;
    current.hazardResist = current.hazardResist || 0;
    current.shieldRechargeMult = current.shieldRechargeMult || 1.0;
    current.knockbackMult = current.knockbackMult || 1.0;
    current.lowHullDmgMult = current.lowHullDmgMult || 1.0;
    current.barrierMult = current.barrierMult || 1.0;
    current.harmonicSequences = current.harmonicSequences || [];
    current.socketedShardCount = 0;
    current.dominantShardElement = null;
    current.elemBonuses = current.elemBonuses || {
      fire: 0, frost: 0, storm: 0, toxin: 0, blood: 0, holy: 0, earth: 0
    };
    for (const el of SHARD_ELEMENTS) {
      if (typeof current.elemBonuses[el] !== 'number') current.elemBonuses[el] = 0;
    }
    current.socketedElemBonuses = {
      fire: 0, frost: 0, storm: 0, toxin: 0, blood: 0, holy: 0, earth: 0
    };
    current.harmonicPowerMult = 1.0;
    current.harmonicTraits = {
      plasmaSurge: 0,
      crystallineBastion: 0,
      bioSiphon: 0,
      solarEquilibrium: 0,
      purePenBonus: 0,
      pureFocusWeights: {},
      pureResonances: {},
      dualReactionMult: 1.0,
      dualStatusDurMult: 1.0
    };

    const resolved = _resolveMeta(meta);
    if (!resolved) return current;
    const { state } = resolved;
    const equipped = state.equippedModules || {};

    const attrs = getEffectiveAttributes(meta, equipped);
    current.appliedAttributes = attrs;

    const stateAcc = {
      additiveDamagePct: 0,
      additiveFireRatePct: 0,
      rawAttenuation: Number(context.extraRawAttenuation) || 0,
      damageMult: 1.0,
      fireRateMult: 1.0,
      projSpeedMult: 1.0,
      maxHpMult: 1.0,
      moveSpeedMult: 1.0
    };

    // 1. Apply 4 Core Attributes (with diminishing returns) & 15/30/50 Breakthrough Milestones
    const pDP = attrs.destructivePower;
    if (pDP > 0) {
      current.damage += 0.90 * pDP;
      stateAcc.additiveDamagePct += _hyp(pDP, 60, 0.65);
      current.knockbackMult += _hyp(pDP, 40, 0.6);
    }

    const pKC = attrs.kineticCadence;
    if (pKC > 0) {
      stateAcc.additiveFireRatePct += _hyp(pKC, 60, 0.70);
      current.projectileSpeed += 2.2 * pKC;
      current.phaseEvasion += _hyp(pKC, 105, 0.28);
    }

    const pSV = attrs.structuralVitality;
    if (pSV > 0) {
      current.maxHp += 12 * pSV;
      stateAcc.rawAttenuation += 2.2 * pSV;
    }

    const pSR = attrs.signalResonance;
    if (pSR > 0) {
      current.discoveryMult += _hyp(pSR, 55, 1.25);
      current.critChance += _hyp(pSR, 65, 0.34);
      current.matterMult += _hyp(pSR, 65, 0.55);
    }
    current.harmonicPowerMult = pSR > 0 ? _roundTo(1 + Math.min(0.32, _hyp(pSR, 50, 0.45)), 3) : 1.0;

    current.attributeMilestones = {
      dp15: pDP >= 15,
      dp30: pDP >= 30,
      dp50: pDP >= 50,
      kc15: pKC >= 15,
      kc30: pKC >= 30,
      kc50: pKC >= 50,
      sv15: pSV >= 15,
      sv30: pSV >= 30,
      sv50: pSV >= 50,
      sr15: pSR >= 15,
      sr30: pSR >= 30,
      sr50: pSR >= 50
    };

    // 2. Apply Equipped Modules, Slot Implicits, Synergy Affixes, Shards, Harmonic Sequences & Signatures/Relics
    const seqGroups = new Map();
    const socketCounts = {};
    for (const slot of ALL_SLOT_KEYS) {
      const mod = equipped[slot];
      if (!mod || typeof mod !== 'object') continue;

      const hasProps = Array.isArray(mod.properties) && mod.properties.length > 0;
      if (hasProps) {
        if (mod.implicit) {
          _applyImplicitStats(mod.implicit, current, stateAcc);
        }
        for (const prop of mod.properties) {
          _applyModuleProperty(prop, current, stateAcc);
        }
        if (mod.synergyAffix) {
          _applySynergyAffix(mod.synergyAffix, current);
        }
      }

      if (mod.stabilityPenalty > 0) {
        stateAcc.moveSpeedMult *= Math.max(0.5, 1 - mod.stabilityPenalty);
      }

      if (Array.isArray(mod.sockets)) {
        for (const socket of mod.sockets) {
          if (!socket || !SHARD_ELEMENTS.includes(socket.element)) continue;
          const bonus = SHARD_TIER_BONUSES[socket.tier === 2 ? 2 : 1];
          current.elemBonuses[socket.element] += bonus.elemDamage;
          current.socketedElemBonuses[socket.element] += bonus.elemDamage;
          stateAcc.rawAttenuation += bonus.attenuation;
          current.socketedShardCount += 1;
          socketCounts[socket.element] = (socketCounts[socket.element] || 0) + 1;
          if (!current.dominantShardElement) current.dominantShardElement = socket.element;
        }
        const seq = detectHarmonicSequence(mod);
        if (seq) {
          current.harmonicSequences.push(seq);
          const prev = seqGroups.get(seq.id);
          if (prev) {
            prev.count += 1;
            if ((seq.seqTier || 1) > prev.maxTier) prev.maxTier = seq.seqTier || 1;
          } else {
            seqGroups.set(seq.id, { seq, count: 1, maxTier: seq.seqTier || 1 });
          }
        }
      }

      if (mod.signatureId && SIGNATURE_CATALOG[mod.signatureId]) {
        _applySignatureEffects(SIGNATURE_CATALOG[mod.signatureId], current, stateAcc);
      }
      if (mod.relicId && APEX_RELIC_CATALOG[mod.relicId]) {
        _applySignatureEffects(APEX_RELIC_CATALOG[mod.relicId], current, stateAcc);
      }
    }

    for (const group of seqGroups.values()) {
      const effTier = Math.min(3, group.maxTier + group.count - 1);
      const effAspectMult = effTier === 3 ? 1.28 : (effTier === 2 ? 1.15 : 1.0);
      const statMult = Math.min(1.60, 1.0 + (group.count - 1) * 0.25);
      const effSeq = {
        ...group.seq,
        seqTier: effTier,
        aspectPowerMult: effAspectMult,
        duplicateCount: group.count
      };
      _applyHarmonicSynergy(effSeq, current, stateAcc, statMult);
    }

    if (current.socketedShardCount > 0) {
      let bestEl = current.dominantShardElement;
      let bestVal = -1;
      for (const el of SHARD_ELEMENTS) {
        const val = current.elemBonuses[el] || 0;
        if (val > bestVal) {
          bestVal = val;
          bestEl = el;
        }
      }
      current.dominantShardElement = bestEl;
    }

    // 2b. Passive Auto-Resonance from Frequency Shards + Biome Mastery Bonuses & Penetration
    const autoRes = getAutoResonanceBonuses(meta);
    if (autoRes.totalUnits > 0) {
      for (const el of SHARD_ELEMENTS) {
        if (autoRes.elemBonuses[el] > 0) {
          current.elemBonuses[el] = (current.elemBonuses[el] || 0) + autoRes.elemBonuses[el];
        }
      }
      stateAcc.rawAttenuation += autoRes.rawAttenuation;
      current.autoResonanceUnits = autoRes.totalUnits;
      if (!current.dominantShardElement && autoRes.dominantElement) {
        current.dominantShardElement = autoRes.dominantElement;
      }
    }

    let masteryPen = 0;
    if (meta && typeof meta.getBiomeMasterySummary === 'function') {
      const bm = meta.getBiomeMasterySummary();
      if (bm && bm.elemDamageBonuses) {
        for (const el of SHARD_ELEMENTS) {
          if (bm.elemDamageBonuses[el] > 0) {
            current.elemBonuses[el] = (current.elemBonuses[el] || 0) + bm.elemDamageBonuses[el];
          }
        }
        masteryPen = bm.elementalPenetration || 0;
      }
    }

    const attrPen = ((current.attributeMilestones && current.attributeMilestones.dp50) ? 0.08 : 0)
      + Math.min(0.14, (pSR || 0) * 0.003);
    const purePen = (current.harmonicTraits && current.harmonicTraits.purePenBonus) || 0;
    const rawPen = _roundTo((current.elementalPenetration || 0) + purePen + attrPen + masteryPen, 3);
    current.elementalPenetration = Math.min(0.40, rawPen);
    if (rawPen > 0.40) {
      const excessPen = rawPen - 0.40;
      const overflowBonus = _roundTo(Math.min(0.25, excessPen * 1.5), 3);
      const activeEls = SHARD_ELEMENTS.filter(el => (socketCounts[el] || 0) > 0);
      if (activeEls.length > 0) {
        const share = _roundTo(overflowBonus / activeEls.length, 3);
        for (const el of activeEls) {
          current.elemBonuses[el] = _roundTo((current.elemBonuses[el] || 0) + share, 3);
        }
      } else if (current.dominantShardElement && current.elemBonuses[current.dominantShardElement] != null) {
        current.elemBonuses[current.dominantShardElement] = _roundTo((current.elemBonuses[current.dominantShardElement] || 0) + overflowBonus, 3);
      }
    }

    // 3. Structural Vitality Barrier bonus when Barrier > 0 (from modules, Aegis Matrix, or Synthetic Singularity)
    const hasBarrier = current.bonusEnergyShield > 0
      || Boolean(current.specialEffects && (current.specialEffects.energyShield || current.specialEffects.chaosInoculation));
    if (pSV > 0 && hasBarrier) {
      current.bonusEnergyShield += 5 * pSV;
    }

    // 4. Finalize additive & multiplicative stat transforms
    current.damage = current.damage * (1 + stateAcc.additiveDamagePct) * stateAcc.damageMult;
    current.fireRate = current.fireRate * (1 + stateAcc.additiveFireRatePct) * stateAcc.fireRateMult;
    current.projectileSpeed = current.projectileSpeed * stateAcc.projSpeedMult;
    current.maxHp = current.maxHp * stateAcc.maxHpMult;
    current.speed = current.speed * stateAcc.moveSpeedMult;
    if (current.bonusEnergyShield > 0) {
      current.bonusEnergyShield = Math.max(0, Math.round(current.bonusEnergyShield * current.barrierMult));
    }

    // 5. Phase Attenuation Penalty & Damage Mitigation
    const activePhase = context.phase != null ? context.phase : (state.selectedPhase || 1);
    const singularityLevel = context.singularityLevel != null ? context.singularityLevel : (state.singularityLevel || 1);
    const phaseCfg = getPhaseConfig(activePhase, singularityLevel);
    const netAttenuation = stateAcc.rawAttenuation - (phaseCfg.attenuationPenalty || 0);
    const effectiveAttenuation = Math.max(0, netAttenuation);

    current.rawAttenuation = stateAcc.rawAttenuation;
    current.attenuationPenalty = phaseCfg.attenuationPenalty || 0;
    current.attenuationRating = netAttenuation;
    current.damageMitigation = effectiveAttenuation > 0
      ? Math.min(0.52, effectiveAttenuation / (effectiveAttenuation + 210))
      : 0;

    return current;
  }

  function getModulePowerScore(mod) {
    if (!mod || typeof mod !== 'object') return 0;
    const qWeight = { standard: 8, refined: 18, harmonic: 32, signature: 42, mythic: 56 }[mod.quality] || 8;
    const iLvl = Math.max(1, Number(mod.itemLevel) || (mod.itemTier || 1) * 10);
    const propCount = Array.isArray(mod.properties) ? mod.properties.length : 0;
    const filledSockets = Array.isArray(mod.sockets)
      ? mod.sockets.reduce((sum, s) => sum + (s ? (s.tier === 2 ? 12 : 6) : 0), 0)
      : 0;
    return Math.round(iLvl * 1.6 + qWeight + propCount * 5 + filledSockets + (mod.overdriven ? 14 : 0));
  }

  function getEquippedGearPower(meta) {
    const resolved = _resolveMeta(meta);
    if (!resolved || !resolved.state || !resolved.state.equippedModules) return 0;
    let total = 0;
    for (const mod of Object.values(resolved.state.equippedModules)) {
      if (mod) total += getModulePowerScore(mod);
    }
    return total;
  }

  const LORE_TRANSMISSIONS = [
    {
      id: 'biome_fire',
      category: 'biome',
      modeScope: 'overworld',
      speaker: 'SIGNAL',
      channelTag: '[VOID-INTERCEPT]',
      color: '#ff4422',
      title: 'Ember Rift',
      text: 'Thermal lattice spikes detected across fractured calderas. Residual ignite harmonics linger inside every molten seam.'
    },
    {
      id: 'biome_frost',
      category: 'biome',
      modeScope: 'overworld',
      speaker: 'SIGNAL',
      channelTag: '[VOID-INTERCEPT]',
      color: '#44aaff',
      title: 'Cryo Spire',
      text: 'Refracted cryo arrays lock motion along crystalline corridors. Even time-drift slows inside these sub-zero prisms.'
    },
    {
      id: 'biome_storm',
      category: 'biome',
      modeScope: 'overworld',
      speaker: 'SIGNAL',
      channelTag: '[VOID-INTERCEPT]',
      color: '#00eeff',
      title: 'Storm Conduit',
      text: 'High-voltage slipstreams arc between unshielded relay pylons. Step into the conduit lanes to outpace the pulse.'
    },
    {
      id: 'biome_toxin',
      category: 'biome',
      modeScope: 'overworld',
      speaker: 'SIGNAL',
      channelTag: '[VOID-INTERCEPT]',
      color: '#33ff66',
      title: 'Blight Basin',
      text: 'Volatile spore pockets saturate the lower honeycomb lattice. Prolonged exposure dissolves unattenuated hull plating.'
    },
    {
      id: 'biome_blood',
      category: 'biome',
      modeScope: 'overworld',
      speaker: 'SIGNAL',
      channelTag: '[VOID-INTERCEPT]',
      color: '#ff0055',
      title: 'Crimson Altar',
      text: 'Sanguine conduits throb beneath shattered ritual colonnades. Every siphon pulse answers sustained combat aggression.'
    },
    {
      id: 'biome_holy',
      category: 'biome',
      modeScope: 'overworld',
      speaker: 'SIGNAL',
      channelTag: '[VOID-INTERCEPT]',
      color: '#ffee88',
      title: 'Astral Choir',
      text: 'Suspended bastions hum with high-band harmonic resonance. Cross the starlit spans carefully above open void chasms.'
    },
    {
      id: 'biome_earth',
      category: 'biome',
      modeScope: 'overworld',
      speaker: 'SIGNAL',
      channelTag: '[VOID-INTERCEPT]',
      color: '#cc8844',
      title: 'Tectonic Vault',
      text: 'Dense basalt plates shift around heavy artillery bastions. Impact shockwaves echo across these reinforced gorges.'
    },
    {
      id: 'entity_archivist',
      category: 'entity',
      modeScope: 'overworld',
      speaker: 'ARCHIVIST',
      channelTag: '[ARCHIVE-ECHO]',
      color: '#00eeff',
      title: 'Echoes in the Static',
      text: 'Every felled construct writes a waveform back into my ledger. Bring me clean telemetry, and I will decode what the Lattice erased.'
    },
    {
      id: 'entity_artificer',
      category: 'entity',
      modeScope: 'overworld',
      speaker: 'ARTIFICER',
      channelTag: '[FORGE-SIGNAL]',
      color: '#ff00ff',
      title: 'Resonance Calibrated',
      text: 'Those wardens welded my forge offline, yet the harmonic core survived. Feed me shards and matter, and I will tune your frame past spec.'
    },
    {
      id: 'entity_broker',
      category: 'entity',
      modeScope: 'overworld',
      speaker: 'BROKER',
      channelTag: '[BLACK-CHANNEL]',
      color: '#ffd700',
      title: 'Unlisted Inventory',
      text: 'Nice timing out there, runner. Standard channels carry junk, but my black-market capsules hold hardware the Sanctum denies exists.'
    },
    {
      id: 'encounter_wanderer',
      category: 'encounter',
      modeScope: 'overworld',
      speaker: 'WANDERER',
      channelTag: '[DRIFT-VECTOR]',
      color: '#00ffaa',
      title: 'Signal Beyond the Grid',
      text: 'I uncoupled from the Megalattice cycles before its collapse. Take this shard, keep moving, and never mistake stillness for safety.'
    },
    {
      id: 'encounter_mythic_vault',
      category: 'encounter',
      modeScope: 'overworld',
      speaker: 'ARCHIVIST',
      channelTag: '[ARCHIVE-ECHO]',
      color: '#ffcc33',
      title: 'Apex Relic Unsealed',
      text: 'Vault seals broken on the outer rim. That relic carries pre-fracture architecture built to bend core combat laws.'
    },
    {
      id: 'citadel_first_clear',
      category: 'encounter',
      modeScope: 'overworld',
      speaker: 'SIGNAL',
      channelTag: '[VOID-INTERCEPT]',
      color: '#ffd700',
      title: 'Citadel Frequency Attuned',
      text: 'Guardian frequency silenced and folded into your core matrix. New elemental channels and Abyssal gates now respond to your signal.'
    },
    {
      id: 'encounter_nemesis',
      category: 'encounter',
      modeScope: 'overworld',
      speaker: 'BROKER',
      channelTag: '[BLACK-CHANNEL]',
      color: '#ff2266',
      title: 'Vendetta Signal Locked',
      text: 'That hunter logged your hull signature and climbed the food chain on it. Collect the bounty before it writes your name twice.'
    },
    {
      id: 'phase_1',
      category: 'phase',
      modeScope: 'overworld',
      speaker: 'SIGNAL',
      channelTag: '[VOID-INTERCEPT]',
      color: '#00ffff',
      title: 'Phase I: Harmonic',
      text: 'Baseline resonance holds across all seven sectors. Chart the outer monoliths while the Lattice still tolerates your wake.'
    },
    {
      id: 'phase_2',
      category: 'phase',
      modeScope: 'overworld',
      speaker: 'SIGNAL',
      channelTag: '[VOID-INTERCEPT]',
      color: '#00eeff',
      title: 'Phase II: Overclocked',
      text: 'Containment walls are bleeding across sector dividers. Cross-biome anomalies now hunt outside their native bands.'
    },
    {
      id: 'phase_3',
      category: 'phase',
      modeScope: 'overworld',
      speaker: 'SIGNAL',
      channelTag: '[VOID-INTERCEPT]',
      color: '#ffaa00',
      title: 'Phase III: Critical',
      text: 'Attenuation drag has surged past safe thresholds. Elite cadres carry dual lattice modifiers across every ring.'
    },
    {
      id: 'phase_4',
      category: 'phase',
      modeScope: 'overworld',
      speaker: 'SIGNAL',
      channelTag: '[VOID-INTERCEPT]',
      color: '#ff44ff',
      title: 'Phase IV: Singularity',
      text: 'Reality compression nears maximum density around the central spire. Only fully tuned builds endure the Singularity tide.'
    },
    {
      id: 'architect_phase2',
      category: 'architect',
      modeScope: 'overworld',
      speaker: 'ARCHITECT',
      channelTag: '[CORE-DIRECTIVE]',
      color: '#ffd700',
      title: 'Directive II: Overdrive',
      text: 'Variance exceeds tolerance. Deploying resonance pylons and auxiliary constructs to prune an unauthorized signal.'
    },
    {
      id: 'architect_phase3',
      category: 'architect',
      modeScope: 'overworld',
      speaker: 'ARCHITECT',
      channelTag: '[CORE-DIRECTIVE]',
      color: '#ff00ff',
      title: 'Directive III: Singularity',
      text: 'Sanctum protocols revoked. Collapsing all spare frequencies into terminal containment around your core.'
    },
    {
      id: 'architect_shattered',
      category: 'architect',
      modeScope: 'overworld',
      speaker: 'ARCHITECT',
      channelTag: '[CORE-DIRECTIVE]',
      color: '#ffd700',
      title: 'Megalattice Reboot',
      text: 'Sovereign node fractured, yet the deeper recursion stays intact. Higher Phase harmonics are already calibrating.'
    },
    {
      id: 'descent_crucible_entry',
      category: 'descent',
      modeScope: 'descent',
      speaker: 'SIGNAL',
      channelTag: '[CRUCIBLE-LOG]',
      color: '#ff22ee',
      title: 'Crucible Entry',
      text: 'Octagonal containment sealed around the lower core. No safe perimeter exists here, only escalating wave pressure.'
    },
    {
      id: 'descent_depth_5',
      category: 'descent',
      modeScope: 'descent',
      speaker: 'SIGNAL',
      channelTag: '[CRUCIBLE-LOG]',
      color: '#cc44ff',
      title: 'Crucible Depth 5',
      text: 'Depth five harmonic lock engaged. A Crucible Warden enters the octagon to stress-test your build under fire.'
    },
    {
      id: 'descent_depth_10',
      category: 'descent',
      modeScope: 'descent',
      speaker: 'SIGNAL',
      channelTag: '[CRUCIBLE-LOG]',
      color: '#ff3388',
      title: 'Crucible Depth 10',
      text: 'Depth ten telemetry breaches deep-core limits. Crucible gravity tightens as sovereign patterns converge.'
    }
  ].map(entry => Object.freeze(entry));

  const _LORE_BY_ID = Object.create(null);
  for (const entry of LORE_TRANSMISSIONS) {
    _LORE_BY_ID[entry.id] = entry;
  }

  function getLoreTransmission(id) {
    if (typeof id !== 'string' || !id) return null;
    return _LORE_BY_ID[id] || null;
  }

  function getLoreTransmissionsByCategory(category) {
    if (!category || category === 'all') return LORE_TRANSMISSIONS.slice();
    return LORE_TRANSMISSIONS.filter(t => t.category === category);
  }

  function getTransmissionProgress(unlockedIds = [], modeFilter = null) {
    const pool = modeFilter
      ? LORE_TRANSMISSIONS.filter(t => t.modeScope === modeFilter)
      : LORE_TRANSMISSIONS;
    const seen = new Set();
    if (unlockedIds && typeof unlockedIds[Symbol.iterator] === 'function') {
      for (const id of unlockedIds) {
        if (typeof id === 'string' && _LORE_BY_ID[id]) {
          seen.add(id);
        }
      }
    }
    let unlocked = 0;
    let overworldUnlocked = 0;
    let overworldTotal = 0;
    let descentUnlocked = 0;
    let descentTotal = 0;
    for (const t of LORE_TRANSMISSIONS) {
      const has = seen.has(t.id);
      if (t.modeScope === 'descent') {
        descentTotal += 1;
        if (has) descentUnlocked += 1;
      } else {
        overworldTotal += 1;
        if (has) overworldUnlocked += 1;
      }
    }
    for (const t of pool) {
      if (seen.has(t.id)) unlocked += 1;
    }
    const total = pool.length;
    const ratio = total > 0 ? unlocked / total : 0;
    return {
      unlocked,
      total,
      ratio,
      pct: Math.round(ratio * 100),
      byScope: {
        overworld: { unlocked: overworldUnlocked, total: overworldTotal },
        descent: { unlocked: descentUnlocked, total: descentTotal }
      }
    };
  }

  const SignalEchoes = (() => {
    const REACTIVE_ECHOES = Object.freeze([
      // Sanctum Entities: ARCHIVIST (4)
      {
        id: 'echo_archivist_ci',
        trigger: 'sanctum_entity',
        modeScope: 'overworld',
        speaker: 'ARCHIVIST',
        channelTag: '[ARCHIVE-ECHO]',
        color: '#00eeff',
        title: 'Singularity Frame',
        text: 'One hull unit anchored behind pure barrier math. Your waveform reads like a pre-fracture ghost.',
        priority: 10,
        conditions: { entityId: 'archivist', keystoneId: 'chaos_inoculation' }
      },
      {
        id: 'echo_archivist_bond',
        trigger: 'sanctum_entity',
        modeScope: 'overworld',
        speaker: 'ARCHIVIST',
        channelTag: '[ARCHIVE-ECHO]',
        color: '#00eeff',
        title: 'Autonomous Chorus',
        text: 'Two turrets speak where your emitter stays silent. Even the Lattice hesitates before dual vectors.',
        priority: 10,
        conditions: { entityId: 'archivist', keystoneId: 'ancestral_bond' }
      },
      {
        id: 'echo_archivist_phase',
        trigger: 'sanctum_entity',
        modeScope: 'overworld',
        speaker: 'ARCHIVIST',
        channelTag: '[ARCHIVE-ECHO]',
        color: '#00eeff',
        title: 'Lattice Compression',
        text: 'High-phase drift scrambles every outer sector archive. Return clean telemetry before the record tears.',
        priority: 6,
        conditions: { entityId: 'archivist', minPhase: 3 }
      },
      {
        id: 'echo_archivist_base',
        trigger: 'sanctum_entity',
        modeScope: 'overworld',
        speaker: 'ARCHIVIST',
        channelTag: '[ARCHIVE-ECHO]',
        color: '#00eeff',
        title: 'Ledger Open',
        text: 'Sector contracts await your combat feed. Every anomaly felled restores what the Lattice erased.',
        priority: 1,
        conditions: { entityId: 'archivist' }
      },
      // Sanctum Entities: ARTIFICER (4)
      {
        id: 'echo_artificer_fire',
        trigger: 'sanctum_entity',
        modeScope: 'overworld',
        speaker: 'ARTIFICER',
        channelTag: '[FORGE-SIGNAL]',
        color: '#ff00ff',
        title: 'Thermal Lock',
        text: 'Absolute Ignition burns every circuit monochrome. I can still tune that furnace past tolerance.',
        priority: 10,
        conditions: { entityId: 'artificer', keystoneId: 'avatar_of_fire' }
      },
      {
        id: 'echo_artificer_harmonic',
        trigger: 'sanctum_entity',
        modeScope: 'overworld',
        speaker: 'ARTIFICER',
        channelTag: '[FORGE-SIGNAL]',
        color: '#ff00ff',
        title: 'True Resonance',
        text: 'Those socketed shards sing in tight harmonic lock. Keep feeding the frame while the chord holds.',
        priority: 10,
        conditions: { entityId: 'artificer', hasHarmonicSequence: true }
      },
      {
        id: 'echo_artificer_glass',
        trigger: 'sanctum_entity',
        modeScope: 'overworld',
        speaker: 'ARTIFICER',
        channelTag: '[FORGE-SIGNAL]',
        color: '#ff00ff',
        title: 'Razor Margin',
        text: 'Overclocked Core leaves zero hull for error. One clean volley makes plating an obsolete debate.',
        priority: 8,
        conditions: { entityId: 'artificer', keystoneId: 'glass_cannon' }
      },
      {
        id: 'echo_artificer_base',
        trigger: 'sanctum_entity',
        modeScope: 'overworld',
        speaker: 'ARTIFICER',
        channelTag: '[FORGE-SIGNAL]',
        color: '#ff00ff',
        title: 'Anvil Warm',
        text: 'Shards and raw matter keep my coils singing. Drop a module on the bench and watch output climb.',
        priority: 1,
        conditions: { entityId: 'artificer' }
      },
      // Sanctum Entities: BROKER (4)
      {
        id: 'echo_broker_nemesis',
        trigger: 'sanctum_entity',
        modeScope: 'overworld',
        speaker: 'BROKER',
        channelTag: '[BLACK-CHANNEL]',
        color: '#ffd700',
        title: 'Open Bounty',
        text: 'A Nemesis carries your old hull signature out there. Claim that bounty before the hunter collects.',
        priority: 10,
        conditions: { entityId: 'broker', hasNemesis: true }
      },
      {
        id: 'echo_broker_streak',
        trigger: 'sanctum_entity',
        modeScope: 'overworld',
        speaker: 'BROKER',
        channelTag: '[BLACK-CHANNEL]',
        color: '#ffd700',
        title: 'Hot Streak',
        text: 'Clean extractions keep my private ledgers generous. Push deeper while the streak multiplier pays.',
        priority: 10,
        conditions: { entityId: 'broker', minStreak: 2 }
      },
      {
        id: 'echo_broker_bleed',
        trigger: 'sanctum_entity',
        modeScope: 'overworld',
        speaker: 'BROKER',
        channelTag: '[BLACK-CHANNEL]',
        color: '#ffd700',
        title: 'Crimson Margin',
        text: 'Hemorrhaging Nanobots trade burst spikes for relentless bleed. My buyers always respect sharp odds.',
        priority: 8,
        conditions: { entityId: 'broker', keystoneId: 'crimson_dance' }
      },
      {
        id: 'echo_broker_base',
        trigger: 'sanctum_entity',
        modeScope: 'overworld',
        speaker: 'BROKER',
        channelTag: '[BLACK-CHANNEL]',
        color: '#ffd700',
        title: 'Off-Grid Stock',
        text: 'My capsules bypass standard Lattice audits completely. Bring crystals if you want unlisted hardware.',
        priority: 1,
        conditions: { entityId: 'broker' }
      },
      // Wanderer Echo (2)
      {
        id: 'echo_wanderer_harmonic',
        trigger: 'wanderer_echo',
        modeScope: 'overworld',
        speaker: 'WANDERER',
        channelTag: '[DRIFT-VECTOR]',
        color: '#00ffaa',
        title: 'Shared Frequency',
        text: 'Your sockets echo the outer drift lanes I walked alone. Hold that rhythm when the rings tighten.',
        priority: 8,
        conditions: { hasHarmonicSequence: true }
      },
      {
        id: 'echo_wanderer_base',
        trigger: 'wanderer_echo',
        modeScope: 'overworld',
        speaker: 'WANDERER',
        channelTag: '[DRIFT-VECTOR]',
        color: '#00ffaa',
        title: 'Untethered Path',
        text: 'Another pass across the borderlands, runner. Take this shard and stay ahead of the enclosing tide.',
        priority: 1,
        conditions: {}
      },
      // Abyssal Rift (2)
      {
        id: 'echo_rift_fire',
        trigger: 'abyssal_rift',
        modeScope: 'overworld',
        speaker: 'SIGNAL',
        channelTag: '[VOID-INTERCEPT]',
        color: '#ff4422',
        title: 'Ember Rift Sealed',
        text: 'Thermal abyssal pressure vents cleanly into your core. Residual ash harmonics steady the outer rim.',
        priority: 8,
        conditions: { element: 'fire' }
      },
      {
        id: 'echo_rift_base',
        trigger: 'abyssal_rift',
        modeScope: 'overworld',
        speaker: 'SIGNAL',
        channelTag: '[VOID-INTERCEPT]',
        color: '#00eeff',
        title: 'Abyssal Rift Cleared',
        text: 'Outer-rim distortion collapsed and locked into your wake. Take the return beacon before pressure spikes.',
        priority: 1,
        conditions: {}
      },
      // Volatile Pact Fulfilled (2)
      {
        id: 'echo_pact_glass',
        trigger: 'pact_fulfilled',
        modeScope: 'overworld',
        speaker: 'BROKER',
        channelTag: '[BLACK-CHANNEL]',
        color: '#ffd700',
        title: 'Zero-Margin Pact',
        text: 'Twelve clean kills on a single hull unit takes nerve. That obelisk practically owes you interest.',
        priority: 8,
        conditions: { keystoneId: 'glass_cannon' }
      },
      {
        id: 'echo_pact_base',
        trigger: 'pact_fulfilled',
        modeScope: 'overworld',
        speaker: 'BROKER',
        channelTag: '[BLACK-CHANNEL]',
        color: '#ffd700',
        title: 'Pact Balanced',
        text: 'Not a single hull fracture during the ambush window. The black channel respects disciplined odds.',
        priority: 1,
        conditions: {}
      },
      // Citadel Clear (2)
      {
        id: 'echo_citadel_streak',
        trigger: 'citadel_clear',
        modeScope: 'overworld',
        speaker: 'SIGNAL',
        channelTag: '[VOID-INTERCEPT]',
        color: '#ffd700',
        title: 'Chain Resonance',
        text: 'Another Citadel beacon locks onto your extraction streak. Each silenced bastion weakens the central spire.',
        priority: 8,
        conditions: { minStreak: 2 }
      },
      {
        id: 'echo_citadel_base',
        trigger: 'citadel_clear',
        modeScope: 'overworld',
        speaker: 'SIGNAL',
        channelTag: '[VOID-INTERCEPT]',
        color: '#00eeff',
        title: 'Citadel Stabilized',
        text: 'Guardian frequency silenced across the sector bastion. The central spire registers one fewer anchor.',
        priority: 1,
        conditions: {}
      },
      // Architect Summon (2)
      {
        id: 'echo_architect_summon_phase',
        trigger: 'architect_summon',
        modeScope: 'overworld',
        speaker: 'ARCHITECT',
        channelTag: '[CORE-DIRECTIVE]',
        color: '#ff44ff',
        title: 'Recursive Escalation',
        text: 'Elevated phase harmonics detected at the spire. Containment escalates to sovereign combat telemetry.',
        priority: 8,
        conditions: { minPhase: 2 }
      },
      {
        id: 'echo_architect_summon_base',
        trigger: 'architect_summon',
        modeScope: 'overworld',
        speaker: 'ARCHITECT',
        channelTag: '[CORE-DIRECTIVE]',
        color: '#ff44ff',
        title: 'Directive Engaged',
        text: 'Seven Citadel locks severed at once. Stand inside the spire and answer sovereign convergence.',
        priority: 1,
        conditions: {}
      },
      // Architect Clear (2)
      {
        id: 'echo_architect_clear_phase',
        trigger: 'architect_clear',
        modeScope: 'overworld',
        speaker: 'ARCHITECT',
        channelTag: '[CORE-DIRECTIVE]',
        color: '#ff44ff',
        title: 'Recursion Intact',
        text: 'Another phase shell fractured under your volley. Deeper Megalattice frequencies are already waking.',
        priority: 8,
        conditions: { minPhase: 2 }
      },
      {
        id: 'echo_architect_clear_base',
        trigger: 'architect_clear',
        modeScope: 'overworld',
        speaker: 'ARCHITECT',
        channelTag: '[CORE-DIRECTIVE]',
        color: '#ff44ff',
        title: 'Sovereign Pruned',
        text: 'My spire frame collapses, yet the core protocol persists. Return when higher harmonics call.',
        priority: 1,
        conditions: {}
      },
      // Crucible Warden (2, strictly descent-scoped)
      {
        id: 'echo_crucible_deep',
        trigger: 'crucible_warden',
        modeScope: 'descent',
        speaker: 'SIGNAL',
        channelTag: '[CRUCIBLE-LOG]',
        color: '#ff3388',
        title: 'Deep Crucible Surge',
        text: 'Deep-core pressure spikes as a sovereign Warden locks the octagon. Hold your vector under crushing fire.',
        priority: 9,
        conditions: { minDepth: 10 }
      },
      {
        id: 'echo_crucible_warden',
        trigger: 'crucible_warden',
        modeScope: 'descent',
        speaker: 'SIGNAL',
        channelTag: '[CRUCIBLE-LOG]',
        color: '#cc44ff',
        title: 'Warden Pattern Locked',
        text: 'Octagon containment seals around a fresh Crucible Warden. Break its guard before the wave timer closes.',
        priority: 1,
        conditions: { minDepth: 5 }
      },
      // Vault Unsealed (6)
      {
        id: 'echo_vault_glass_cannon',
        trigger: 'vault_unsealed',
        modeScope: 'overworld',
        speaker: 'ARTIFICER',
        channelTag: '[FORGE-SIGNAL]',
        color: '#ff00ff',
        title: 'Overclocked Blueprint',
        text: 'That core strips every safety limiter in the blueprint. Socket it when speed outruns incoming fire.',
        priority: 8,
        conditions: { keystoneId: 'glass_cannon' }
      },
      {
        id: 'echo_vault_avatar_of_fire',
        trigger: 'vault_unsealed',
        modeScope: 'overworld',
        speaker: 'ARTIFICER',
        channelTag: '[FORGE-SIGNAL]',
        color: '#ff00ff',
        title: 'Thermal Convergence',
        text: 'Every secondary wavelength locks into pure flame here. My forge coils hum louder just reading it.',
        priority: 8,
        conditions: { keystoneId: 'avatar_of_fire' }
      },
      {
        id: 'echo_vault_chaos_inoculation',
        trigger: 'vault_unsealed',
        modeScope: 'overworld',
        speaker: 'ARCHIVIST',
        channelTag: '[ARCHIVE-ECHO]',
        color: '#00eeff',
        title: 'Barrier Axiom',
        text: 'Pre-fracture engineers wrote that cipher for one-unit hulls. Pure barrier math rejects poison outright.',
        priority: 8,
        conditions: { keystoneId: 'chaos_inoculation' }
      },
      {
        id: 'echo_vault_crimson_dance',
        trigger: 'vault_unsealed',
        modeScope: 'overworld',
        speaker: 'BROKER',
        channelTag: '[BLACK-CHANNEL]',
        color: '#ffd700',
        title: 'Sanguine Ledger',
        text: 'Layered nanobot bleeds turn prolonged duels profitable. Keep firing until armor buckles under interest.',
        priority: 8,
        conditions: { keystoneId: 'crimson_dance' }
      },
      {
        id: 'echo_vault_ancestral_bond',
        trigger: 'vault_unsealed',
        modeScope: 'overworld',
        speaker: 'ARCHIVIST',
        channelTag: '[ARCHIVE-ECHO]',
        color: '#00eeff',
        title: 'Silent Emitter',
        text: 'Two autonomous turrets inherit your trigger cadence. Even archived wardens struggle against crossfire.',
        priority: 8,
        conditions: { keystoneId: 'ancestral_bond' }
      },
      {
        id: 'echo_vault_base',
        trigger: 'vault_unsealed',
        modeScope: 'overworld',
        speaker: 'ARCHIVIST',
        channelTag: '[ARCHIVE-ECHO]',
        color: '#00eeff',
        title: 'Blueprint Decoded',
        text: 'Vault seals open and write fresh harmonics into your ledger. Every recovered schematic sharpens future runs.',
        priority: 1,
        conditions: {}
      },
      // Nemesis Slain (2)
      {
        id: 'echo_nemesis_repeat',
        trigger: 'nemesis_slain',
        modeScope: 'overworld',
        speaker: 'BROKER',
        channelTag: '[BLACK-CHANNEL]',
        color: '#ffd700',
        title: 'Repeat Vendetta',
        text: 'Another hunter scrubbed off the board. {callsign} learned too late that your hull pattern adapts faster.',
        priority: 8,
        conditions: { minNemesisKills: 2 }
      },
      {
        id: 'echo_nemesis_base',
        trigger: 'nemesis_slain',
        modeScope: 'overworld',
        speaker: 'BROKER',
        channelTag: '[BLACK-CHANNEL]',
        color: '#ffd700',
        title: 'Bounty Settled',
        text: 'Clean erase on {callsign}. Two crystals and a harmonic drop clear your tab on the black channel.',
        priority: 1,
        conditions: {}
      },
      // Courier Intercepted (1)
      {
        id: 'echo_courier_base',
        trigger: 'courier_intercepted',
        modeScope: 'overworld',
        speaker: 'BROKER',
        channelTag: '[BLACK-CHANNEL]',
        color: '#ffd700',
        title: 'Cargo Hijacked',
        text: 'That runner carried unlisted shards past sector checkpoints. Nice intercept before its beacon jumped.',
        priority: 1,
        conditions: {}
      },
      // Citadel Clear Element-Specific (7)
      {
        id: 'echo_citadel_fire',
        trigger: 'citadel_clear',
        modeScope: 'overworld',
        speaker: 'ARTIFICER',
        channelTag: '[FORGE-SIGNAL]',
        color: '#ff00ff',
        title: 'Caldera Venting',
        text: 'Pyroclast static drops out of the spire grid. Keep that residual ash heat feeding your next ignition build.',
        priority: 9,
        conditions: { element: 'fire' }
      },
      {
        id: 'echo_citadel_storm',
        trigger: 'citadel_clear',
        modeScope: 'overworld',
        speaker: 'ARTIFICER',
        channelTag: '[FORGE-SIGNAL]',
        color: '#ff00ff',
        title: 'Relay Grounded',
        text: 'Storm Conduit voltage arcs straight into your relay coils. That frequency cuts cooldown lag clean in half.',
        priority: 9,
        conditions: { element: 'storm' }
      },
      {
        id: 'echo_citadel_earth',
        trigger: 'citadel_clear',
        modeScope: 'overworld',
        speaker: 'ARTIFICER',
        channelTag: '[FORGE-SIGNAL]',
        color: '#ff00ff',
        title: 'Bastion Fractured',
        text: 'Tectonic armor yields under sustained impact kinetics. Salvage those basalt harmonics for heavy plating.',
        priority: 9,
        conditions: { element: 'earth' }
      },
      {
        id: 'echo_citadel_frost',
        trigger: 'citadel_clear',
        modeScope: 'overworld',
        speaker: 'ARCHIVIST',
        channelTag: '[ARCHIVE-ECHO]',
        color: '#00eeff',
        title: 'Prisms Unfrozen',
        text: 'Cryo Spire time-drift unwinds as its guardian shatters. Archived lattice routes open along the frozen span.',
        priority: 9,
        conditions: { element: 'frost' }
      },
      {
        id: 'echo_citadel_holy',
        trigger: 'citadel_clear',
        modeScope: 'overworld',
        speaker: 'ARCHIVIST',
        channelTag: '[ARCHIVE-ECHO]',
        color: '#00eeff',
        title: 'Choir Silenced',
        text: 'High-band Astral Choir tones settle into clear telemetry. Your barrier channels align with the starlit grid.',
        priority: 9,
        conditions: { element: 'holy' }
      },
      {
        id: 'echo_citadel_toxin',
        trigger: 'citadel_clear',
        modeScope: 'overworld',
        speaker: 'BROKER',
        channelTag: '[BLACK-CHANNEL]',
        color: '#ffd700',
        title: 'Spore Cache Cleared',
        text: 'Blight Basin containment pops open right on schedule. Smugglers pay double for pure toxin resonance.',
        priority: 9,
        conditions: { element: 'toxin' }
      },
      {
        id: 'echo_citadel_blood',
        trigger: 'citadel_clear',
        modeScope: 'overworld',
        speaker: 'BROKER',
        channelTag: '[BLACK-CHANNEL]',
        color: '#ffd700',
        title: 'Altar Ledger Settled',
        text: 'Crimson Altar pulses go quiet under your fire. High-risk siphon hardware always trades at peak margin.',
        priority: 9,
        conditions: { element: 'blood' }
      }
    ].map(entry => Object.freeze({
      ...entry,
      conditions: Object.freeze({ ...(entry.conditions || {}) })
    })));

    function _matchesConditions(cond, norm) {
      if (!cond) return true;
      if (cond.entityId !== undefined && cond.entityId !== norm.entityId) return false;
      if (cond.keystoneId !== undefined && !norm.keystoneSet.has(cond.keystoneId)) return false;
      if (cond.hasHarmonicSequence !== undefined && Boolean(cond.hasHarmonicSequence) !== norm.hasHarmonicSequence) return false;
      if (cond.hasNemesis !== undefined && Boolean(cond.hasNemesis) !== norm.hasNemesis) return false;
      if (cond.minStreak !== undefined && norm.streak < cond.minStreak) return false;
      if (cond.minPhase !== undefined && norm.phase < cond.minPhase) return false;
      if (cond.minDepth !== undefined && norm.depth < cond.minDepth) return false;
      if (cond.minNemesisKills !== undefined && norm.nemesisKills < cond.minNemesisKills) return false;
      if (cond.element !== undefined && cond.element !== norm.element) return false;
      return true;
    }

    /** Selects the highest-priority reactive echo deterministically without Math.random(). */
    function selectReactiveEcho(trigger, context = {}) {
      if (typeof trigger !== 'string' || !trigger) return null;
      const ctx = (context && typeof context === 'object') ? context : {};
      const modeScope = (ctx.mode === 'descent' || ctx.modeScope === 'descent' || ctx.isDescentMode)
        ? 'descent'
        : 'overworld';

      const keystoneSet = new Set();
      if (ctx.activeKeystoneIds && typeof ctx.activeKeystoneIds[Symbol.iterator] === 'function') {
        for (const k of ctx.activeKeystoneIds) {
          if (typeof k === 'string' && k) keystoneSet.add(k);
        }
      }
      if (typeof ctx.keystoneId === 'string' && ctx.keystoneId) {
        keystoneSet.add(ctx.keystoneId);
      }

      const norm = {
        entityId: typeof ctx.entityId === 'string' ? ctx.entityId.trim() : '',
        keystoneSet,
        hasHarmonicSequence: Boolean(ctx.hasHarmonicSequence),
        hasNemesis: Boolean(ctx.hasNemesis),
        streak: Math.max(0, Math.floor(Number(ctx.streak ?? ctx.extractionStreak) || 0)),
        phase: Math.max(1, Math.floor(Number(ctx.phase) || 1)),
        depth: Math.max(1, Math.floor(Number(ctx.depth ?? ctx.descentDepth) || 1)),
        nemesisKills: Math.max(0, Math.floor(Number(ctx.nemesisKills) || 0)),
        element: typeof ctx.element === 'string' ? ctx.element.trim().toLowerCase() : ''
      };

      const matches = [];
      for (const entry of REACTIVE_ECHOES) {
        if (entry.trigger === trigger && entry.modeScope === modeScope && _matchesConditions(entry.conditions, norm)) {
          matches.push(entry);
        }
      }
      if (matches.length === 0) return null;

      const seenSet = new Set();
      if (ctx.seenIds && typeof ctx.seenIds[Symbol.iterator] === 'function') {
        for (const id of ctx.seenIds) {
          if (typeof id === 'string' && id) seenSet.add(id);
        }
      }
      const unseen = matches.filter(e => !seenSet.has(e.id));
      let pool = unseen;
      if (pool.length === 0) {
        const lastId = typeof ctx.lastId === 'string' ? ctx.lastId : '';
        const withoutLast = (lastId && matches.length > 1) ? matches.filter(e => e.id !== lastId) : matches;
        pool = withoutLast.length > 0 ? withoutLast : matches;
      }

      let maxPriority = -Infinity;
      for (const e of pool) {
        const p = Number(e.priority) || 0;
        if (p > maxPriority) maxPriority = p;
      }
      const topTier = pool.filter(e => (Number(e.priority) || 0) === maxPriority);
      const runCount = Math.max(0, Math.floor(Number(ctx.runCount) || 0));
      const picked = topTier[runCount % topTier.length] || null;
      if (picked && typeof picked.text === 'string' && picked.text.includes('{callsign}')) {
        const rawCs = typeof ctx.callsign === 'string' ? ctx.callsign : '';
        const safeCallsign = rawCs
          .replace(/[.!?]+/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 24)
          .trim() || 'RIVAL';
        return Object.freeze({
          ...picked,
          text: picked.text.replace(/\{callsign\}/g, () => safeCallsign)
        });
      }
      return picked;
    }

    /** Pure deterministic post-run debrief resolver without mutating static lore registries. */
    function resolveSanctumDebrief(memory, context = {}) {
      if (!memory || typeof memory !== 'object' || Array.isArray(memory) || memory.acknowledged === true) return null;
      const { outcome, mode } = memory;
      if (!['architect_cleared', 'safe_extraction', 'extracted', 'defeat'].includes(outcome)) return null;
      if (!['overworld', 'daily', 'descent'].includes(mode)) return null;
      const ctx = (context && typeof context === 'object') ? context : {};
      const killerType = typeof memory.killerType === 'string' ? memory.killerType : '';
      const phase = Math.min(4, Math.max(1, Math.floor(Number(memory.phase ?? ctx.phase) || 1)));
      const streak = Math.min(9999, Math.max(0, Math.floor(Number(memory.streak ?? ctx.streak) || 0)));
      const depth = Math.min(9999, Math.max(0, Math.floor(Number(memory.descentDepth ?? ctx.depth) || 0)));
      const callsign = (typeof memory.callsign === 'string' ? memory.callsign : '')
        .replace(/[\x00-\x1F\x7F]+/g, ' ').replace(/[.!?]+/g, ' ').replace(/[^A-Za-z0-9 _:\-\/#]/g, '')
        .replace(/\s+/g, ' ').trim().slice(0, 24).trim() || 'RIVAL';
      const isDescent = mode === 'descent';
      const voices = {
        ARCHIVIST: ['[ARCHIVE-ECHO]', '#00eeff'],
        ARTIFICER: ['[FORGE-SIGNAL]', '#ff00ff'],
        BROKER: ['[BLACK-CHANNEL]', '#ffd700'],
        WANDERER: ['[DRIFT-VECTOR]', '#00ffaa'],
        ARCHITECT: ['[CORE-DIRECTIVE]', '#ff44ff'],
        SIGNAL: isDescent ? ['[CRUCIBLE-LOG]', '#ff3388'] : ['[VOID-INTERCEPT]', '#00eeff']
      };
      const pack = (id, speaker, title, text) => Object.freeze({
        id: `debrief_${mode}_${id}`, kind: 'debrief', speaker,
        channelTag: voices[speaker][0], color: voices[speaker][1],
        title, text, modeScope: isDescent ? 'descent' : 'overworld'
      });
      if (isDescent) {
        const atD = depth > 0 ? ` at Depth ${depth}` : '';
        if (outcome === 'safe_extraction' || outcome === 'extracted') {
          return pack('extract', 'SIGNAL', 'Crucible Return', `Crucible pull complete${atD}. Stabilize your frame before dropping back in.`);
        }
        if (outcome === 'architect_cleared') {
          return pack('clear', 'SIGNAL', 'Crucible Run Logged', 'Crucible seal logged. Stabilize your frame before dropping back in.');
        }
        if (killerType === 'crucible_warden') {
          return pack('warden', 'SIGNAL', 'Warden Fall Logged', `The Warden broke your line${atD || ' inside the Crucible'}. Tune your core and face the gate again.`);
        }
        if (killerType === 'hazard') {
          return pack('hazard', 'SIGNAL', 'Crucible Floor Breach', `Crucible floor hazards dropped your hull${atD}. Clear the ring before firing.`);
        }
        return pack('enemy', 'SIGNAL', 'Descent Signal Lost', `Hull lost inside the Crucible${atD}. Reset your cadence and drop deeper.`);
      }
      if (outcome === 'architect_cleared') {
        return pack('architect_clear', 'ARCHITECT', 'Sovereign Reboot', `Phase ${phase} spire dissolved under your fire. The core grid resets and tracks your next approach.`);
      }
      if (outcome === 'safe_extraction') {
        if (streak >= 3) return pack('safe_streak', 'BROKER', 'Hot Streak Logged', `Safe pull logged at streak ${streak}. Keep that clean haul moving and prices tilt your way.`);
        if (streak === 2) return pack('safe_double', 'BROKER', 'Double Haul Confirmed', 'Two clean pulls back to back. Your cargo ledger climbs fast across the outer channels.');
        return pack('safe_base', 'BROKER', 'Clean Haul Banked', 'Clean pull banked intact. Every recovered core raises the ceiling for your next drop.');
      }
      if (outcome === 'extracted') {
        return pack('extracted', 'WANDERER', 'Field Recall Logged', 'You broke orbit from the field intact. Next time let the beacon settle for the full payout.');
      }
      const defeats = {
        architect: ['defeat_architect', 'ARCHITECT', 'Containment Held', `Phase ${phase} geometry held against your hull. Adjust your vectors and challenge the spire again.`],
        nemesis: ['defeat_nemesis', 'SIGNAL', 'Rival Kill Confirmed', `Signal loss logged against ${callsign}. Reclaim your route and settle the active bounty.`],
        citadel: ['defeat_citadel', 'ARCHIVIST', 'Citadel Breach Failed', 'A citadel guardian broke your hull mid-push. Study its cadence and return with stronger shields.'],
        crucible_warden: ['defeat_warden', 'SIGNAL', 'Warden Signal Trace', 'A high-pressure warden ended your last push. Tune your defense before diving back in.'],
        hazard: ['defeat_hazard', 'ARTIFICER', 'Hazard Hull Failure', 'Arena hazards stripped your plating before the strike landed. Add resist or keep moving.'],
        enemy: ['defeat_enemy', 'ARCHIVIST', 'Hull Trace Recovered', 'Your frame dropped on the last sweep. Regroup here, tune your modules, and push again.']
      };
      const row = Object.prototype.hasOwnProperty.call(defeats, killerType) ? defeats[killerType] : defeats.enemy;
      return pack(row[0], row[1], row[2], row[3]);
    }

    const CUE_VOICES_OVERWORLD = Object.freeze({
      ARCHIVIST: Object.freeze(['[ARCHIVE-ECHO]', '#00eeff']),
      ARTIFICER: Object.freeze(['[FORGE-SIGNAL]', '#ff00ff']),
      BROKER: Object.freeze(['[BLACK-CHANNEL]', '#ffd700']),
      WANDERER: Object.freeze(['[DRIFT-VECTOR]', '#00ffaa']),
      ARCHITECT: Object.freeze(['[CORE-DIRECTIVE]', '#ff44ff']),
      SIGNAL: Object.freeze(['[VOID-INTERCEPT]', '#00eeff'])
    });
    const CUE_VOICES_DESCENT = Object.freeze({
      SIGNAL: Object.freeze(['[CRUCIBLE-LOG]', '#ff3388'])
    });

    function _freezeCue(id, kind, speaker, title, text, modeScope, tier = 0) {
      const table = modeScope === 'descent' ? CUE_VOICES_DESCENT : CUE_VOICES_OVERWORLD;
      const meta = table[speaker] || table.SIGNAL;
      const base = { id, kind, speaker, channelTag: meta[0], color: meta[1], title, text, modeScope };
      if (tier > 0) base.tier = tier;
      return Object.freeze(base);
    }

    const FRACTURE_CUES_DESCENT = Object.freeze({
      dense_lattice: _freezeCue('cue_fracture_descent_dense_lattice', 'fracture_entry', 'SIGNAL', 'Crucible Compression', 'Dense lattice surges fill the arena floor. Keep rotating and clear the heavier pack cadence.', 'descent'),
      twin_wardens: _freezeCue('cue_fracture_descent_twin_wardens', 'fracture_entry', 'SIGNAL', 'Dual Gate Signatures', 'Twin gatekeepers lock onto this descent key. Keep moving and drop both targets cleanly.', 'descent'),
      volatile_flux: _freezeCue('cue_fracture_descent_volatile_flux', 'fracture_entry', 'SIGNAL', 'Flux Floor Surge', 'Volatile flux accelerates the hazard pulse. Time your dashes between discharge rings.', 'descent')
    });

    const FRACTURE_CUES_OVERWORLD = Object.freeze({
      dense_lattice: _freezeCue('cue_fracture_overworld_dense_lattice', 'fracture_entry', 'ARCHIVIST', 'Lattice Density Spiked', 'Dense lattice pressure packs every lane tight. Hold spacing and bank the enriched yield.', 'overworld'),
      twin_wardens: _freezeCue('cue_fracture_overworld_twin_wardens', 'fracture_entry', 'WANDERER', 'Twin Signatures Active', 'Twin warden echoes lock the outer gates. Break both silhouettes for the harmonic cache.', 'overworld'),
      volatile_flux: _freezeCue('cue_fracture_overworld_volatile_flux', 'fracture_entry', 'ARTIFICER', 'Flux Containment Fractured', 'Volatile flux overcharges active hazard grids. Stay ahead of the surge and claim the yield.', 'overworld')
    });

    const MONOLITH_ATTUNED_CUES = Object.freeze({
      fire: _freezeCue('cue_monolith_attuned_fire', 'monolith_attuned', 'ARTIFICER', 'Ember Seal Attuned', 'The ember seal hums quiet; the ash is yours.', 'overworld'),
      frost: _freezeCue('cue_monolith_attuned_frost', 'monolith_attuned', 'ARCHIVIST', 'Cryo Seal Attuned', 'The prism rests clear; silence keeps its edge.', 'overworld'),
      storm: _freezeCue('cue_monolith_attuned_storm', 'monolith_attuned', 'ARTIFICER', 'Storm Seal Attuned', 'The circuit holds steady; the arc obeys you.', 'overworld'),
      toxin: _freezeCue('cue_monolith_attuned_toxin', 'monolith_attuned', 'BROKER', 'Basin Seal Attuned', 'The basin lies tame; spores answer your line.', 'overworld'),
      blood: _freezeCue('cue_monolith_attuned_blood', 'monolith_attuned', 'BROKER', 'Altar Seal Attuned', 'The altar beat slows; its tithe is paid.', 'overworld'),
      holy: _freezeCue('cue_monolith_attuned_holy', 'monolith_attuned', 'ARCHIVIST', 'Choir Seal Attuned', 'The choir settles true; the sky stays clear.', 'overworld'),
      earth: _freezeCue('cue_monolith_attuned_earth', 'monolith_attuned', 'ARTIFICER', 'Vault Seal Attuned', 'The basalt rings calm; the vault stands open.', 'overworld')
    });

    /** Pure deterministic world-state cue resolver for Fracture Keys, Conduit progress, and attuned monolith whispers. */
    function resolveWorldStateCue(kind, context = {}) {
      if (typeof kind !== 'string' || !kind) return null;
      const ctx = (context && typeof context === 'object' && !Array.isArray(context)) ? context : {};
      const isDescent = ctx.mode === 'descent' || ctx.modeScope === 'descent' || ctx.isDescentMode === true;

      if (kind === 'fracture_entry') {
        const rawKey = typeof (ctx.fractureKeyId ?? ctx.keyId) === 'string' ? String(ctx.fractureKeyId ?? ctx.keyId).trim() : '';
        if (!rawKey || !Object.prototype.hasOwnProperty.call(FRACTURE_KEY_DEFS, rawKey)) return null;
        return isDescent ? (FRACTURE_CUES_DESCENT[rawKey] || null) : (FRACTURE_CUES_OVERWORLD[rawKey] || null);
      }

      if (kind === 'conduit_progress') {
        if (isDescent) return null;
        const rawCount = Number(ctx.conqueredCount);
        if (!Number.isFinite(rawCount) || Math.floor(rawCount) <= 0) return null;
        const count = Math.min(7, Math.max(1, Math.floor(rawCount)));
        const phase = Math.min(4, Math.max(1, Math.floor(Number(ctx.phase) || 1)));
        if (count >= 7) {
          return _freezeCue(
            `cue_conduit_t3_p${phase}`,
            'conduit_progress',
            'ARCHITECT',
            'Seven Seals Unbound',
            `All 7 Phase ${phase} seals lock at the conduit core. Hold the ring and face the sovereign vector.`,
            'overworld',
            3
          );
        }
        if (count >= 4) {
          return _freezeCue(
            `cue_conduit_t2_p${phase}`,
            'conduit_progress',
            'BROKER',
            'Lattice Ring Narrowing',
            `${count} of 7 seals lock in Phase ${phase}. The harmonic ring closes on the sovereign core.`,
            'overworld',
            2
          );
        }
        const t1Lead = count === 1
          ? `Seal 1 of 7 aligns in Phase ${phase}.`
          : `${count} of 7 seals align in Phase ${phase}.`;
        return _freezeCue(
          `cue_conduit_t1_p${phase}`,
          'conduit_progress',
          'ARCHIVIST',
          'First Seals Aligned',
          `${t1Lead} Break the remaining citadels to open the spire.`,
          'overworld',
          1
        );
      }

      if (kind === 'monolith_attuned') {
        if (isDescent) return null;
        const el = typeof ctx.element === 'string' ? ctx.element.trim().toLowerCase() : '';
        return Object.prototype.hasOwnProperty.call(MONOLITH_ATTUNED_CUES, el) ? MONOLITH_ATTUNED_CUES[el] : null;
      }

      return null;
    }

    const ARCHITECT_KEYSTONE_PRIORITY = Object.freeze([
      'avatar_of_fire',
      'chaos_inoculation',
      'ancestral_bond',
      'glass_cannon',
      'crimson_dance'
    ]);

    function _freezeBossBark(id, eventKind, speaker, color, text) {
      return Object.freeze({ id, eventKind, speaker, color, text });
    }

    const ARCHITECT_ENTRY_BARKS = Object.freeze({
      avatar_of_fire: _freezeBossBark(
        'bark_architect_entry_avatar_of_fire',
        'architect_entry',
        'THE ARCHITECT',
        '#ffd700',
        'Thermal conversion detected; your narrow flame still bends to my grid.'
      ),
      chaos_inoculation: _freezeBossBark(
        'bark_architect_entry_chaos_inoculation',
        'architect_entry',
        'THE ARCHITECT',
        '#ffd700',
        'One hull point remains; precision alone separates your frame from silence.'
      ),
      ancestral_bond: _freezeBossBark(
        'bark_architect_entry_ancestral_bond',
        'architect_entry',
        'THE ARCHITECT',
        '#ffd700',
        'Proxies fight in your place; I will measure the builder behind the echo.'
      ),
      glass_cannon: _freezeBossBark(
        'bark_architect_entry_glass_cannon',
        'architect_entry',
        'THE ARCHITECT',
        '#ffd700',
        'All armor traded for velocity; one clean vector ends this experiment.'
      ),
      crimson_dance: _freezeBossBark(
        'bark_architect_entry_crimson_dance',
        'architect_entry',
        'THE ARCHITECT',
        '#ffd700',
        'Layered bleed vectors logged; open fractures still obey my containment lattice.'
      ),
      harmonic: _freezeBossBark(
        'bark_architect_entry_harmonic',
        'architect_entry',
        'THE ARCHITECT',
        '#ffd700',
        'Harmonic resonance active; let us test if melody survives containment.'
      ),
      returning: _freezeBossBark(
        'bark_architect_entry_returning',
        'architect_entry',
        'THE ARCHITECT',
        '#ffd700',
        'Prior breach logged; the spire remembers every vector you brought.'
      ),
      base: _freezeBossBark(
        'bark_architect_entry_base',
        'architect_entry',
        'THE ARCHITECT',
        '#ffd700',
        'Step inside the containment grid; show me if your build deserves an answer.'
      )
    });

    const ARCHITECT_ENTRY_PHASE_BARKS = Object.freeze({
      2: _freezeBossBark(
        'bark_architect_entry_p2',
        'architect_entry',
        'THE ARCHITECT',
        '#ffd700',
        'Phase 2 lattice online; your last clear bought you tighter geometry.'
      ),
      3: _freezeBossBark(
        'bark_architect_entry_p3',
        'architect_entry',
        'THE ARCHITECT',
        '#ffd700',
        'Phase 3 horizon armed; every margin you leaned on has been pruned.'
      ),
      4: _freezeBossBark(
        'bark_architect_entry_p4',
        'architect_entry',
        'THE ARCHITECT',
        '#ffd700',
        'Phase 4 apex sealed; nothing inside this grid leaves unmeasured.'
      )
    });

    const TURRET_OVERLOAD_BARKS = Object.freeze({
      first: _freezeBossBark(
        'bark_turret_overload_1',
        'turret_overload_expose',
        'THE ARCHITECT',
        '#00ffaa',
        'Clever deflection; turning my own pylons inward buys you one brief window.'
      ),
      repeat: _freezeBossBark(
        'bark_turret_overload_2',
        'turret_overload_expose',
        'THE ARCHITECT',
        '#00ffaa',
        'Again with my perimeter nodes—you are rewriting the arena mid-test.'
      )
    });

    const WALL_SLAM_BARKS = Object.freeze({
      architect: _freezeBossBark(
        'bark_wall_slam_architect',
        'wall_slam_expose',
        'THE ARCHITECT',
        '#ffd700',
        'A crude wall impact; enjoy that brief fracture while it lasts.'
      ),
      crucible_warden: _freezeBossBark(
        'bark_wall_slam_crucible_warden',
        'wall_slam_expose',
        'CRUCIBLE WARDEN',
        '#ff44ff',
        'Hull breach logged—resetting vector before the gate drops.'
      ),
      fire: _freezeBossBark(
        'bark_wall_slam_citadel_fire',
        'wall_slam_expose',
        'PYRE WARDEN',
        '#ff5522',
        'The furnace shakes, never yields—press forward while ash blinds you.'
      ),
      frost: _freezeBossBark(
        'bark_wall_slam_citadel_frost',
        'wall_slam_expose',
        'CRYO SENTINEL',
        '#44ddff',
        'Rime fractures under impact; still, the cold closes faster.'
      ),
      storm: _freezeBossBark(
        'bark_wall_slam_citadel_storm',
        'wall_slam_expose',
        'STORM CONDUIT',
        '#ffdd00',
        'That shock broke my rail, not the surge coiled beneath it.'
      ),
      toxin: _freezeBossBark(
        'bark_wall_slam_citadel_toxin',
        'wall_slam_expose',
        'BLIGHT KEEPER',
        '#33ff66',
        'Crack the shell and breathe what spills from the basin wall.'
      ),
      blood: _freezeBossBark(
        'bark_wall_slam_citadel_blood',
        'wall_slam_expose',
        'CRIMSON ALTAR',
        '#ff0055',
        'Impact cracked the altar rim; the crimson ledger collects twice back.'
      ),
      holy: _freezeBossBark(
        'bark_wall_slam_citadel_holy',
        'wall_slam_expose',
        'ASTRAL CHOIR',
        '#ffee88',
        'A jarring chord against the wall, yet the hymn endures.'
      ),
      earth: _freezeBossBark(
        'bark_wall_slam_citadel_earth',
        'wall_slam_expose',
        'TECTONIC VAULT',
        '#cc8844',
        'Basalt chipped against basalt—only the tremor answers now.'
      )
    });

    /** Pure deterministic, RNG-free boss bark resolver for Architect entry, turret overload, and wall-slam exposes. */
    function resolveBossBark(eventKind, context = {}) {
      if (typeof eventKind !== 'string' || !eventKind) return null;
      const ctx = (context && typeof context === 'object' && !Array.isArray(context)) ? context : {};

      if (eventKind === 'architect_entry') {
        const rawIds = Array.isArray(ctx.activeKeystoneIds) ? ctx.activeKeystoneIds : [];
        for (let i = 0; i < ARCHITECT_KEYSTONE_PRIORITY.length; i++) {
          const k = ARCHITECT_KEYSTONE_PRIORITY[i];
          if (rawIds.indexOf(k) !== -1) return ARCHITECT_ENTRY_BARKS[k];
        }
        if (ctx.hasHarmonicSequence === true) return ARCHITECT_ENTRY_BARKS.harmonic;
        const rawPhase = Number(ctx.phase);
        const phase = Number.isFinite(rawPhase) ? Math.min(4, Math.max(1, Math.floor(rawPhase))) : 1;
        const rawDefeated = Number(ctx.architectDefeatedPhase);
        const defeatedPhase = Number.isFinite(rawDefeated) ? Math.min(4, Math.max(0, Math.floor(rawDefeated))) : 0;
        if (phase >= 2) return ARCHITECT_ENTRY_PHASE_BARKS[phase] || ARCHITECT_ENTRY_BARKS.returning;
        if (defeatedPhase >= 1) return ARCHITECT_ENTRY_BARKS.returning;
        return ARCHITECT_ENTRY_BARKS.base;
      }

      if (eventKind === 'turret_overload_expose') {
        const rawCount = Number(ctx.overloadCount);
        const overloadCount = Number.isFinite(rawCount) ? Math.max(1, Math.floor(rawCount)) : 1;
        return overloadCount <= 1 ? TURRET_OVERLOAD_BARKS.first : TURRET_OVERLOAD_BARKS.repeat;
      }

      if (eventKind === 'wall_slam_expose') {
        if (ctx.isArchitectBoss === true) return WALL_SLAM_BARKS.architect;
        if (ctx.isCrucibleWarden === true) return WALL_SLAM_BARKS.crucible_warden;
        const el = typeof ctx.monolithElement === 'string' ? ctx.monolithElement.trim().toLowerCase() : '';
        if (el && el !== 'architect' && el !== 'crucible_warden' && Object.prototype.hasOwnProperty.call(WALL_SLAM_BARKS, el)) {
          return WALL_SLAM_BARKS[el];
        }
        return null;
      }

      return null;
    }

    return Object.freeze({
      REACTIVE_ECHOES,
      selectReactiveEcho,
      resolveSanctumDebrief,
      resolveWorldStateCue,
      resolveBossBark
    });
  })();

  const BOSS_INTERCEPTS = Object.freeze({
    citadel_fire: Object.freeze({ id: 'citadel_fire', speaker: 'PYRE WARDEN', color: '#ff5522', text: 'Your coolant lines boil before you touch the flame core.' }),
    citadel_frost: Object.freeze({ id: 'citadel_frost', speaker: 'CRYO SENTINEL', color: '#44ddff', text: 'Motion is a transient flaw. Stand still and crystallize.' }),
    citadel_storm: Object.freeze({ id: 'citadel_storm', speaker: 'STORM CONDUIT', color: '#ffdd00', text: 'Every dodged arc only charges the next discharge manifold.' }),
    citadel_toxin: Object.freeze({ id: 'citadel_toxin', speaker: 'BLIGHT KEEPER', color: '#33ff66', text: 'Even titanium chassis corrode inside the basin floor.' }),
    citadel_blood: Object.freeze({ id: 'citadel_blood', speaker: 'CRIMSON ALTAR', color: '#ff0055', text: 'Every strike against my altar pays the crimson tithe.' }),
    citadel_holy: Object.freeze({ id: 'citadel_holy', speaker: 'ASTRAL CHOIR', color: '#ffee88', text: 'Harmonic resonance judges the dissonance in your core.' }),
    citadel_earth: Object.freeze({ id: 'citadel_earth', speaker: 'TECTONIC VAULT', color: '#cc8844', text: 'Basalt plates endure long after stray sparks burn out.' }),
    architect_p2: Object.freeze({ id: 'architect_p2', speaker: 'THE ARCHITECT', color: '#ffd700', text: 'Phase Two engaged. Calibrating containment vectors around your silhouette.' }),
    architect_p3: Object.freeze({ id: 'architect_p3', speaker: 'THE ARCHITECT', color: '#00eeff', text: 'Prism shields deployed. Brute fire fails where geometry fractures.' }),
    architect_p4: Object.freeze({ id: 'architect_p4', speaker: 'THE ARCHITECT', color: '#aa44ff', text: 'Lattice integrity collapsing—converting arena mass into lethal orbitals.' }),
    architect_p5: Object.freeze({ id: 'architect_p5', speaker: 'THE ARCHITECT', color: '#ff00ff', text: 'Singularity Apex! No vector remains beyond my horizon!' }),
    nemesis_hunt: Object.freeze({ id: 'nemesis_hunt', speaker: 'NEMESIS', color: '#ff2266', text: 'Telemetry matched. Collecting the rest of your frame now.' }),
    nemesis_veteran: Object.freeze({ id: 'nemesis_veteran', speaker: 'NEMESIS', color: '#ff2266', text: 'You failed to hold this sector before. Nothing has changed.' }),
    courier_spotted: Object.freeze({ id: 'courier_spotted', speaker: 'SIGNAL COURIER', color: '#00ffff', text: 'Priority cache flagged—rerouting before hostile intercept!' }),
    crucible_warden_5: Object.freeze({ id: 'crucible_warden_5', speaker: 'CRUCIBLE WARDEN', color: '#ff44ff', text: 'Depth Five gatekeeper online. Prove your build holds under compression.' }),
    crucible_warden_10: Object.freeze({ id: 'crucible_warden_10', speaker: 'APEX WARDEN', color: '#ff22ee', text: 'Depth Ten singularity anchor locked. Survive the crucible convergence!' })
  });

  function getBossIntercept(key) {
    if (typeof key !== 'string') return null;
    const clean = key.trim();
    return BOSS_INTERCEPTS[clean] || null;
  }

  function compactInPlace(arr, shouldRemoveFn, onRemoveFn) {
    if (!Array.isArray(arr) || typeof shouldRemoveFn !== 'function') return arr;
    const hasOnRemove = typeof onRemoveFn === 'function';
    let writeIdx = 0;
    for (let i = 0; i < arr.length; i++) {
      const item = arr[i];
      if (!shouldRemoveFn(item, i, arr)) {
        arr[writeIdx++] = item;
      } else if (hasOnRemove && item != null) {
        onRemoveFn(item, i, arr);
      }
    }
    arr.length = writeIdx;
    return arr;
  }

  const createCombatBatchRenderer = (() => {
    const TWO_PI = Math.PI * 2;
    const ALPHA_BINS = Object.freeze([0.25, 0.5, 0.75, 1.0]);
    const MAX_COLOR_BUCKETS = 64;
    const MAX_ORB_BUCKETS = 16;
    const CULL_PAD = 120;

    function _createBucket(color, alpha) {
      return { color, alpha, items: [], count: 0, active: false };
    }

    function _resetBucket(bucket) {
      const items = bucket.items;
      const len = bucket.count;
      for (let i = 0; i < len; i++) items[i] = null;
      bucket.count = 0;
      bucket.active = false;
    }

    function _clearBucketFully(bucket) {
      bucket.items.length = 0;
      bucket.count = 0;
      bucket.active = false;
    }

    function _getAlphaBinIndex(life) {
      if (!Number.isFinite(life) || life <= 0) return -1;
      if (life <= 0.25) return 0;
      if (life <= 0.5) return 1;
      if (life <= 0.75) return 2;
      return 3;
    }

    function _drawBatchPassHalo(ctx, items, count) {
      let any = false;
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const it = items[i];
        if (!it) continue;
        const r = it.radius;
        if (!(r > 0) || !Number.isFinite(r)) continue;
        const haloR = r + Math.min(5, Math.max(2, r * 0.45));
        ctx.moveTo(it.x + haloR, it.y);
        ctx.arc(it.x, it.y, haloR, 0, TWO_PI);
        any = true;
      }
      if (any) {
        ctx.fill();
        return 1;
      }
      return 0;
    }

    function _drawBatchPassCore(ctx, items, count) {
      let any = false;
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const it = items[i];
        if (!it) continue;
        const r = it.radius;
        if (!(r >= 0) || !Number.isFinite(r)) continue;
        ctx.moveTo(it.x + r, it.y);
        ctx.arc(it.x, it.y, r, 0, TWO_PI);
        any = true;
      }
      if (any) {
        ctx.fill();
        return 1;
      }
      return 0;
    }

    return function createCombatBatchRenderer() {
      const _ptColorMap = new Map();
      const _ptColorEntries = [];
      const _activePtBuckets = [];
      const _ptFallback = [];

      const _orbColorMap = new Map();
      const _orbBuckets = [];
      const _activeOrbBuckets = [];
      const _orbFallback = [];

      const stats = {
        xpDrawn: 0,
        xpBatched: 0,
        xpFallback: 0,
        xpBuckets: 0,
        xpFillCalls: 0,
        ptDrawn: 0,
        ptBatched: 0,
        ptFallback: 0,
        ptBuckets: 0,
        ptFillCalls: 0
      };

      function _getParticleEntry(color) {
        let entry = _ptColorMap.get(color);
        if (entry) return entry;
        if (_ptColorMap.size >= MAX_COLOR_BUCKETS) return null;
        entry = {
          color,
          bins: [
            _createBucket(color, ALPHA_BINS[0]),
            _createBucket(color, ALPHA_BINS[1]),
            _createBucket(color, ALPHA_BINS[2]),
            _createBucket(color, ALPHA_BINS[3])
          ]
        };
        _ptColorMap.set(color, entry);
        _ptColorEntries.push(entry);
        return entry;
      }

      function _getOrbBucket(color) {
        let bucket = _orbColorMap.get(color);
        if (bucket) return bucket;
        if (_orbColorMap.size >= MAX_ORB_BUCKETS) return null;
        bucket = _createBucket(color, 1.0);
        _orbColorMap.set(color, bucket);
        _orbBuckets.push(bucket);
        return bucket;
      }

      // Pre-seed canonical XPOrb tier buckets
      _getOrbBucket('#ffff00');
      _getOrbBucket('#ffaa22');
      _getOrbBucket('#00ffff');

      function drawXpOrbs(ctx, orbs, viewMinX, viewMaxX, viewMinY, viewMaxY, defaultDrawFn) {
        stats.xpDrawn = 0;
        stats.xpBatched = 0;
        stats.xpFallback = 0;
        stats.xpBuckets = 0;
        stats.xpFillCalls = 0;
        if (!ctx || !Array.isArray(orbs) || orbs.length === 0) return stats;

        const hasBounds = Number.isFinite(viewMinX) && Number.isFinite(viewMaxX) &&
          Number.isFinite(viewMinY) && Number.isFinite(viewMaxY);
        const refDraw = (typeof defaultDrawFn === 'function')
          ? defaultDrawFn
          : ((typeof XPOrb !== 'undefined' && XPOrb && XPOrb.prototype) ? XPOrb.prototype.draw : null);
        const canBatch = typeof ctx.moveTo === 'function' && typeof ctx.arc === 'function' &&
          typeof ctx.beginPath === 'function' && typeof ctx.fill === 'function' && refDraw !== null;

        let activeBucketCount = 0;
        let fallbackCount = 0;

        for (let i = 0; i < orbs.length; i++) {
          const orb = orbs[i];
          if (!orb || !Number.isFinite(orb.x) || !Number.isFinite(orb.y)) continue;
          if (hasBounds && (
            orb.x + CULL_PAD < viewMinX || orb.x - CULL_PAD > viewMaxX ||
            orb.y + CULL_PAD < viewMinY || orb.y - CULL_PAD > viewMaxY
          )) {
            continue;
          }
          if (!canBatch || orb.draw !== refDraw) {
            if (typeof orb.draw === 'function') {
              _orbFallback[fallbackCount++] = orb;
            }
            continue;
          }
          if (!Number.isFinite(orb.radius) || orb.radius <= 0) continue;
          const color = (typeof orb.color === 'string' && orb.color.length > 0) ? orb.color : '#ffff00';
          const bucket = _getOrbBucket(color);
          if (!bucket) {
            _orbFallback[fallbackCount++] = orb;
            continue;
          }
          if (!bucket.active) {
            bucket.active = true;
            _activeOrbBuckets[activeBucketCount++] = bucket;
          }
          bucket.items[bucket.count++] = orb;
          stats.xpBatched++;
        }

        const prevAlpha = Number.isFinite(ctx.globalAlpha) ? ctx.globalAlpha : 1;
        let lastAlpha = prevAlpha;

        if (activeBucketCount > 0) {
          const haloAlpha = prevAlpha * 0.24;
          for (let b = 0; b < activeBucketCount; b++) {
            const bucket = _activeOrbBuckets[b];
            const count = bucket.count;
            ctx.fillStyle = bucket.color;

            if (lastAlpha !== haloAlpha) {
              ctx.globalAlpha = haloAlpha;
              lastAlpha = haloAlpha;
            }
            stats.xpFillCalls += _drawBatchPassHalo(ctx, bucket.items, count);

            if (lastAlpha !== prevAlpha) {
              ctx.globalAlpha = prevAlpha;
              lastAlpha = prevAlpha;
            }
            stats.xpFillCalls += _drawBatchPassCore(ctx, bucket.items, count);

            _resetBucket(bucket);
            _activeOrbBuckets[b] = null;
          }
          stats.xpBuckets = activeBucketCount;
        }

        if (lastAlpha !== prevAlpha) {
          ctx.globalAlpha = prevAlpha;
        }

        if (fallbackCount > 0) {
          for (let i = 0; i < fallbackCount; i++) {
            const orb = _orbFallback[i];
            _orbFallback[i] = null;
            if (orb && typeof orb.draw === 'function') {
              orb.draw(ctx);
              stats.xpFallback++;
            }
          }
          ctx.globalAlpha = prevAlpha;
        }

        stats.xpDrawn = stats.xpBatched + stats.xpFallback;
        return stats;
      }

      function drawParticles(ctx, particles, viewMinX, viewMaxX, viewMinY, viewMaxY, defaultDrawFn) {
        stats.ptDrawn = 0;
        stats.ptBatched = 0;
        stats.ptFallback = 0;
        stats.ptBuckets = 0;
        stats.ptFillCalls = 0;
        if (!ctx || !Array.isArray(particles) || particles.length === 0) return stats;

        const hasBounds = Number.isFinite(viewMinX) && Number.isFinite(viewMaxX) &&
          Number.isFinite(viewMinY) && Number.isFinite(viewMaxY);
        const refDraw = (typeof defaultDrawFn === 'function')
          ? defaultDrawFn
          : ((typeof Particle !== 'undefined' && Particle && Particle.prototype) ? Particle.prototype.draw : null);
        const canBatch = typeof ctx.moveTo === 'function' && typeof ctx.arc === 'function' &&
          typeof ctx.beginPath === 'function' && typeof ctx.fill === 'function' && refDraw !== null;

        let activeBucketCount = 0;
        let fallbackCount = 0;

        for (let i = 0; i < particles.length; i++) {
          const pt = particles[i];
          if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) continue;
          if (hasBounds && (
            pt.x + CULL_PAD < viewMinX || pt.x - CULL_PAD > viewMaxX ||
            pt.y + CULL_PAD < viewMinY || pt.y - CULL_PAD > viewMaxY
          )) {
            continue;
          }
          if (!canBatch || pt.draw !== refDraw) {
            if (typeof pt.draw === 'function') {
              _ptFallback[fallbackCount++] = pt;
            }
            continue;
          }
          if (!Number.isFinite(pt.radius) || pt.radius <= 0) continue;
          const binIdx = _getAlphaBinIndex(pt.life);
          if (binIdx < 0) continue;
          const color = (typeof pt.color === 'string' && pt.color.length > 0) ? pt.color : '#ffffff';
          const entry = _getParticleEntry(color);
          if (!entry) {
            _ptFallback[fallbackCount++] = pt;
            continue;
          }
          const bucket = entry.bins[binIdx];
          if (!bucket.active) {
            bucket.active = true;
            _activePtBuckets[activeBucketCount++] = bucket;
          }
          bucket.items[bucket.count++] = pt;
          stats.ptBatched++;
        }

        const prevAlpha = Number.isFinite(ctx.globalAlpha) ? ctx.globalAlpha : 1;
        let lastAlpha = prevAlpha;

        if (activeBucketCount > 0) {
          for (let b = 0; b < activeBucketCount; b++) {
            const bucket = _activePtBuckets[b];
            const count = bucket.count;
            const binAlpha = prevAlpha * bucket.alpha;
            const haloAlpha = binAlpha * 0.24;
            ctx.fillStyle = bucket.color;

            if (lastAlpha !== haloAlpha) {
              ctx.globalAlpha = haloAlpha;
              lastAlpha = haloAlpha;
            }
            stats.ptFillCalls += _drawBatchPassHalo(ctx, bucket.items, count);

            if (lastAlpha !== binAlpha) {
              ctx.globalAlpha = binAlpha;
              lastAlpha = binAlpha;
            }
            stats.ptFillCalls += _drawBatchPassCore(ctx, bucket.items, count);

            _resetBucket(bucket);
            _activePtBuckets[b] = null;
          }
          stats.ptBuckets = activeBucketCount;
        }

        if (lastAlpha !== prevAlpha) {
          ctx.globalAlpha = prevAlpha;
        }

        if (fallbackCount > 0) {
          for (let i = 0; i < fallbackCount; i++) {
            const pt = _ptFallback[i];
            _ptFallback[i] = null;
            if (pt && typeof pt.draw === 'function') {
              pt.draw(ctx);
              stats.ptFallback++;
            }
          }
          ctx.globalAlpha = prevAlpha;
        }

        stats.ptDrawn = stats.ptBatched + stats.ptFallback;
        return stats;
      }

      function clear() {
        for (let i = 0; i < _ptColorEntries.length; i++) {
          const bins = _ptColorEntries[i].bins;
          for (let j = 0; j < bins.length; j++) _clearBucketFully(bins[j]);
        }
        _ptColorMap.clear();
        _ptColorEntries.length = 0;
        _activePtBuckets.length = 0;
        _ptFallback.length = 0;

        for (let i = 0; i < _orbBuckets.length; i++) _clearBucketFully(_orbBuckets[i]);
        _orbColorMap.clear();
        _orbBuckets.length = 0;
        _activeOrbBuckets.length = 0;
        _orbFallback.length = 0;

        _getOrbBucket('#ffff00');
        _getOrbBucket('#ffaa22');
        _getOrbBucket('#00ffff');

        stats.xpDrawn = 0;
        stats.xpBatched = 0;
        stats.xpFallback = 0;
        stats.xpBuckets = 0;
        stats.xpFillCalls = 0;
        stats.ptDrawn = 0;
        stats.ptBatched = 0;
        stats.ptFallback = 0;
        stats.ptBuckets = 0;
        stats.ptFillCalls = 0;
      }

      return {
        stats,
        ALPHA_BINS,
        drawXpOrbs,
        drawParticles,
        clear
      };
    };
  })();

  const createXpOrbClusterer = (() => {
    const KEY_BIAS = 1048576;
    const KEY_STRIDE = 2097152;
    const MAX_CELL_COORD = 1048575;
    const _isMarked = (orb) => !orb || orb.markedForDeletion;

    function _cellKey(x, y, cellSize) {
      let cx = Math.floor(x / cellSize);
      let cy = Math.floor(y / cellSize);
      if (cx < -MAX_CELL_COORD) cx = -MAX_CELL_COORD;
      else if (cx > MAX_CELL_COORD) cx = MAX_CELL_COORD;
      if (cy < -MAX_CELL_COORD) cy = -MAX_CELL_COORD;
      else if (cy > MAX_CELL_COORD) cy = MAX_CELL_COORD;
      return (cx + KEY_BIAS) * KEY_STRIDE + (cy + KEY_BIAS);
    }

    function _mergeValuesInto(target, addX, addY, addVal, addMergeCount) {
      const prevVal = (Number.isFinite(target.value) && target.value > 0) ? target.value : 0;
      const nextVal = prevVal + addVal;
      if (!(nextVal > 0) || !Number.isFinite(nextVal)) return false;
      const wNew = addVal / nextVal;
      const nx = (target.x === addX) ? addX : (target.x + (addX - target.x) * wNew);
      const ny = (target.y === addY) ? addY : (target.y + (addY - target.y) * wNew);
      if (Number.isFinite(nx) && Number.isFinite(ny)) {
        target.x = nx;
        target.y = ny;
      }
      target.value = nextVal;
      const prevCount = (Number.isFinite(target.mergeCount) && target.mergeCount >= 1) ? Math.floor(target.mergeCount) : 1;
      const incCount = (Number.isFinite(addMergeCount) && addMergeCount >= 1) ? Math.floor(addMergeCount) : 1;
      target.mergeCount = prevCount + incCount;
      if (typeof target._syncVisualTier === 'function') target._syncVisualTier();
      return true;
    }

    return function createXpOrbClusterer(opts = null) {
      const cellSize = (opts && Number.isFinite(opts.cellSize) && opts.cellSize >= 16) ? opts.cellSize : 96;
      const clusterThreshold = (opts && Number.isFinite(opts.clusterThreshold) && opts.clusterThreshold >= 2) ? Math.floor(opts.clusterThreshold) : 48;
      const maxOrbs = (opts && Number.isFinite(opts.maxOrbs) && opts.maxOrbs >= clusterThreshold) ? Math.floor(opts.maxOrbs) : 140;
      const offscreenDist = (opts && Number.isFinite(opts.offscreenDist) && opts.offscreenDist >= 200) ? opts.offscreenDist : 900;
      const offscreenDistSq = offscreenDist * offscreenDist;

      const _cellMap = new Map();
      const _coarseMap = new Map();
      const _liveScratch = [];
      let _indexedRef = null;
      let _indexedLen = 0;
      let _dirty = true;
      let _totalMerges = 0;

      function _rebuildIndex(orbs) {
        _cellMap.clear();
        _indexedRef = orbs;
        _indexedLen = orbs.length;
        for (let i = 0; i < orbs.length; i++) {
          const orb = orbs[i];
          if (!orb || orb.markedForDeletion) continue;
          if (!Number.isFinite(orb.x) || !Number.isFinite(orb.y) || !Number.isFinite(orb.value) || orb.value <= 0) continue;
          const key = _cellKey(orb.x, orb.y, cellSize);
          if (!_cellMap.has(key)) {
            _cellMap.set(key, orb);
          }
        }
        _dirty = false;
      }

      function markDirty() {
        _dirty = true;
      }

      function needsCluster(orbs) {
        return Array.isArray(orbs) &&
          orbs.length >= clusterThreshold &&
          (_dirty || _indexedRef !== orbs || _indexedLen !== orbs.length || orbs.length > maxOrbs);
      }

      function registerOrb(orb, orbs) {
        if (!orb || orb.markedForDeletion || !Array.isArray(orbs)) return;
        if (!Number.isFinite(orb.x) || !Number.isFinite(orb.y) || !Number.isFinite(orb.value) || orb.value <= 0) return;
        if (_dirty || _indexedRef !== orbs || _indexedLen !== orbs.length - 1) {
          _dirty = true;
          return;
        }
        const key = _cellKey(orb.x, orb.y, cellSize);
        if (!_cellMap.has(key)) {
          _cellMap.set(key, orb);
        } else {
          _dirty = true;
        }
        _indexedLen = orbs.length;
      }

      function _mergePassByCell(orbs, passCellSize, onlyOffscreen, focusX, focusY) {
        _coarseMap.clear();
        let merged = 0;
        const useFocus = onlyOffscreen && Number.isFinite(focusX) && Number.isFinite(focusY);
        for (let i = 0; i < orbs.length; i++) {
          const orb = orbs[i];
          if (!orb || orb.markedForDeletion) continue;
          if (!Number.isFinite(orb.x) || !Number.isFinite(orb.y) || !Number.isFinite(orb.value) || orb.value <= 0) continue;
          if (useFocus) {
            const dx = orb.x - focusX;
            const dy = orb.y - focusY;
            if (dx * dx + dy * dy <= offscreenDistSq) continue;
          }
          const key = _cellKey(orb.x, orb.y, passCellSize);
          const rep = _coarseMap.get(key);
          if (!rep) {
            _coarseMap.set(key, orb);
          } else if (rep !== orb && !rep.markedForDeletion) {
            if (_mergeValuesInto(rep, orb.x, orb.y, orb.value, orb.mergeCount)) {
              orb.markedForDeletion = true;
              merged++;
            }
          }
        }
        _coarseMap.clear();
        return merged;
      }

      function cluster(orbs, focusX, focusY, onRemoveFn) {
        if (!Array.isArray(orbs) || orbs.length < clusterThreshold) return 0;

        let merged = _mergePassByCell(orbs, cellSize, false, focusX, focusY);
        if (merged > 0) {
          compactInPlace(orbs, _isMarked, onRemoveFn);
        }

        if (orbs.length > maxOrbs) {
          let coarseSize = cellSize * 2;
          for (let step = 0; step < 4 && orbs.length > maxOrbs; step++) {
            const m = _mergePassByCell(orbs, coarseSize, true, focusX, focusY);
            if (m > 0) {
              merged += m;
              compactInPlace(orbs, _isMarked, onRemoveFn);
            }
            coarseSize *= 2;
          }
        }

        if (orbs.length > maxOrbs) {
          const fx = Number.isFinite(focusX) ? focusX : 0;
          const fy = Number.isFinite(focusY) ? focusY : 0;
          _liveScratch.length = 0;
          for (let i = 0; i < orbs.length; i++) {
            const orb = orbs[i];
            if (orb && !orb.markedForDeletion && Number.isFinite(orb.x) && Number.isFinite(orb.y) && Number.isFinite(orb.value) && orb.value > 0) {
              _liveScratch.push(orb);
            }
          }
          _liveScratch.sort((a, b) => {
            const da = (a.x - fx) * (a.x - fx) + (a.y - fy) * (a.y - fy);
            const db = (b.x - fx) * (b.x - fx) + (b.y - fy) * (b.y - fy);
            return da - db;
          });

          while (_liveScratch.length > maxOrbs) {
            const src = _liveScratch.pop();
            if (!src || src.markedForDeletion) continue;
            let nearest = null;
            let bestDistSq = Infinity;
            for (let j = 0; j < _liveScratch.length; j++) {
              const cand = _liveScratch[j];
              if (!cand || cand.markedForDeletion) continue;
              const dx = cand.x - src.x;
              const dy = cand.y - src.y;
              const dSq = dx * dx + dy * dy;
              if (dSq < bestDistSq) {
                bestDistSq = dSq;
                nearest = cand;
              }
            }
            if (!nearest) break;
            if (_mergeValuesInto(nearest, src.x, src.y, src.value, src.mergeCount)) {
              src.markedForDeletion = true;
              merged++;
            }
          }
          _liveScratch.length = 0;
          if (merged > 0) {
            compactInPlace(orbs, _isMarked, onRemoveFn);
          }
        }

        _totalMerges += merged;
        _rebuildIndex(orbs);
        return merged;
      }

      function tryMergeIncoming(orbs, x, y, value, focusX, focusY, onRemoveFn) {
        if (!Array.isArray(orbs) || orbs.length < clusterThreshold) return null;
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(value) || value <= 0) return null;

        if (_dirty || _indexedRef !== orbs || _indexedLen !== orbs.length) {
          _rebuildIndex(orbs);
        }

        const key = _cellKey(x, y, cellSize);
        const existing = _cellMap.get(key);
        if (
          existing &&
          !existing.markedForDeletion &&
          Number.isFinite(existing.x) &&
          Number.isFinite(existing.y) &&
          Number.isFinite(existing.value) &&
          existing.value > 0 &&
          _cellKey(existing.x, existing.y, cellSize) === key
        ) {
          if (_mergeValuesInto(existing, x, y, value, 1)) {
            _totalMerges++;
            const newKey = _cellKey(existing.x, existing.y, cellSize);
            if (newKey !== key) {
              _cellMap.delete(key);
              if (!_cellMap.has(newKey)) {
                _cellMap.set(newKey, existing);
              } else {
                _dirty = true;
              }
            }
            return existing;
          }
        }

        if (orbs.length >= maxOrbs) {
          cluster(orbs, focusX, focusY, onRemoveFn);
          if (orbs.length >= maxOrbs) {
            let best = null;
            let bestDistSq = Infinity;
            for (let i = 0; i < orbs.length; i++) {
              const cand = orbs[i];
              if (!cand || cand.markedForDeletion) continue;
              if (!Number.isFinite(cand.x) || !Number.isFinite(cand.y) || !Number.isFinite(cand.value) || cand.value <= 0) continue;
              const dx = cand.x - x;
              const dy = cand.y - y;
              const dSq = dx * dx + dy * dy;
              if (dSq < bestDistSq) {
                bestDistSq = dSq;
                best = cand;
              }
            }
            if (best && _mergeValuesInto(best, x, y, value, 1)) {
              _totalMerges++;
              _dirty = true;
              return best;
            }
          }
        }
        return null;
      }

      function clear() {
        _cellMap.clear();
        _coarseMap.clear();
        _liveScratch.length = 0;
        _indexedRef = null;
        _indexedLen = 0;
        _dirty = true;
        _totalMerges = 0;
      }

      return {
        cellSize,
        clusterThreshold,
        maxOrbs,
        offscreenDist,
        get totalMerges() { return _totalMerges; },
        markDirty,
        needsCluster,
        registerOrb,
        tryMergeIncoming,
        cluster,
        enforceCap: cluster,
        clear
      };
    };
  })();

  function createCombatBroadphase() {
    const _sorted = [];
    const GOLDEN_ANGLE = 2.399963229728653;

    function _isCrowdSepEligible(e) {
      if (!e || e.markedForDeletion || e._sectorSuspended || e.retreatingForBoss || e.isBossPylon) {
        return false;
      }
      if ((e._spawnWarmupTimer || 0) > 0) return false;
      return Number.isFinite(e.x) && Number.isFinite(e.y);
    }

    function _getCrowdMass(e) {
      if (
        e.isBoss ||
        e.type === 'hive' ||
        e._isDashing ||
        e._chargeLockAngle != null ||
        (e.status && (e.status.frozen > 0 || e.status.petrified > 0))
      ) {
        return Infinity;
      }
      let mass = 1.0;
      const t = e.type;
      if (t === 'golem') mass = 4.0;
      else if (t === 'brute') mass = 3.5;
      else if (t === 'shieldbearer' || t === 'commander') mass = 3.0;
      else if (t === 'zergling' || t === 'minislime' || t === 'rogue') mass = 0.55;
      if (e.isElite) mass *= 1.5;
      return mass;
    }

    const bp = {
      _sorted,
      maxRadius: 0,
      sourceRef: null,
      sourceLen: 0,
      rebuild(enemies) {
        bp.sourceRef = Array.isArray(enemies) ? enemies : null;
        bp.sourceLen = bp.sourceRef ? bp.sourceRef.length : 0;
        _sorted.length = 0;
        bp.maxRadius = 0;
        if (!bp.sourceRef || bp.sourceLen === 0) return bp;

        for (let i = 0; i < bp.sourceLen; i++) {
          const e = bp.sourceRef[i];
          if (!e || e.markedForDeletion || !Number.isFinite(e.x) || !Number.isFinite(e.y)) continue;
          const er = Number.isFinite(e.radius) && e.radius > 0 ? e.radius : 0;
          if (er > bp.maxRadius) bp.maxRadius = er;
          _sorted.push(e);
        }

        for (let i = 1; i < _sorted.length; i++) {
          const cur = _sorted[i];
          const curX = cur.x;
          let j = i - 1;
          while (j >= 0 && _sorted[j].x > curX) {
            _sorted[j + 1] = _sorted[j];
            j--;
          }
          _sorted[j + 1] = cur;
        }
        return bp;
      },
      _lowerBound(minX) {
        let lo = 0;
        let hi = _sorted.length;
        while (lo < hi) {
          const mid = (lo + hi) >>> 1;
          if (_sorted[mid].x < minX) lo = mid + 1;
          else hi = mid;
        }
        return lo;
      },
      queryXRangeInto(minX, maxX, out) {
        if (!Array.isArray(out)) return [];
        out.length = 0;
        if (!Number.isFinite(minX) || !Number.isFinite(maxX) || minX > maxX || _sorted.length === 0) {
          return out;
        }
        for (let i = bp._lowerBound(minX); i < _sorted.length; i++) {
          const e = _sorted[i];
          if (e.x > maxX) break;
          out.push(e);
        }
        return out;
      },
      queryRadiusInto(cx, cy, radius, out, includeEnemyRadius = false) {
        if (!Array.isArray(out)) return [];
        out.length = 0;
        if (
          !Number.isFinite(cx) ||
          !Number.isFinite(cy) ||
          !Number.isFinite(radius) ||
          radius < 0 ||
          _sorted.length === 0
        ) {
          return out;
        }

        if (!includeEnemyRadius) {
          const searchMinX = cx - radius;
          const searchMaxX = cx + radius;
          const rSq = radius * radius;
          for (let i = bp._lowerBound(searchMinX); i < _sorted.length; i++) {
            const e = _sorted[i];
            if (e.x > searchMaxX) break;
            const dx = e.x - cx;
            if (dx * dx > rSq) continue;
            const dy = e.y - cy;
            if (dx * dx + dy * dy <= rSq) out.push(e);
          }
          return out;
        }

        const searchPad = radius + bp.maxRadius;
        const searchMinX = cx - searchPad;
        const searchMaxX = cx + searchPad;
        for (let i = bp._lowerBound(searchMinX); i < _sorted.length; i++) {
          const e = _sorted[i];
          if (e.x > searchMaxX) break;
          const er = Number.isFinite(e.radius) && e.radius > 0 ? e.radius : 0;
          const rSum = radius + er;
          const rSumSq = rSum * rSum;
          const dx = e.x - cx;
          if (dx * dx > rSumSq) continue;
          const dy = e.y - cy;
          if (dx * dx + dy * dy <= rSumSq) out.push(e);
        }
        return out;
      },
      /**
       * Zero-GC X-sorted sweep-and-prune crowd separation with mass hierarchy.
       */
      resolveCrowdSeparation(dt, opts) {
        const n = _sorted.length;
        if (n === 0) return 0;
        for (let i = 0; i < n; i++) {
          const e = _sorted[i];
          if (e) {
            e._sepDx = 0;
            e._sepDy = 0;
          }
        }
        if (n < 2 || !Number.isFinite(dt) || dt <= 0) return 0;

        const patternMode = Boolean(opts && (opts.patternMode || opts.swarmMode === 'PATTERN'));
        const sepScale = patternMode ? 0.72 : 0.94;
        const damp = 1 - Math.exp(-18 * dt);
        const maxR = bp.maxRadius > 0 ? Math.max(bp.maxRadius, 12) : 12;

        for (let i = 0; i < n; i++) {
          const a = _sorted[i];
          if (!_isCrowdSepEligible(a)) continue;
          const massA = _getCrowdMass(a);
          const rA = Number.isFinite(a.radius) && a.radius > 0 ? a.radius : 12;
          const xBreakPad = rA + maxR;

          for (let j = i + 1; j < n; j++) {
            const b = _sorted[j];
            if (!b) continue;
            const dx = b.x - a.x;
            if (dx > xBreakPad) break;
            if (!_isCrowdSepEligible(b)) continue;
            if (a.homeSectorId && b.homeSectorId && a.homeSectorId !== b.homeSectorId) continue;

            const massB = _getCrowdMass(b);
            if (massA === Infinity && massB === Infinity) continue;

            const rB = Number.isFinite(b.radius) && b.radius > 0 ? b.radius : 12;
            const minSep = (rA + rB) * sepScale;
            if (dx > minSep) continue;

            const dy = b.y - a.y;
            if (dy > minSep || dy < -minSep) continue;

            const distSq = dx * dx + dy * dy;
            if (distSq >= minSep * minSep) continue;

            const dist = Math.sqrt(distSq);
            let nx, ny;
            if (dist < 0.001) {
              const ang = (i * 31 + j) * GOLDEN_ANGLE;
              nx = Math.cos(ang);
              ny = Math.sin(ang);
            } else {
              nx = dx / dist;
              ny = dy / dist;
            }

            const push = (minSep - dist) * damp;
            let wA, wB;
            if (massA === Infinity) {
              wA = 0;
              wB = 1;
            } else if (massB === Infinity) {
              wA = 1;
              wB = 0;
            } else {
              const sumM = massA + massB;
              wA = massB / sumM;
              wB = massA / sumM;
            }

            if (wA > 0) {
              a._sepDx -= nx * push * wA;
              a._sepDy -= ny * push * wA;
            }
            if (wB > 0) {
              b._sepDx += nx * push * wB;
              b._sepDy += ny * push * wB;
            }
          }
        }

        let movedCount = 0;
        const maxStep = 14;
        const maxStepSq = maxStep * maxStep;
        for (let i = 0; i < n; i++) {
          const e = _sorted[i];
          if (!e) continue;
          let sx = e._sepDx;
          let sy = e._sepDy;
          if (!Number.isFinite(sx) || !Number.isFinite(sy)) {
            e._sepDx = 0;
            e._sepDy = 0;
            continue;
          }
          const magSq = sx * sx + sy * sy;
          if (magSq > maxStepSq) {
            const scale = maxStep / Math.sqrt(magSq);
            sx *= scale;
            sy *= scale;
            e._sepDx = sx;
            e._sepDy = sy;
          }
          if (Math.abs(sx) + Math.abs(sy) > 0.01) {
            e.x += sx;
            e.y += sy;
            movedCount++;
          } else {
            e._sepDx = 0;
            e._sepDy = 0;
          }
        }
        return movedCount;
      }
    };
    return bp;
  }

  function createSignalTelemetry() {
    let frameMs = 16.67;
    let peakMs = 16.67;
    let entityLoad = 0;
    let hz = 60;
    let fidelity = 'RESONANT';
    let sampleCount = 0;

    function _classify(ms) {
      if (ms <= 17.5) return 'RESONANT';
      if (ms <= 24.0) return 'FOCUSED';
      return 'OVERCLOCK_PERF';
    }

    const telemetry = {
      get frameMs() { return frameMs; },
      get peakMs() { return peakMs; },
      get entityLoad() { return entityLoad; },
      get hz() { return hz; },
      get fidelity() { return fidelity; },
      reset() {
        frameMs = 16.67;
        peakMs = 16.67;
        entityLoad = 0;
        hz = 60;
        fidelity = 'RESONANT';
        sampleCount = 0;
      },
      recordFrame(rawMs, load = 0) {
        if (!Number.isFinite(rawMs)) return telemetry;
        const clamped = Math.max(1, Math.min(100, rawMs));
        frameMs = frameMs * 0.85 + clamped * 0.15;
        peakMs = sampleCount === 0 ? clamped : Math.max(peakMs * 0.992, clamped);
        sampleCount++;
        entityLoad = Number.isFinite(load) ? Math.max(0, Math.round(load)) : 0;
        hz = Math.max(1, Math.round(1000 / frameMs));
        fidelity = _classify(frameMs);
        return telemetry;
      },
      getFidelity() {
        return fidelity;
      },
      getParticleBudget() {
        if (fidelity === 'OVERCLOCK_PERF') return 120;
        if (fidelity === 'FOCUSED') return 180;
        return 250;
      },
      getFidelityColor() {
        if (fidelity === 'OVERCLOCK_PERF') return '#ff6622';
        if (fidelity === 'FOCUSED') return '#ffd700';
        return '#00ffaa';
      },
      formatTelemetryBadge(compact = false) {
        if (!compact) return `SIG ${hz}Hz [${fidelity}]`;
        const shortTag = fidelity === 'OVERCLOCK_PERF'
          ? 'PERF'
          : (fidelity === 'FOCUSED' ? 'FOC' : 'RES');
        return `SIG ${hz}Hz [${shortTag}]`;
      }
    };
    return telemetry;
  }

  const ACHIEVEMENT_CATEGORIES = Object.freeze([
    Object.freeze({ id: 'combat', label: 'COMBAT', color: '#ff4466' }),
    Object.freeze({ id: 'biomes', label: 'BIOMES', color: '#00eeff' }),
    Object.freeze({ id: 'buildcraft', label: 'BUILDCRAFT', color: '#ffd700' }),
    Object.freeze({ id: 'descent', label: 'DESCENT', color: '#ff22ee' }),
    Object.freeze({ id: 'challenge', label: 'CHALLENGE', color: '#ffaa00' }),
    Object.freeze({ id: 'secrets', label: 'SIGNALS', color: '#00ffaa' })
  ]);

  const ACHIEVEMENT_CATALOG = Object.freeze([
    // Combat (5)
    {
      id: 'combat_purge_500',
      category: 'combat',
      title: 'Grid Purger',
      hint: 'Defeat 500 hostiles across deployments.',
      color: '#ff4466',
      target: 500,
      reward: { matter: 60, crystals: 1 },
      modeScope: 'any'
    },
    {
      id: 'combat_streak_35',
      category: 'combat',
      title: 'Overdrive Chain',
      hint: 'Reach a 35x kill streak in a single deployment.',
      color: '#ff6622',
      target: 35,
      reward: { matter: 45 },
      modeScope: 'any'
    },
    {
      id: 'combat_exposed_boss',
      category: 'combat',
      title: 'Surgical Shatter',
      hint: 'Defeat a Boss while its armor is Exposed.',
      color: '#00ffaa',
      target: 1,
      reward: { matter: 55, attrPoints: 1 },
      modeScope: 'any'
    },
    {
      id: 'combat_nemesis_slain',
      category: 'combat',
      title: 'Vendetta Closed',
      hint: 'Track down and eliminate a hunter Nemesis.',
      color: '#ff2266',
      target: 1,
      reward: { matter: 70, crystals: 1 },
      modeScope: 'overworld'
    },
    {
      id: 'combat_volatile_pact',
      category: 'combat',
      title: 'Pact Unbroken',
      hint: 'Complete a Volatile Pact ambush without hull damage.',
      color: '#ff3366',
      target: 1,
      reward: { matter: 65, perkPoints: 1 },
      modeScope: 'overworld'
    },
    // Biomes (4)
    {
      id: 'biomes_sectors_all',
      category: 'biomes',
      title: 'Lattice Cartographer',
      hint: 'Discover all seven outer elemental Sectors.',
      color: '#00eeff',
      target: 7,
      reward: { matter: 55, attrPoints: 1 },
      modeScope: 'overworld'
    },
    {
      id: 'biomes_citadel_triad',
      category: 'biomes',
      title: 'Triad Attunement',
      hint: 'Conquer three distinct Sector Citadels.',
      color: '#44aaff',
      target: 3,
      reward: { matter: 65, perkPoints: 1 },
      modeScope: 'overworld'
    },
    {
      id: 'biomes_citadel_all',
      category: 'biomes',
      title: 'Megalattice Sovereign',
      hint: 'Conquer all seven Sector Citadels.',
      color: '#ffd700',
      target: 7,
      reward: { matter: 120, crystals: 2 },
      modeScope: 'overworld'
    },
    {
      id: 'biomes_architect',
      category: 'biomes',
      title: 'Architect Shattered',
      hint: 'Defeat The Architect in any World Phase.',
      color: '#ffffff',
      target: 1,
      reward: { matter: 100, crystals: 2, fractureKey: 'volatile_flux' },
      modeScope: 'overworld'
    },
    // Buildcraft (6)
    {
      id: 'build_keystone_overclocked',
      category: 'buildcraft',
      title: 'Overclocked Core Clear',
      hint: 'Defeat a Boss while wielding Overclocked Core.',
      color: '#ffd700',
      target: 1,
      reward: { matter: 75, crystals: 1 },
      modeScope: 'any'
    },
    {
      id: 'build_keystone_architect',
      category: 'buildcraft',
      title: 'Autonomous Architect Clear',
      hint: 'Defeat a Boss while wielding Autonomous Architect.',
      color: '#00eeff',
      target: 1,
      reward: { matter: 75, perkPoints: 1 },
      modeScope: 'any'
    },
    {
      id: 'build_keystone_ignition',
      category: 'buildcraft',
      title: 'Absolute Ignition Clear',
      hint: 'Defeat a Boss while wielding Absolute Ignition.',
      color: '#ff4422',
      target: 1,
      reward: { matter: 75, attrPoints: 1 },
      modeScope: 'any'
    },
    {
      id: 'build_keystone_singularity',
      category: 'buildcraft',
      title: 'Synthetic Singularity Clear',
      hint: 'Defeat a Boss while wielding Synthetic Singularity.',
      color: '#33ff66',
      target: 1,
      reward: { matter: 75, crystals: 1 },
      modeScope: 'any'
    },
    {
      id: 'build_keystone_hemorrhage',
      category: 'buildcraft',
      title: 'Hemorrhaging Nanobots Clear',
      hint: 'Defeat a Boss while wielding Hemorrhaging Nanobots.',
      color: '#ff0055',
      target: 1,
      reward: { matter: 75, perkPoints: 1 },
      modeScope: 'any'
    },
    {
      id: 'build_harmonic_boss',
      category: 'buildcraft',
      title: 'Harmonic Convergence',
      hint: 'Defeat a Boss with an active Harmonic Sequence.',
      color: '#ffd700',
      target: 1,
      reward: { matter: 65, attrPoints: 1 },
      modeScope: 'any'
    },
    // Descent (4)
    {
      id: 'descent_depth_5',
      category: 'descent',
      title: 'Crucible Threshold',
      hint: 'Reach Depth 5 in Singularity Descent.',
      color: '#cc44ff',
      target: 5,
      reward: { matter: 55, perkPoints: 1 },
      modeScope: 'descent'
    },
    {
      id: 'descent_depth_10',
      category: 'descent',
      title: 'Deep-Core Breach',
      hint: 'Reach Depth 10 in Singularity Descent.',
      color: '#ff22ee',
      target: 10,
      reward: { matter: 95, crystals: 1 },
      modeScope: 'descent'
    },
    {
      id: 'descent_warden_1',
      category: 'descent',
      title: 'Warden Breaker',
      hint: 'Eliminate a Crucible Warden in Singularity Descent.',
      color: '#ff3388',
      target: 1,
      reward: { matter: 70, attrPoints: 1 },
      modeScope: 'descent'
    },
    {
      id: 'descent_warden_3',
      category: 'descent',
      title: 'Crucible Dominator',
      hint: 'Eliminate three Crucible Wardens across Descent runs.',
      color: '#ff00ff',
      target: 3,
      reward: { matter: 110, crystals: 2, fractureKey: 'twin_wardens' },
      modeScope: 'descent'
    },
    // Challenge (5)
    {
      id: 'challenge_flawless_boss',
      category: 'challenge',
      title: 'Untouchable Hull',
      hint: 'Defeat any Boss without taking Hull damage.',
      color: '#ffee88',
      target: 1,
      reward: { matter: 85, crystals: 1, attrPoints: 1 },
      modeScope: 'any'
    },
    {
      id: 'challenge_fast_citadel',
      category: 'challenge',
      title: 'Blitz Protocol',
      hint: 'Defeat a Citadel Guardian within 45 seconds.',
      color: '#ffaa00',
      target: 1,
      reward: { matter: 70, fractureKey: 'dense_lattice' },
      modeScope: 'overworld'
    },
    {
      id: 'challenge_fracture_boss',
      category: 'challenge',
      title: 'Fractured Apex',
      hint: 'Defeat a Boss while a Fracture Key is active.',
      color: '#ff88ff',
      target: 1,
      reward: { matter: 75, perkPoints: 1 },
      modeScope: 'any'
    },
    {
      id: 'challenge_daily_60',
      category: 'challenge',
      title: 'Daily Endurance',
      hint: 'Survive 60 seconds inside a Daily Run.',
      color: '#ffd700',
      target: 60,
      reward: { matter: 60, crystals: 1 },
      modeScope: 'overworld'
    },
    {
      id: 'challenge_safe_extraction',
      category: 'challenge',
      title: 'Clean Exfiltration',
      hint: 'Complete a Safe Extraction back through the Sanctum.',
      color: '#00ffff',
      target: 1,
      reward: { matter: 55, attrPoints: 1 },
      modeScope: 'overworld'
    },
    // Secrets / Signals (4)
    {
      id: 'secrets_wanderer',
      category: 'secrets',
      title: 'Signal Beyond the Grid',
      hint: 'Encounter The Wanderer in the outer rings.',
      color: '#00ffaa',
      target: 1,
      reward: { matter: 50, attrPoints: 1 },
      modeScope: 'overworld'
    },
    {
      id: 'secrets_mythic_vault',
      category: 'secrets',
      title: 'Relic Archeologist',
      hint: 'Unseal a Mythic Relic Vault on the outer rim.',
      color: '#ffcc33',
      target: 1,
      reward: { matter: 65, perkPoints: 1 },
      modeScope: 'overworld'
    },
    {
      id: 'secrets_triple_threat',
      category: 'secrets',
      title: 'Triple Threat',
      hint: 'Meet Wanderer, open Mythic Vault & slay Nemesis or Courier in one run.',
      color: '#ffd700',
      target: 3,
      reward: { matter: 100, crystals: 2 },
      modeScope: 'overworld'
    },
    {
      id: 'secrets_lore_decoder',
      category: 'secrets',
      title: 'Signal Archivist',
      hint: 'Decode 12 Lore Transmissions across runs.',
      color: '#00eeff',
      target: 12,
      reward: { matter: 65, perkPoints: 1 },
      modeScope: 'any'
    }
  ].map(entry => Object.freeze({
    ...entry,
    reward: Object.freeze({ ...(entry.reward || {}) })
  })));

  const _ACHIEVEMENT_BY_ID = Object.create(null);
  for (const entry of ACHIEVEMENT_CATALOG) {
    _ACHIEVEMENT_BY_ID[entry.id] = entry;
  }

  function getAchievementDef(id) {
    if (typeof id !== 'string' || !id) return null;
    return _ACHIEVEMENT_BY_ID[id.trim()] || null;
  }

  const FEAT_CAPSTONES = Object.freeze([
    // Category Seals (6) — Subtotal: 660 Matter, 2 Crystals, 2 PerkPts, 1 AttrPt, 1 Fracture Key
    {
      id: 'seal_combat',
      kind: 'seal',
      category: 'combat',
      title: 'COMBAT SEAL',
      hint: 'Unlock all 5 Combat feats.',
      color: '#ff4466',
      target: 5,
      reward: { matter: 100, crystals: 1 }
    },
    {
      id: 'seal_biomes',
      kind: 'seal',
      category: 'biomes',
      title: 'BIOMES SEAL',
      hint: 'Unlock all 4 Biomes feats.',
      color: '#00eeff',
      target: 4,
      reward: { matter: 110, perkPoints: 1 }
    },
    {
      id: 'seal_buildcraft',
      kind: 'seal',
      category: 'buildcraft',
      title: 'BUILDCRAFT SEAL',
      hint: 'Unlock all 6 Buildcraft feats.',
      color: '#ffd700',
      target: 6,
      reward: { matter: 120, attrPoints: 1 }
    },
    {
      id: 'seal_descent',
      kind: 'seal',
      category: 'descent',
      title: 'DESCENT SEAL',
      hint: 'Unlock all 4 Descent feats.',
      color: '#ff22ee',
      target: 4,
      reward: { matter: 110, crystals: 1 }
    },
    {
      id: 'seal_challenge',
      kind: 'seal',
      category: 'challenge',
      title: 'CHALLENGE SEAL',
      hint: 'Unlock all 5 Challenge feats.',
      color: '#ffaa00',
      target: 5,
      reward: { matter: 120, fractureKey: 'dense_lattice' }
    },
    {
      id: 'seal_secrets',
      kind: 'seal',
      category: 'secrets',
      title: 'SIGNALS SEAL',
      hint: 'Unlock all 4 Signals feats.',
      color: '#00ffaa',
      target: 4,
      reward: { matter: 100, perkPoints: 1 }
    },
    // Signal Resonance Tiers (4) — Subtotal: 625 Matter, 4 Crystals, 2 PerkPts, 2 AttrPts, 2 Fracture Keys
    {
      id: 'tier_resonance_1',
      kind: 'tier',
      shortLabel: 'T1',
      title: 'RESONANCE TIER I',
      hint: 'Unlock 7 total feats across any categories.',
      color: '#00eeff',
      target: 7,
      reward: { matter: 75, attrPoints: 1 }
    },
    {
      id: 'tier_resonance_2',
      kind: 'tier',
      shortLabel: 'T2',
      title: 'RESONANCE TIER II',
      hint: 'Unlock 14 total feats across any categories.',
      color: '#00ffaa',
      target: 14,
      reward: { matter: 125, crystals: 1, perkPoints: 1 }
    },
    {
      id: 'tier_resonance_3',
      kind: 'tier',
      shortLabel: 'T3',
      title: 'RESONANCE TIER III',
      hint: 'Unlock 21 total feats across any categories.',
      color: '#ffaa00',
      target: 21,
      reward: { matter: 175, crystals: 1, fractureKey: 'volatile_flux' }
    },
    {
      id: 'tier_resonance_4',
      kind: 'tier',
      shortLabel: 'T4',
      title: 'RESONANCE TIER IV',
      hint: 'Unlock all 28 feats across the grid.',
      color: '#ffd700',
      target: 28,
      reward: { matter: 250, crystals: 2, perkPoints: 1, attrPoints: 1, fractureKey: 'twin_wardens' }
    }
  ].map(entry => Object.freeze({
    ...entry,
    reward: Object.freeze({ ...(entry.reward || {}) })
  })));

  const _CAPSTONE_BY_ID = Object.create(null);
  for (const entry of FEAT_CAPSTONES) {
    _CAPSTONE_BY_ID[entry.id] = entry;
  }

  function getCapstoneDef(id) {
    if (typeof id !== 'string' || !id) return null;
    return _CAPSTONE_BY_ID[id.trim()] || null;
  }

  function formatAchievementReward(reward) {
    if (!reward || typeof reward !== 'object') return '';
    const parts = [];
    if (reward.matter > 0) parts.push(`+${Math.floor(reward.matter)} MATTER`);
    if (reward.crystals > 0) parts.push(`+${Math.floor(reward.crystals)} CRYSTAL${reward.crystals > 1 ? 'S' : ''}`);
    if (reward.perkPoints > 0) parts.push(`+${Math.floor(reward.perkPoints)} PERK PT${reward.perkPoints > 1 ? 'S' : ''}`);
    if (reward.attrPoints > 0) parts.push(`+${Math.floor(reward.attrPoints)} ATTR PT${reward.attrPoints > 1 ? 'S' : ''}`);
    if (reward.fractureKey) parts.push('+1 FRACTURE KEY');
    return parts.join(', ');
  }

  function _normalizeSectorElement(raw) {
    if (typeof raw !== 'string') return null;
    const clean = raw.trim().toLowerCase();
    const alias = clean === 'ice'
      ? 'frost'
      : (clean === 'lightning' ? 'storm' : (clean === 'poison' ? 'toxin' : (clean === 'psychic' ? 'holy' : clean)));
    return SHARD_ELEMENTS.includes(alias) ? alias : null;
  }

  function _ensureAchievementState(state) {
    if (!state.achievements || typeof state.achievements !== 'object' || Array.isArray(state.achievements)) {
      state.achievements = { unlocked: {}, progress: {}, claimed: {}, capstones: {}, capstoneClaimed: {} };
    } else {
      if (!state.achievements.unlocked || typeof state.achievements.unlocked !== 'object' || Array.isArray(state.achievements.unlocked)) state.achievements.unlocked = {};
      if (!state.achievements.progress || typeof state.achievements.progress !== 'object' || Array.isArray(state.achievements.progress)) state.achievements.progress = {};
      if (!state.achievements.claimed || typeof state.achievements.claimed !== 'object' || Array.isArray(state.achievements.claimed)) state.achievements.claimed = {};
      if (!state.achievements.capstones || typeof state.achievements.capstones !== 'object' || Array.isArray(state.achievements.capstones)) state.achievements.capstones = {};
      if (!state.achievements.capstoneClaimed || typeof state.achievements.capstoneClaimed !== 'object' || Array.isArray(state.achievements.capstoneClaimed)) state.achievements.capstoneClaimed = {};
    }
    if (!state.lifetimeStats || typeof state.lifetimeStats !== 'object') {
      state.lifetimeStats = {};
    }
    return state.achievements;
  }

  function _computeAchievementProgress(def, state, globalState, context = {}) {
    const ach = _ensureAchievementState(state);
    const existing = Math.max(0, Math.floor(Number(ach.progress[def.id]) || 0));
    const lt = state.lifetimeStats || {};
    const ctxKeystones = Array.isArray(context.activeKeystoneIds) ? context.activeKeystoneIds : [];
    const bossKilled = Boolean(context.bossDefeated);

    switch (def.id) {
      case 'combat_purge_500': {
        let codexSum = 0;
        if (state.codexKills && typeof state.codexKills === 'object') {
          for (const v of Object.values(state.codexKills)) {
            codexSum += Math.max(0, Math.floor(Number(v) || 0));
          }
        }
        const ctxKills = Math.max(0, Math.floor(Number(context.enemiesKilled) || 0));
        return Math.max(existing, codexSum, ctxKills);
      }
      case 'combat_streak_35': {
        const rawLtBest = Number(lt.bestKillStreak);
        const rawKillStreak = Number(context.killStreak);
        const rawBestKillStreak = Number(context.bestKillStreak);
        const ltBest = Number.isFinite(rawLtBest) ? Math.max(0, Math.floor(rawLtBest)) : 0;
        const ctxStreak = Math.max(
          Number.isFinite(rawKillStreak) ? Math.floor(rawKillStreak) : 0,
          Number.isFinite(rawBestKillStreak) ? Math.floor(rawBestKillStreak) : 0
        );
        return Math.max(existing, ltBest, ctxStreak);
      }
      case 'combat_exposed_boss':
        return Math.max(existing, Math.floor(Number(lt.exposedBossKills) || 0));
      case 'combat_nemesis_slain':
        return Math.max(existing, Math.floor(Number(lt.nemesisSlain) || 0));
      case 'combat_volatile_pact':
        return Math.max(existing, Math.floor(Number(lt.pactsFulfilled) || 0));
      case 'biomes_sectors_all': {
        const secSet = new Set();
        if (Array.isArray(state.discoveredSectors)) {
          for (const s of state.discoveredSectors) {
            const norm = _normalizeSectorElement(s);
            if (norm) secSet.add(norm);
          }
        }
        return Math.max(existing, secSet.size);
      }
      case 'biomes_citadel_triad':
      case 'biomes_citadel_all': {
        const conqSet = new Set();
        if (Array.isArray(state.conqueredSectors)) {
          for (const s of state.conqueredSectors) {
            const norm = _normalizeSectorElement(s);
            if (norm) conqSet.add(norm);
          }
        }
        return Math.max(existing, conqSet.size);
      }
      case 'biomes_architect':
        return Math.max(existing, (Number(state.architectDefeatedPhase) || 0) >= 1 ? 1 : 0);
      case 'build_keystone_overclocked':
        return Math.max(existing, (bossKilled && ctxKeystones.includes('glass_cannon')) ? 1 : 0);
      case 'build_keystone_architect':
        return Math.max(existing, (bossKilled && ctxKeystones.includes('ancestral_bond')) ? 1 : 0);
      case 'build_keystone_ignition':
        return Math.max(existing, (bossKilled && ctxKeystones.includes('avatar_of_fire')) ? 1 : 0);
      case 'build_keystone_singularity':
        return Math.max(existing, (bossKilled && ctxKeystones.includes('chaos_inoculation')) ? 1 : 0);
      case 'build_keystone_hemorrhage':
        return Math.max(existing, (bossKilled && ctxKeystones.includes('crimson_dance')) ? 1 : 0);
      case 'build_harmonic_boss':
        return Math.max(
          existing,
          Math.floor(Number(lt.harmonicBossClears) || 0),
          (bossKilled && context.hasHarmonicSequence) ? 1 : 0
        );
      case 'descent_depth_5':
      case 'descent_depth_10': {
        const bestD = Math.max(0, Math.floor(Number(state.bestDescentDepth) || 0));
        const ctxD = context.mode === 'descent' ? Math.max(0, Math.floor(Number(context.descentDepth) || 0)) : 0;
        return Math.max(existing, bestD, ctxD);
      }
      case 'descent_warden_1':
      case 'descent_warden_3':
        return Math.max(existing, Math.floor(Number(lt.crucibleWardensSlain) || 0));
      case 'challenge_flawless_boss':
        return Math.max(existing, Math.floor(Number(lt.flawlessBosses) || 0));
      case 'challenge_fast_citadel': {
        const fastSec = Number(lt.fastestCitadelSec) || 0;
        return Math.max(existing, (fastSec > 0 && fastSec <= 45) ? 1 : 0);
      }
      case 'challenge_fracture_boss':
        return Math.max(
          existing,
          Math.floor(Number(lt.fractureBossClears) || 0),
          (bossKilled && context.hasFractureKey) ? 1 : 0
        );
      case 'challenge_daily_60': {
        const bestDaily = globalState ? Math.max(0, Math.floor(Number(globalState.bestDailySurvivalSec) || 0)) : 0;
        const curDaily = context.isDailyRun ? Math.max(0, Math.floor(Number(context.runTime) || 0)) : 0;
        return Math.max(existing, bestDaily, curDaily);
      }
      case 'challenge_safe_extraction':
        return Math.max(
          existing,
          Math.floor(Number(lt.safeExtractions) || 0),
          Math.floor(Number(state.bestExtractionStreak) || 0),
          context.safeExtracted ? 1 : 0
        );
      case 'secrets_wanderer': {
        const hasLore = Array.isArray(state.unlockedTransmissions) && state.unlockedTransmissions.includes('encounter_wanderer');
        return Math.max(existing, Math.floor(Number(lt.wanderersMet) || 0), hasLore ? 1 : 0);
      }
      case 'secrets_mythic_vault': {
        const hasLore = Array.isArray(state.unlockedTransmissions) && state.unlockedTransmissions.includes('encounter_mythic_vault');
        return Math.max(existing, Math.floor(Number(lt.mythicVaultsOpened) || 0), hasLore ? 1 : 0);
      }
      case 'secrets_triple_threat': {
        const combo = (context.runWandererMet ? 1 : 0) + (context.runMythicVault ? 1 : 0) + (context.runNemesisOrCourier ? 1 : 0);
        return Math.max(existing, combo);
      }
      case 'secrets_lore_decoder': {
        const loreSet = new Set();
        if (Array.isArray(state.unlockedTransmissions)) {
          for (const tid of state.unlockedTransmissions) {
            if (typeof tid === 'string' && getLoreTransmission(tid.trim())) {
              loreSet.add(tid.trim());
            }
          }
        }
        return Math.max(existing, loreSet.size);
      }
      default:
        return existing;
    }
  }

  function evaluateCapstones(meta, context = {}) {
    const resolved = _resolveMeta(meta);
    if (!resolved) return { newlyUnlocked: [], updated: false, savedByCurrency: false };
    const { state } = resolved;
    const ach = _ensureAchievementState(state);
    const isSilent = Boolean(context && (context.silent || context.retroactive));
    const deferSave = Boolean(context && context.deferSave);

    const catTotal = Object.create(null);
    const catUnlocked = Object.create(null);
    let unlockedTotal = 0;
    for (let i = 0; i < ACHIEVEMENT_CATALOG.length; i++) {
      const def = ACHIEVEMENT_CATALOG[i];
      catTotal[def.category] = (catTotal[def.category] || 0) + 1;
      if (ach.unlocked[def.id]) {
        catUnlocked[def.category] = (catUnlocked[def.category] || 0) + 1;
        unlockedTotal += 1;
      }
    }

    const newlyUnlocked = [];
    let updated = false;
    let savedByCurrency = false;
    for (let i = 0; i < FEAT_CAPSTONES.length; i++) {
      const cap = FEAT_CAPSTONES[i];
      const met = cap.kind === 'seal'
        ? ((catTotal[cap.category] || 0) > 0 && (catUnlocked[cap.category] || 0) >= (catTotal[cap.category] || 0))
        : (unlockedTotal >= cap.target);
      const wasUnlocked = Boolean(ach.capstones[cap.id]);
      const wasClaimed = Boolean(ach.capstoneClaimed[cap.id]);

      if (met && !wasUnlocked) {
        ach.capstones[cap.id] = Date.now() || 1;
        updated = true;
        savedByCurrency = false;
        if (isSilent) {
          if (!wasClaimed) ach.capstoneClaimed[cap.id] = true;
        } else if (!wasClaimed) {
          ach.capstoneClaimed[cap.id] = true;
          const rw = cap.reward || {};
          const attrPts = Math.max(0, Math.floor(Number(rw.attrPoints) || 0));
          const perkPts = Math.max(0, Math.floor(Number(rw.perkPoints) || 0));
          const crystals = Math.max(0, Math.floor(Number(rw.crystals) || 0));
          const matter = Math.max(0, Math.floor(Number(rw.matter) || 0));
          const hasValidKey = Boolean(rw.fractureKey && FRACTURE_KEY_DEFS[rw.fractureKey]);

          if (attrPts > 0) {
            state.bonusAttributePoints = Math.max(0, Math.floor(Number(state.bonusAttributePoints) || 0)) + attrPts;
          }
          if (perkPts > 0) {
            state.perkPoints = Math.max(0, Math.floor(Number(state.perkPoints) || 0)) + perkPts;
          }
          if (hasValidKey) {
            if (!state.fractureKeys || typeof state.fractureKeys !== 'object') {
              state.fractureKeys = { dense_lattice: 1, twin_wardens: 0, volatile_flux: 0 };
            }
            state.fractureKeys[rw.fractureKey] = Math.max(0, Math.floor(Number(state.fractureKeys[rw.fractureKey]) || 0)) + 1;
          }
          if (crystals > 0 && meta && typeof meta.addPremium === 'function') {
            if (!meta.globalData && typeof meta.loadGlobal === 'function') meta.loadGlobal();
            meta.addPremium(crystals);
          }
          if (matter > 0) {
            _addMatter(meta, state, matter);
            if (meta && typeof meta.addCurrency === 'function') {
              savedByCurrency = true;
            }
          }
          newlyUnlocked.push(cap);
        }
      } else if (isSilent && wasUnlocked && !wasClaimed) {
        ach.capstoneClaimed[cap.id] = true;
        updated = true;
        savedByCurrency = false;
      }
    }

    if (updated && !deferSave) {
      _persist(meta);
    }

    return { newlyUnlocked, updated, savedByCurrency };
  }

  function evaluateAchievements(meta, context = {}) {
    const resolved = _resolveMeta(meta);
    if (!resolved) return { newlyUnlocked: [], newlyUnlockedCapstones: [], progressUpdated: false };
    const { state } = resolved;
    const globalState = (meta && meta.globalData && typeof meta.globalData === 'object') ? meta.globalData : null;
    const ach = _ensureAchievementState(state);
    const silent = Boolean(context && context.silent);
    const deferSave = Boolean(context && context.deferSave);
    const newlyUnlocked = [];
    let progressUpdated = false;

    for (const def of ACHIEVEMENT_CATALOG) {
      const rawVal = _computeAchievementProgress(def, state, globalState, context);
      const clamped = Math.min(def.target, Math.max(0, Math.floor(Number(rawVal) || 0)));
      const prevProg = Math.max(0, Math.floor(Number(ach.progress[def.id]) || 0));
      if (clamped > prevProg) {
        ach.progress[def.id] = clamped;
        progressUpdated = true;
      }

      if (clamped >= def.target && !ach.unlocked[def.id]) {
        if (meta && typeof meta.unlockAchievement === 'function') {
          const res = meta.unlockAchievement(def.id, def.reward, { silent, deferSave: true, skipCapstones: true });
          if (res && res.unlocked) {
            newlyUnlocked.push(def);
          }
        } else {
          ach.unlocked[def.id] = Date.now() || 1;
          if (!silent && !ach.claimed[def.id]) {
            ach.claimed[def.id] = true;
            const rw = def.reward || {};
            if (rw.matter > 0) _addMatter(meta, state, rw.matter);
            if (rw.crystals > 0 && meta && typeof meta.addPremium === 'function') meta.addPremium(rw.crystals);
            if (rw.perkPoints > 0) state.perkPoints = Math.max(0, Math.floor(Number(state.perkPoints) || 0)) + rw.perkPoints;
            if (rw.attrPoints > 0) state.bonusAttributePoints = Math.max(0, Math.floor(Number(state.bonusAttributePoints) || 0)) + rw.attrPoints;
            if (rw.fractureKey && FRACTURE_KEY_DEFS[rw.fractureKey]) {
              state.fractureKeys[rw.fractureKey] = Math.max(0, Math.floor(Number(state.fractureKeys[rw.fractureKey]) || 0)) + 1;
            }
          } else if (silent) {
            ach.claimed[def.id] = true;
          }
          newlyUnlocked.push(def);
        }
      } else if (silent && ach.unlocked[def.id] && !ach.claimed[def.id]) {
        ach.claimed[def.id] = true;
      }
    }

    const capRes = evaluateCapstones(meta, {
      silent,
      retroactive: Boolean(context && context.retroactive),
      deferSave: true
    });
    const newlyUnlockedCapstones = (capRes && Array.isArray(capRes.newlyUnlocked)) ? capRes.newlyUnlocked : [];
    const capUpdated = Boolean(capRes && capRes.updated);

    if ((newlyUnlocked.length > 0 || progressUpdated || newlyUnlockedCapstones.length > 0 || capUpdated) && !deferSave) {
      _persist(meta);
    }

    return { newlyUnlocked, newlyUnlockedCapstones, progressUpdated };
  }

  function getAchievementProgressSnapshot(meta) {
    const resolved = _resolveMeta(meta);
    const state = resolved ? resolved.state : null;
    const globalState = (meta && meta.globalData && typeof meta.globalData === 'object') ? meta.globalData : null;
    const ach = state ? _ensureAchievementState(state) : { unlocked: {}, progress: {}, claimed: {}, capstones: {}, capstoneClaimed: {} };
    const byCategory = {};
    for (const cat of ACHIEVEMENT_CATEGORIES) {
      byCategory[cat.id] = { id: cat.id, label: cat.label, color: cat.color, unlocked: 0, total: 0 };
    }
    const items = [];
    let unlockedCount = 0;

    for (const def of ACHIEVEMENT_CATALOG) {
      const unlocked = Boolean(ach.unlocked[def.id]);
      const claimed = Boolean(ach.claimed[def.id]);
      const rawProgress = state
        ? _computeAchievementProgress(def, state, globalState, {})
        : 0;
      const progress = unlocked ? def.target : Math.min(def.target, Math.max(0, Math.floor(Number(rawProgress) || 0)));
      if (unlocked) unlockedCount += 1;
      if (byCategory[def.category]) {
        byCategory[def.category].total += 1;
        if (unlocked) byCategory[def.category].unlocked += 1;
      }
      items.push({
        ...def,
        unlocked,
        unlockedAt: unlocked ? ach.unlocked[def.id] : 0,
        claimed,
        progress
      });
    }

    const capCategories = [];
    const capTiers = [];
    let sealsUnlocked = 0;
    let sealsTotal = 0;
    let tiersUnlocked = 0;
    let tiersTotal = 0;
    let capUnlockedCount = 0;
    let nextTier = null;

    for (let i = 0; i < FEAT_CAPSTONES.length; i++) {
      const cap = FEAT_CAPSTONES[i];
      const isCapUnlocked = Boolean(ach.capstones[cap.id]);
      const isCapClaimed = Boolean(ach.capstoneClaimed[cap.id]);
      if (isCapUnlocked) capUnlockedCount += 1;
      if (cap.kind === 'seal') {
        sealsTotal += 1;
        if (isCapUnlocked) sealsUnlocked += 1;
        const catInfo = byCategory[cap.category] || { unlocked: 0, total: cap.target || 0 };
        capCategories.push({
          id: cap.id,
          category: cap.category,
          unlocked: catInfo.unlocked,
          total: catInfo.total,
          sealed: isCapUnlocked,
          claimed: isCapClaimed
        });
      } else {
        tiersTotal += 1;
        if (isCapUnlocked) tiersUnlocked += 1;
        const tierEntry = {
          id: cap.id,
          shortLabel: cap.shortLabel,
          target: cap.target,
          unlocked: isCapUnlocked,
          claimed: isCapClaimed
        };
        capTiers.push(tierEntry);
        if (!isCapUnlocked && !nextTier) {
          nextTier = tierEntry;
        }
      }
    }

    const totalCount = ACHIEVEMENT_CATALOG.length;
    return {
      unlockedCount,
      totalCount,
      pct: totalCount > 0 ? Math.round((unlockedCount / totalCount) * 100) : 0,
      byCategory,
      items,
      capstones: {
        unlockedCount: capUnlockedCount,
        totalCount: FEAT_CAPSTONES.length,
        sealsUnlocked,
        sealsTotal,
        tiersUnlocked,
        tiersTotal,
        categories: capCategories,
        tiers: capTiers,
        nextTier
      }
    };
  }

  const RunSummary = (() => {
    const KEYSTONE_ORDER = Object.freeze([
      'glass_cannon',
      'ancestral_bond',
      'chaos_inoculation',
      'avatar_of_fire',
      'crimson_dance'
    ]);

    const KEYSTONE_NAMES = Object.freeze({
      glass_cannon: 'Overclocked Core',
      ancestral_bond: 'Autonomous Architect',
      chaos_inoculation: 'Synthetic Singularity',
      avatar_of_fire: 'Absolute Ignition',
      crimson_dance: 'Hemorrhaging Nanobots'
    });

    const HARMONIC_SEQUENCE_ORDER = (() => {
      const ids = [...Object.keys(HARMONIC_SEQUENCES)];
      for (const el of SHARD_ELEMENTS) {
        ids.push(`pure_${el}`);
      }
      for (let i = 0; i < SHARD_ELEMENTS.length; i++) {
        for (let j = i + 1; j < SHARD_ELEMENTS.length; j++) {
          const a = SHARD_ELEMENTS[i];
          const b = SHARD_ELEMENTS[j];
          if (HARMONIC_SEQUENCES[`${a}+${b}`] || HARMONIC_SEQUENCES[`${b}+${a}`]) continue;
          const pair = [a, b].sort();
          ids.push(`dual_${pair[0]}+${pair[1]}`);
        }
      }
      return Object.freeze(ids);
    })();

    const RELIC_ORDER = Object.freeze([
      ...Object.keys(SIGNATURE_CATALOG),
      ...Object.keys(APEX_RELIC_CATALOG)
    ]);

    const FRACTURE_KEY_ORDER = Object.freeze(['', ...FRACTURE_KEY_IDS]);
    const OUTCOMES = Object.freeze([
      'ARCHITECT CLEARED',
      'SAFE EXTRACTION',
      'CRUCIBLE FALL',
      'SYSTEM FAILURE'
    ]);
    const MODES = Object.freeze(['overworld', 'daily', 'descent']);
    const ELEMENT_COLORS = Object.freeze({
      fire: '#ff6b4a',
      frost: '#5cc4ff',
      storm: '#00eeff',
      toxin: '#33ff66',
      blood: '#ff4d88',
      holy: '#ffee88',
      earth: '#e0a462',
      void: '#00eeff'
    });
    const ELEMENT_ADJ = Object.freeze({
      fire: 'EMBER',
      frost: 'CRYO',
      storm: 'STORM',
      toxin: 'BLIGHT',
      blood: 'CRIMSON',
      holy: 'ASTRAL',
      earth: 'TECTONIC',
      void: 'VECTOR'
    });
    const ELEMENT_NOUN = Object.freeze({
      fire: 'EMBER',
      frost: 'FROST',
      storm: 'STORM',
      toxin: 'VENOM',
      blood: 'CRIMSON',
      holy: 'ASTRAL',
      earth: 'TECTONIC',
      void: 'CORE'
    });
    const ELEM_FX_KEYS = Object.freeze({
      fire: ['ignite', 'combustion', 'fireTrail', 'flameAura', 'meteor'],
      frost: ['chill', 'freeze', 'shatter', 'frostNova', 'glacialPath'],
      storm: ['shock', 'chainLightning', 'thunderstrike', 'conduit', 'staticCharge'],
      toxin: ['poisonNova', 'plague', 'acidPool', 'decay'],
      blood: ['bloodNova', 'corpseExplosion'],
      holy: ['smite', 'consecration', 'divineShield'],
      earth: ['rockShard', 'earthquake', 'petrify']
    });

    function _sanitizeSeed(rawSeed) {
      const cleaned = String(rawSeed || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
      return cleaned || '0';
    }

    function _getHarmonicSequenceName(id) {
      if (typeof id !== 'string' || !id) return '';
      if (HARMONIC_SEQUENCES[id]) return HARMONIC_SEQUENCES[id].name;
      if (id.startsWith('pure_')) {
        const el = id.slice(5);
        return `Pure ${_capFirst(el)} Resonance`;
      }
      if (id.startsWith('dual_')) return 'Dual Harmonic Link';
      return id;
    }

    function _getRelicName(id) {
      if (typeof id !== 'string' || !id) return '';
      const def = SIGNATURE_CATALOG[id] || APEX_RELIC_CATALOG[id];
      return def ? def.name : id;
    }

    function _fnv1a16Hex(payload) {
      let hash = 0x811c9dc5;
      const text = String(payload || '');
      for (let i = 0; i < text.length; i++) {
        hash ^= text.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193);
      }
      const folded = ((hash >>> 16) ^ (hash & 0xffff)) & 0xffff;
      return folded.toString(16).toUpperCase().padStart(4, '0');
    }

    /** Computes DPS, EHP and effective barrier with exact src/main.js parity. */
    function _computeDpsAndEhp(stats) {
      if (!stats || typeof stats !== 'object') return { dps: 0, ehp: 0, shield: 0 };
      const projCount = Math.max(1, stats.projectileCount || 1);
      const critAvg = 1 + (stats.critChance || 0) * ((stats.critMultiplier || 2) - 1);
      const procAvg = 1
        + 0.45 * (stats.splitChance || 0)
        + 0.45 * (stats.forkChance || 0)
        + 0.40 * (stats.rockShardChance || 0)
        + 0.30 * (stats.ricochetChance || 0);
      const dps = (stats.damage || 0) * (stats.fireRate || 1) * projCount * critAvg * procAvg;
      const perkShield = Number.isFinite(stats.aegisShieldCapacity)
        ? Math.max(0, stats.aegisShieldCapacity)
        : ((stats.specialEffects && stats.specialEffects.energyShield)
          ? (30 + Math.floor((stats.preKeystoneMaxHp || stats.maxHp || 100) * 0.25) * (Number(stats.specialEffects.energyShield.level) || 0))
          : 0);
      const shield = perkShield + (stats.bonusEnergyShield || 0);
      const hpPool = Math.max(1, (stats.maxHp || 1) + shield);
      const mitFactor = Math.max(0.48, 1 - Math.min(0.52, stats.damageMitigation || 0));
      const evadeFactor = Math.max(0.74, 1 - Math.min(0.26, stats.phaseEvasion || 0));
      const ehp = (hpPool / (mitFactor * evadeFactor)) + (stats.rawAttenuation || 0) * 1.5;
      return { dps, ehp, shield };
    }

    function _readMetaStateNoMutate(metaObj) {
      if (!metaObj || typeof metaObj !== 'object') return null;
      return (metaObj.data && typeof metaObj.data === 'object') ? metaObj.data : metaObj;
    }

    function _orderedUnique(items, orderList) {
      const set = new Set(items);
      const out = [];
      for (const id of orderList) {
        if (set.has(id)) out.push(id);
      }
      return out;
    }

    /** Encodes a RunSummary snapshot into a checksummed NC2 signal string. */
    function encodeBuildCode(snapshot) {
      const s = (snapshot && typeof snapshot === 'object') ? snapshot : {};
      const mChar = s.mode === 'daily' ? 'D' : (s.mode === 'descent' ? 'C' : 'O');
      const seed = _sanitizeSeed(s.seed);
      const phase = _clampInt(s.phase, 1, 4, 1);
      const sing = _clampInt(s.singularityLevel, 1, 5, 1);
      const depth = _clampInt(s.descentDepth, 1, 9999, 1);

      let kMask = 0;
      if (Array.isArray(s.activeKeystoneIds)) {
        for (let i = 0; i < KEYSTONE_ORDER.length; i++) {
          if (s.activeKeystoneIds.includes(KEYSTONE_ORDER[i])) kMask |= (1 << i);
        }
      }
      let hMask = 0;
      if (Array.isArray(s.harmonicSequenceIds)) {
        for (let i = 0; i < HARMONIC_SEQUENCE_ORDER.length; i++) {
          if (s.harmonicSequenceIds.includes(HARMONIC_SEQUENCE_ORDER[i])) hMask |= (1 << i);
        }
      }
      let rMask = 0;
      if (Array.isArray(s.relicIds)) {
        for (let i = 0; i < RELIC_ORDER.length; i++) {
          if (s.relicIds.includes(RELIC_ORDER[i])) rMask |= (1 << i);
        }
      }
      const rawKeyIdx = FRACTURE_KEY_ORDER.indexOf(typeof s.fractureKeyId === 'string' ? s.fractureKeyId : '');
      const keyIdx = rawKeyIdx >= 0 ? rawKeyIdx : 0;

      const body = `NC2-${mChar}${seed}-P${phase}S${sing}D${depth}-K${(kMask >>> 0).toString(16).toUpperCase()}-H${(hMask >>> 0).toString(16).toUpperCase()}-R${(rMask >>> 0).toString(16).toUpperCase()}-F${keyIdx}`;
      return `${body}-${_fnv1a16Hex(body)}`;
    }

    /** Validates and decodes an NC2 build code purely client-side. */
    function decodeBuildCode(rawCode) {
      if (typeof rawCode !== 'string') return { valid: false, reason: 'empty' };
      if (rawCode.length > 128) return { valid: false, reason: 'length' };
      if (/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(rawCode)) return { valid: false, reason: 'control_chars' };
      const clean = rawCode.trim().toUpperCase();
      if (!clean) return { valid: false, reason: 'empty' };
      const parts = clean.split('-');
      if (parts.length !== 8) {
        return { valid: false, reason: 'format' };
      }
      if (parts[0] !== 'NC2') {
        return { valid: false, reason: 'version' };
      }

      const modeSeedMatch = /^([ODC])([A-Z0-9]{1,16})$/.exec(parts[1]);
      if (!modeSeedMatch) return { valid: false, reason: 'mode_seed' };
      const mChar = modeSeedMatch[1];
      const mode = mChar === 'D' ? 'daily' : (mChar === 'C' ? 'descent' : 'overworld');
      const seed = modeSeedMatch[2];

      const psdMatch = /^P([1-4])S([1-5])D(\d{1,4})$/.exec(parts[2]);
      if (!psdMatch) return { valid: false, reason: 'phase_sing_depth' };
      const phase = parseInt(psdMatch[1], 10);
      const singularityLevel = parseInt(psdMatch[2], 10);
      const descentDepth = parseInt(psdMatch[3], 10);
      if (descentDepth < 1) return { valid: false, reason: 'depth_range' };

      const kMatch = /^K([0-9A-F]{1,2})$/.exec(parts[3]);
      if (!kMatch) return { valid: false, reason: 'keystone_hex' };
      const kMask = parseInt(kMatch[1], 16);
      if (kMask > ((1 << KEYSTONE_ORDER.length) - 1)) return { valid: false, reason: 'keystone_range' };

      const hMatch = /^H([0-9A-F]{1,7})$/.exec(parts[4]);
      if (!hMatch) return { valid: false, reason: 'harmonic_hex' };
      const hMask = parseInt(hMatch[1], 16);
      if (hMask > ((1 << HARMONIC_SEQUENCE_ORDER.length) - 1)) return { valid: false, reason: 'harmonic_range' };

      const rMatch = /^R([0-9A-F]{1,3})$/.exec(parts[5]);
      if (!rMatch) return { valid: false, reason: 'relic_hex' };
      const rMask = parseInt(rMatch[1], 16);
      if (rMask > ((1 << RELIC_ORDER.length) - 1)) return { valid: false, reason: 'relic_range' };

      const fMatch = /^F([0-3])$/.exec(parts[6]);
      if (!fMatch) return { valid: false, reason: 'fracture_key' };
      const keyIdx = parseInt(fMatch[1], 10);
      const fractureKeyId = FRACTURE_KEY_ORDER[keyIdx] || '';

      if (!/^[0-9A-F]{4}$/.test(parts[7])) return { valid: false, reason: 'checksum_format' };
      const expectedChecksum = _fnv1a16Hex(parts.slice(0, 7).join('-'));
      if (parts[7] !== expectedChecksum) return { valid: false, reason: 'checksum_mismatch' };

      const activeKeystoneIds = [];
      for (let i = 0; i < KEYSTONE_ORDER.length; i++) {
        if ((kMask & (1 << i)) !== 0) activeKeystoneIds.push(KEYSTONE_ORDER[i]);
      }
      const harmonicSequenceIds = [];
      for (let i = 0; i < HARMONIC_SEQUENCE_ORDER.length; i++) {
        if ((hMask & (1 << i)) !== 0) harmonicSequenceIds.push(HARMONIC_SEQUENCE_ORDER[i]);
      }
      const relicIds = [];
      for (let i = 0; i < RELIC_ORDER.length; i++) {
        if ((rMask & (1 << i)) !== 0) relicIds.push(RELIC_ORDER[i]);
      }

      return {
        valid: true,
        version: 'NC2',
        code: clean,
        mode,
        seed,
        phase,
        singularityLevel,
        descentDepth,
        activeKeystoneIds,
        harmonicSequenceIds,
        relicIds,
        fractureKeyId,
        checksum: parts[7]
      };
    }

    function _sanitizePerkEntry(raw) {
      if (!raw || typeof raw !== 'object') return null;
      const id = typeof raw.id === 'string' ? raw.id.trim().slice(0, 48) : '';
      if (!id || raw.isKeystone === true || KEYSTONE_ORDER.includes(id)) return null;
      const rawName = typeof raw.name === 'string' ? raw.name.replace(/[\r\n]+/g, ' ').trim().slice(0, 48) : '';
      const name = rawName || id;
      const stacks = _clampInt(raw.stacks, 1, 99, 1);
      return { id, name, stacks };
    }

    function _sanitizeTopPerksList(list) {
      if (!Array.isArray(list)) return [];
      const out = [];
      const seen = new Set();
      for (const item of list) {
        const clean = _sanitizePerkEntry(item);
        if (!clean || seen.has(clean.id)) continue;
        seen.add(clean.id);
        out.push(clean);
        if (out.length >= 3) break;
      }
      return out;
    }

    function _extractTopPerks(game, opts) {
      if (opts && Array.isArray(opts.topPerks)) {
        return _sanitizeTopPerksList(opts.topPerks);
      }
      const perksList = (game && game.statManager && Array.isArray(game.statManager.perks))
        ? game.statManager.perks
        : [];
      if (!perksList.length) return [];
      const byId = new Map();
      for (let i = 0; i < perksList.length; i++) {
        const p = perksList[i];
        if (!p || typeof p !== 'object' || typeof p.id !== 'string') continue;
        const id = p.id.trim().slice(0, 48);
        if (!id || p.isKeystone === true || KEYSTONE_ORDER.includes(id)) continue;
        const rawName = typeof p.name === 'string' ? p.name.replace(/[\r\n]+/g, ' ').trim().slice(0, 48) : '';
        const name = rawName || id;
        const isSpecial = Boolean(p.unique || p.element || p.specialEffect || (Number(p.weight) > 0 && Number(p.weight) < 100));
        const prev = byId.get(id);
        if (prev) {
          prev.stacks = Math.min(99, prev.stacks + 1);
        } else {
          byId.set(id, { id, name, stacks: 1, isSpecial: isSpecial ? 1 : 0, firstIdx: i });
        }
      }
      const ranked = Array.from(byId.values()).sort((a, b) => (
        (b.stacks - a.stacks)
        || (b.isSpecial - a.isSpecial)
        || (a.firstIdx - b.firstIdx)
      ));
      return ranked.slice(0, 3).map(entry => ({
        id: entry.id,
        name: entry.name,
        stacks: entry.stacks
      }));
    }

    /** Deterministically derives a build archetype signature without mutating inputs. */
    function deriveBuildArchetype(stats, metaState, keystones, harmonics, relics) {
      const s = (stats && typeof stats === 'object') ? stats : null;
      const mState = _readMetaStateNoMutate(metaState);
      const fx = (s && s.specialEffects && typeof s.specialEffects === 'object') ? s.specialEffects : {};

      const rawK = [];
      if (Array.isArray(keystones)) {
        for (const k of keystones) {
          if (KEYSTONE_ORDER.includes(k)) rawK.push(k);
        }
      } else {
        if (fx.glassCannon) rawK.push('glass_cannon');
        if (fx.ancestralBond) rawK.push('ancestral_bond');
        if (fx.chaosInoculation) rawK.push('chaos_inoculation');
        if (fx.avatarOfFire) rawK.push('avatar_of_fire');
        if (fx.crimsonDance) rawK.push('crimson_dance');
      }
      const kList = _orderedUnique(rawK, KEYSTONE_ORDER);

      const rawH = [];
      if (Array.isArray(harmonics)) {
        for (const h of harmonics) {
          if (typeof h === 'string' && HARMONIC_SEQUENCE_ORDER.includes(h)) rawH.push(h);
        }
      } else {
        if (s && Array.isArray(s.harmonicSequences)) {
          for (const seq of s.harmonicSequences) {
            if (seq && typeof seq.id === 'string' && HARMONIC_SEQUENCE_ORDER.includes(seq.id)) rawH.push(seq.id);
          }
        }
        if (mState && mState.equippedModules && typeof mState.equippedModules === 'object') {
          for (const slot of ALL_SLOT_KEYS) {
            const mod = mState.equippedModules[slot];
            if (!mod || typeof mod !== 'object') continue;
            const seq = detectHarmonicSequence(mod);
            if (seq && seq.id && HARMONIC_SEQUENCE_ORDER.includes(seq.id)) rawH.push(seq.id);
          }
        }
      }
      const hList = _orderedUnique(rawH, HARMONIC_SEQUENCE_ORDER);

      const rawR = [];
      if (Array.isArray(relics)) {
        for (const r of relics) {
          if (typeof r === 'string' && RELIC_ORDER.includes(r)) rawR.push(r);
        }
      } else if (mState && mState.equippedModules && typeof mState.equippedModules === 'object') {
        for (const slot of ALL_SLOT_KEYS) {
          const mod = mState.equippedModules[slot];
          if (!mod || typeof mod !== 'object') continue;
          if (typeof mod.signatureId === 'string' && SIGNATURE_CATALOG[mod.signatureId]) rawR.push(mod.signatureId);
          if (typeof mod.relicId === 'string' && APEX_RELIC_CATALOG[mod.relicId]) rawR.push(mod.relicId);
        }
      }
      const rList = _orderedUnique(rawR, RELIC_ORDER);

      const elemScores = {};
      for (const el of SHARD_ELEMENTS) elemScores[el] = 0;

      if (kList.includes('avatar_of_fire') || fx.avatarOfFire) elemScores.fire += 1000;
      if (kList.includes('crimson_dance') || fx.crimsonDance) elemScores.blood += 24;
      if (kList.includes('chaos_inoculation') || fx.chaosInoculation) elemScores.toxin += 12;

      const eb = (s && s.elemBonuses && typeof s.elemBonuses === 'object') ? s.elemBonuses : null;
      const seb = (s && s.socketedElemBonuses && typeof s.socketedElemBonuses === 'object') ? s.socketedElemBonuses : null;
      const upgrades = (mState && mState.upgrades && typeof mState.upgrades === 'object') ? mState.upgrades : null;

      for (const el of SHARD_ELEMENTS) {
        if (eb) elemScores[el] += Math.max(0, Number(eb[el]) || 0) * 100;
        if (seb) elemScores[el] += Math.max(0, Number(seb[el]) || 0) * 120;
        const mast = Math.max(
          Math.max(0, Number(s && s[`${el}Mastery`]) || 0),
          Math.max(0, Number(upgrades && upgrades[`${el}Mastery`]) || 0)
        );
        elemScores[el] += mast * 8;
        const fxKeys = ELEM_FX_KEYS[el];
        if (fxKeys) {
          for (const fk of fxKeys) {
            if (fx[fk]) elemScores[el] += 6;
          }
        }
      }
      if (s && Number(s.lifesteal) > 0.01) elemScores.blood += 5;

      for (const hId of hList) {
        if (HARMONIC_SEQUENCES[hId] && Array.isArray(HARMONIC_SEQUENCES[hId].elements)) {
          const els = HARMONIC_SEQUENCES[hId].elements;
          for (let i = 0; i < els.length; i++) {
            const eName = els[i];
            if (elemScores[eName] !== undefined) elemScores[eName] += (i === 0 ? 17 : 16);
          }
        } else if (hId.startsWith('pure_')) {
          const pEl = hId.slice(5);
          if (elemScores[pEl] !== undefined) elemScores[pEl] += 32;
        } else if (hId.startsWith('dual_')) {
          const parts = hId.slice(5).split('+');
          for (const dEl of parts) {
            if (elemScores[dEl] !== undefined) elemScores[dEl] += 14;
          }
        }
      }

      for (const rId of rList) {
        const sigDef = SIGNATURE_CATALOG[rId];
        if (sigDef && sigDef.bossElement && elemScores[sigDef.bossElement] !== undefined) {
          elemScores[sigDef.bossElement] += 18;
        }
      }

      if (!seb && mState && mState.equippedModules && typeof mState.equippedModules === 'object') {
        for (const slot of ALL_SLOT_KEYS) {
          const mod = mState.equippedModules[slot];
          if (!mod || !Array.isArray(mod.sockets)) continue;
          for (const sock of mod.sockets) {
            if (sock && SHARD_ELEMENTS.includes(sock.element)) {
              elemScores[sock.element] += (sock.tier === 2 ? 14 : 8);
            }
          }
        }
      }

      if (s && typeof s.dominantShardElement === 'string' && elemScores[s.dominantShardElement] !== undefined) {
        elemScores[s.dominantShardElement] += 0.5;
      }

      let dominantElement = 'void';
      let bestElemScore = 0;
      for (const el of SHARD_ELEMENTS) {
        if (elemScores[el] > bestElemScore) {
          bestElemScore = elemScores[el];
          dominantElement = el;
        }
      }

      const attrs = (s && s.appliedAttributes && typeof s.appliedAttributes === 'object')
        ? s.appliedAttributes
        : ((mState && mState.spentAttributes && typeof mState.spentAttributes === 'object') ? mState.spentAttributes : {});
      const dp = Math.max(0, Number(attrs.destructivePower) || 0);
      const kc = Math.max(0, Number(attrs.kineticCadence) || 0);
      const sv = Math.max(0, Number(attrs.structuralVitality) || 0);
      const sr = Math.max(0, Number(attrs.signalResonance) || 0);

      const procSum = (Number(s && s.splitChance) || 0)
        + (Number(s && s.forkChance) || 0)
        + (Number(s && s.rockShardChance) || 0)
        + (Number(s && s.ricochetChance) || 0);

      const vanguardScore = sv * 1.5
        + ((fx.energyShield || fx.thorns || fx.regen || fx.divineShield || fx.consecration) ? 18 : 0)
        + ((Number(s && s.bonusEnergyShield) >= 40 || Number(s && s.rawAttenuation) >= 35 || Number(s && s.damageMitigation) >= 0.20) ? 14 : 0)
        + (rList.some(r => r === 'sig_holy_shell' || r === 'sig_toxin_shell' || r === 'relic_aegis_starforge') ? 14 : 0)
        + (hList.includes('frost+earth') ? 12 : 0);

      const barrageScore = ((Number(s && s.projectileCount) >= 3) ? 22 : ((Number(s && s.projectileCount) >= 2) ? 10 : 0))
        + (procSum >= 0.25 ? 18 : 0)
        + ((fx.shotgun || fx.echo) ? 14 : 0)
        + (rList.includes('sig_architect_prism') ? 14 : 0);

      const phantomScore = (Number(s && s.critChance) >= 0.28 ? 18 : 0)
        + (Number(s && s.critMultiplier) >= 2.6 ? 14 : 0)
        + ((fx.castOnCrit || fx.sniper || fx.pointBlank) ? 16 : 0);

      const catalystScore = sr * 1.4
        + (hList.length >= 2 ? 20 : (hList.length === 1 ? 10 : 0))
        + (hList.some(h => h.startsWith('pure_')) ? 12 : 0)
        + (rList.some(r => r === 'sig_architect_relay' || r === 'relic_void_harvester') ? 12 : 0);

      const strikerScore = dp * 1.1 + kc * 1.2
        + (Number(s && s.fireRate) >= 3.2 ? 16 : 0)
        + (Number(s && s.damage) >= 40 ? 10 : 0)
        + ((fx.accelerant || fx.phasing) ? 10 : 0);

      const roleCandidates = [
        ['VANGUARD', vanguardScore],
        ['BARRAGE', barrageScore],
        ['PHANTOM', phantomScore],
        ['CATALYST', catalystScore],
        ['STRIKER', strikerScore]
      ];
      let roleNoun = dominantElement === 'void' ? 'CHASSIS' : 'CORE';
      let bestRoleScore = 0;
      for (const [candidateNoun, candidateScore] of roleCandidates) {
        if (candidateScore > bestRoleScore) {
          bestRoleScore = candidateScore;
          roleNoun = candidateNoun;
        }
      }

      let archetypeTitle = 'VECTOR CHASSIS';
      const primaryKeystone = kList.length > 0 ? kList[0] : '';
      if (primaryKeystone === 'glass_cannon') {
        archetypeTitle = `OVERCLOCKED ${ELEMENT_NOUN[dominantElement] || 'CORE'}`;
      } else if (primaryKeystone === 'ancestral_bond') {
        archetypeTitle = dominantElement === 'void'
          ? 'AUTONOMOUS SENTINEL'
          : `AUTONOMOUS ${ELEMENT_NOUN[dominantElement] || 'CORE'}`;
      } else if (primaryKeystone === 'chaos_inoculation') {
        archetypeTitle = dominantElement === 'void'
          ? 'SYNTHETIC AEGIS'
          : `SYNTHETIC ${ELEMENT_NOUN[dominantElement] || 'CORE'}`;
      } else if (primaryKeystone === 'avatar_of_fire') {
        archetypeTitle = (roleNoun !== 'CHASSIS' && roleNoun !== 'CORE')
          ? `IGNITION ${roleNoun}`
          : 'SOLAR IGNITION';
      } else if (primaryKeystone === 'crimson_dance') {
        archetypeTitle = dominantElement === 'blood'
          ? `CRIMSON ${(roleNoun === 'CHASSIS' || roleNoun === 'CORE') ? 'REAPER' : roleNoun}`
          : `CRIMSON ${ELEMENT_NOUN[dominantElement] || 'CORE'}`;
      } else if (dominantElement === 'void') {
        archetypeTitle = roleNoun === 'CHASSIS' ? 'VECTOR CHASSIS' : `KINETIC ${roleNoun}`;
      } else {
        archetypeTitle = `${ELEMENT_ADJ[dominantElement] || 'VECTOR'} ${roleNoun === 'CHASSIS' ? 'CORE' : roleNoun}`;
      }

      return {
        dominantElement,
        archetypeTitle,
        archetypeColor: ELEMENT_COLORS[dominantElement] || '#00eeff'
      };
    }

    function _safeFiniteNonNeg(val) {
      const n = Number(val);
      return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
    }

    /** Computes a deterministic non-negative integer RunScore for ranking and sharing. */
    function computeRunScore(snapshot) {
      const s = (snapshot && typeof snapshot === 'object' && !Array.isArray(snapshot)) ? snapshot : {};
      const mode = MODES.includes(s.mode) ? s.mode : 'overworld';
      const outcome = typeof s.outcome === 'string' ? s.outcome : '';
      const phase = _clampInt(s.phase, 1, 4, 1);
      const singularityLevel = _clampInt(s.singularityLevel, 1, 5, 1);
      const descentDepth = _clampInt(s.descentDepth, 1, 9999, 1);
      const runTime = _safeFiniteNonNeg(s.runTime);
      const enemiesKilled = _safeFiniteNonNeg(s.enemiesKilled);
      const bossesDefeated = Math.min(999, _safeFiniteNonNeg(s.bossesDefeated));
      const bestKillStreak = _safeFiniteNonNeg(s.bestKillStreak);
      const dps = _safeFiniteNonNeg(s.dps);
      const ehp = _safeFiniteNonNeg(s.ehp);
      const gearPower = _safeFiniteNonNeg(s.gearPower);
      const keystonesCount = Array.isArray(s.activeKeystoneIds) ? Math.min(KEYSTONE_ORDER.length, s.activeKeystoneIds.length) : 0;
      const harmonicsCount = Array.isArray(s.harmonicSequenceIds) ? Math.min(HARMONIC_SEQUENCE_ORDER.length, s.harmonicSequenceIds.length) : 0;
      const relicsCount = Array.isArray(s.relicIds) ? Math.min(RELIC_ORDER.length, s.relicIds.length) : 0;
      const hasFracture = Boolean(typeof s.fractureKeyId === 'string' && FRACTURE_KEY_DEFS[s.fractureKeyId]);
      const outcomeBonus = outcome === 'ARCHITECT CLEARED' ? 2500 : (outcome === 'SAFE EXTRACTION' ? 1200 : 0);

      const raw = (
        runTime * 10
        + enemiesKilled * 4
        + bossesDefeated * 350
        + bestKillStreak * 25
        + Math.round(dps * 0.6)
        + Math.round(ehp * 0.25)
        + gearPower * 3
        + phase * 400
        + (singularityLevel - 1) * 350
        + (mode === 'descent' ? descentDepth * 320 : 0)
        + outcomeBonus
        + keystonesCount * 300
        + harmonicsCount * 250
        + relicsCount * 200
        + (hasFracture ? 450 : 0)
      );
      return Number.isFinite(raw) ? Math.max(0, Math.floor(raw)) : 0;
    }

    function _resolveScore(obj) {
      if (obj && typeof obj === 'object') {
        const raw = Number(obj.score);
        if (Number.isFinite(raw) && raw >= 0) return Math.floor(raw);
        return computeRunScore(obj);
      }
      return 0;
    }

    function _isBetterRecord(cand, prev) {
      if (!cand || typeof cand !== 'object') return false;
      if (!prev || typeof prev !== 'object') return true;
      const cScore = _resolveScore(cand);
      const pScore = _resolveScore(prev);
      if (cScore !== pScore) return cScore > pScore;
      const cPhase = _clampInt(cand.phase, 1, 4, 1);
      const pPhase = _clampInt(prev.phase, 1, 4, 1);
      if (cPhase !== pPhase) return cPhase > pPhase;
      const cDepth = _clampInt(cand.descentDepth, 1, 9999, 1);
      const pDepth = _clampInt(prev.descentDepth, 1, 9999, 1);
      return cDepth > pDepth;
    }

    const DESCENT_OVERWORLD_LEAK_RE = /\b(VOID SANCTUM|SANCTUM|CITADEL|CITADELS|OUTPOST|WANDERER|ARCHITECT|SECTOR|MONOLITH|MYTHIC VAULT|DAILY RIFT|WARP:LOCKED)\b/i;

    function _formatCompactMetric(n) {
      const num = Number(n);
      if (!Number.isFinite(num) || num <= 0) return '0';
      const v = Math.floor(num);
      const trimDec = (s) => (s.includes('.') ? s.replace(/\.?0+$/, '') : s);
      if (v >= 999950000) return `${trimDec((v / 1000000000).toFixed(2))}B`;
      if (v >= 999500) return `${trimDec((v / 1000000).toFixed(v >= 10000000 ? 1 : 2))}M`;
      if (v >= 1000) return `${trimDec((v / 1000).toFixed(v >= 99950 ? 0 : 1))}K`;
      return String(v);
    }

    function _sanitizeRunHighlights(list, mode) {
      if (!Array.isArray(list)) return [];
      const out = [];
      const seen = new Set();
      for (const item of list) {
        if (typeof item !== 'string') continue;
        const clean = item.replace(/[\r\n]+/g, ' ').trim().toUpperCase().slice(0, 24);
        if (!clean || seen.has(clean)) continue;
        if (mode === 'descent' && DESCENT_OVERWORLD_LEAK_RE.test(clean)) continue;
        seen.add(clean);
        out.push(clean);
        if (out.length >= 3) break;
      }
      return out;
    }

    /** Compares a snapshot against saved PB, Daily PB, and Crucible PB records without mutating inputs. */
    function compareAgainstRecords(snapshot, meta) {
      const s = (snapshot && typeof snapshot === 'object') ? snapshot : captureRunSnapshot(null, meta);
      const mState = _readMetaStateNoMutate(meta);
      const prevBest = (mState && mState.bestRunSummary && typeof mState.bestRunSummary === 'object')
        ? mState.bestRunSummary
        : null;
      const prevDaily = (mState && mState.bestDailySummary && typeof mState.bestDailySummary === 'object' && mState.bestDailySummary.mode === 'daily')
        ? mState.bestDailySummary
        : null;
      const prevDescent = (mState && mState.bestDescentSummary && typeof mState.bestDescentSummary === 'object' && mState.bestDescentSummary.mode === 'descent')
        ? mState.bestDescentSummary
        : null;

      const score = _resolveScore(s);
      const pbDelta = prevBest ? (score - _resolveScore(prevBest)) : null;
      const isNewBest = _isBetterRecord(s, prevBest);

      const isDaily = s.mode === 'daily';
      const dailyDelta = (isDaily && prevDaily)
        ? (score - _resolveScore(prevDaily))
        : null;
      const isNewDailyBest = isDaily ? _isBetterRecord(s, prevDaily) : false;

      const isDescent = s.mode === 'descent';
      const descentDelta = (isDescent && prevDescent)
        ? (score - _resolveScore(prevDescent))
        : null;
      const isNewDescentBest = Boolean(isDescent && prevDescent && _isBetterRecord(s, prevDescent));

      const arch = (typeof s.archetypeTitle === 'string' && s.archetypeTitle.trim() && s.dominantElement)
        ? {
            dominantElement: ELEMENT_COLORS[s.dominantElement] ? s.dominantElement : 'void',
            archetypeTitle: s.archetypeTitle.replace(/[\r\n]+/g, ' ').trim().toUpperCase().slice(0, 36),
            archetypeColor: (typeof s.archetypeColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(s.archetypeColor))
              ? s.archetypeColor
              : (ELEMENT_COLORS[s.dominantElement] || '#00eeff')
          }
        : deriveBuildArchetype(null, mState, s.activeKeystoneIds, s.harmonicSequenceIds, s.relicIds);

      return {
        ...s,
        dominantElement: arch.dominantElement,
        archetypeTitle: arch.archetypeTitle,
        archetypeColor: arch.archetypeColor,
        topPerks: _sanitizeTopPerksList(s.topPerks),
        bossesDefeated: Math.min(999, Math.max(0, Math.floor(Number(s.bossesDefeated) || 0))),
        totalDamageDealt: _safeFiniteNonNeg(Math.round(Number(s.totalDamageDealt) || 0)),
        peakHit: _safeFiniteNonNeg(Math.round(Number(s.peakHit) || 0)),
        citadelsCleared: isDescent ? 0 : _clampInt(s.citadelsCleared, 0, 7, 0),
        capstoneTier: _clampInt(s.capstoneTier, 0, 4, 0),
        capstoneSeals: _clampInt(s.capstoneSeals, 0, 6, 0),
        runHighlights: _sanitizeRunHighlights(s.runHighlights, s.mode),
        pbDelta,
        dailyDelta,
        descentDelta,
        isNewBest,
        isNewDailyBest,
        isNewDescentBest
      };
    }

    /** Evaluates whether a live snapshot crosses saved PB or Daily PB scores without mutating inputs. */
    function evaluateLivePace(liveSnap, meta) {
      const s = (liveSnap && typeof liveSnap === 'object' && !Array.isArray(liveSnap)) ? liveSnap : null;
      const mState = _readMetaStateNoMutate(meta);
      const liveScore = s ? _resolveScore(s) : 0;

      const prevBest = (mState && mState.bestRunSummary && typeof mState.bestRunSummary === 'object')
        ? mState.bestRunSummary
        : null;
      const rawTargetPb = prevBest ? _resolveScore(prevBest) : 0;
      const targetPbScore = rawTargetPb > 0 ? rawTargetPb : 0;
      const pbDelta = targetPbScore > 0 ? (liveScore - targetPbScore) : null;
      const crossedPb = targetPbScore > 0 && liveScore > targetPbScore;

      const isDaily = Boolean(s && s.mode === 'daily');
      const prevDaily = (isDaily && mState && mState.bestDailySummary && typeof mState.bestDailySummary === 'object' && mState.bestDailySummary.mode === 'daily')
        ? mState.bestDailySummary
        : null;
      const rawTargetDaily = prevDaily ? _resolveScore(prevDaily) : 0;
      const targetDailyScore = rawTargetDaily > 0 ? rawTargetDaily : 0;
      const dailyDelta = (isDaily && targetDailyScore > 0) ? (liveScore - targetDailyScore) : null;
      const crossedDaily = isDaily && targetDailyScore > 0 && liveScore > targetDailyScore;

      return {
        crossedPb,
        crossedDaily,
        pbDelta,
        dailyDelta,
        targetPbScore,
        targetDailyScore
      };
    }

    /** Evaluates live PB, Daily PB, and Crucible PB pace without modifying evaluateLivePace's 6-key contract. */
    function evaluateModePace(liveSnap, meta) {
      const base = evaluateLivePace(liveSnap, meta);
      const s = (liveSnap && typeof liveSnap === 'object' && !Array.isArray(liveSnap)) ? liveSnap : null;
      const mState = _readMetaStateNoMutate(meta);
      const liveScore = s ? _resolveScore(s) : 0;
      const isDescent = Boolean(s && s.mode === 'descent');
      const prevDescent = (isDescent && mState && mState.bestDescentSummary && typeof mState.bestDescentSummary === 'object' && mState.bestDescentSummary.mode === 'descent')
        ? mState.bestDescentSummary
        : null;
      const rawTargetDescent = prevDescent ? _resolveScore(prevDescent) : 0;
      const targetDescentScore = rawTargetDescent > 0 ? rawTargetDescent : 0;
      const descentDelta = (isDescent && targetDescentScore > 0) ? (liveScore - targetDescentScore) : null;
      const crossedDescent = isDescent && targetDescentScore > 0 && liveScore > targetDescentScore;

      return {
        ...base,
        crossedDescent,
        descentDelta,
        targetDescentScore
      };
    }

    /** Captures a deterministic, null-safe run summary snapshot. */
    function captureRunSnapshot(game, meta, opts = {}) {
      const g = (game && typeof game === 'object') ? game : null;
      const m = (meta && typeof meta === 'object') ? meta : null;
      const o = (opts && typeof opts === 'object') ? opts : {};
      const metaState = _readMetaStateNoMutate(m);

      let mode = 'overworld';
      if (o.mode === 'overworld' || o.mode === 'daily' || o.mode === 'descent') {
        mode = o.mode;
      } else if (o.isDailyRun || (g && g.isDailyRun)) {
        mode = 'daily';
      } else if (o.isDescentMode || (g && g.isDescentMode)) {
        mode = 'descent';
      }

      let outcome = mode === 'descent' ? 'CRUCIBLE FALL' : 'SYSTEM FAILURE';
      if (mode !== 'descent' && (o.architectDefeated || (g && g._architectDefeatedThisRun))) {
        outcome = 'ARCHITECT CLEARED';
      } else if (o.extracted || o.safeExtracted || (g && g.safeExtractBonus > 0)) {
        outcome = 'SAFE EXTRACTION';
      } else if (o.outcome && OUTCOMES.includes(o.outcome) && !(mode === 'descent' && o.outcome === 'ARCHITECT CLEARED')) {
        outcome = o.outcome;
      }

      const rawSeed = mode === 'daily'
        ? (o.dailySeed ?? (g && g.dailySeed) ?? (m && typeof m.getTodaySeedKey === 'function' ? m.getTodaySeedKey() : '') ?? (g && g.runSeed) ?? '0')
        : (o.seed ?? (g && g.runSeed) ?? '0');
      const seed = _sanitizeSeed(rawSeed);

      const phaseCfg = (g && typeof g.getActivePhaseConfig === 'function') ? g.getActivePhaseConfig() : null;
      const phase = _clampInt(o.phase ?? (phaseCfg && phaseCfg.phase) ?? (metaState && metaState.selectedPhase), 1, 4, 1);
      const singularityLevel = _clampInt(o.singularityLevel ?? (phaseCfg && phaseCfg.singularityLevel) ?? (metaState && metaState.singularityLevel), 1, 5, 1);
      const descentDepth = _clampInt(o.descentDepth ?? (g && g.descentDepth), 1, 9999, 1);
      const playerLevel = _clampInt(o.playerLevel ?? (g && g.player && g.player.level), 1, 999, 1);
      const runTime = _safeFiniteNonNeg(o.runTime ?? (g && g.runTime) ?? 0);
      const enemiesKilled = _safeFiniteNonNeg(o.enemiesKilled ?? (g && g.enemiesKilled) ?? 0);
      const bossesDefeated = Math.min(999, _safeFiniteNonNeg(o.bossesDefeated ?? (g && g._runBossesDefeated) ?? 0));
      const bestKillStreak = _safeFiniteNonNeg(o.bestKillStreak ?? (g && g.bestKillStreak) ?? 0);
      const extractionStreak = _safeFiniteNonNeg(o.extractionStreak ?? (metaState && metaState.extractionStreak) ?? 0);
      const gearPower = _safeFiniteNonNeg(o.gearPower ?? (m ? getEquippedGearPower(m) : 0));

      const stats = o.stats || (g && g.statManager && typeof g.statManager.getCurrentStats === 'function' ? g.statManager.getCurrentStats() : null);
      const metrics = _computeDpsAndEhp(stats);
      const dps = stats ? _safeFiniteNonNeg(Math.round(metrics.dps || 0)) : _safeFiniteNonNeg(Math.round(Number(o.dps) || 0));
      const ehp = stats ? _safeFiniteNonNeg(Math.round(metrics.ehp || 0)) : _safeFiniteNonNeg(Math.round(Number(o.ehp) || 0));
      const shield = stats ? _safeFiniteNonNeg(Math.round(metrics.shield || 0)) : _safeFiniteNonNeg(Math.round(Number(o.shield) || 0));

      const featSnap = m ? getAchievementProgressSnapshot(m) : null;
      const featsUnlocked = _clampInt(o.featsUnlocked ?? (featSnap && featSnap.unlockedCount), 0, ACHIEVEMENT_CATALOG.length, 0);
      const featsTotal = _clampInt(o.featsTotal ?? (featSnap && featSnap.totalCount), 1, 999, ACHIEVEMENT_CATALOG.length);
      const capstoneTier = _clampInt(o.capstoneTier ?? (featSnap && featSnap.capstones && featSnap.capstones.tiersUnlocked), 0, 4, 0);
      const capstoneSeals = _clampInt(o.capstoneSeals ?? (featSnap && featSnap.capstones && featSnap.capstones.sealsUnlocked), 0, 6, 0);
      const totalDamageDealt = _safeFiniteNonNeg(Math.round(Number(o.totalDamageDealt ?? (g && g._runTotalDamage) ?? 0) || 0));
      const peakHit = _safeFiniteNonNeg(Math.round(Number(o.peakHit ?? (g && g._runPeakHit) ?? 0) || 0));
      const citadelsCleared = mode === 'descent' ? 0 : _clampInt(o.citadelsCleared ?? (g && g._runCitadelsCleared), 0, 7, 0);

      const rawKeystones = [];
      if (Array.isArray(o.activeKeystoneIds)) {
        for (const k of o.activeKeystoneIds) {
          if (KEYSTONE_ORDER.includes(k)) rawKeystones.push(k);
        }
      }
      const fx = (stats && stats.specialEffects && typeof stats.specialEffects === 'object') ? stats.specialEffects : {};
      const perksList = (g && g.statManager && Array.isArray(g.statManager.perks)) ? g.statManager.perks : [];
      if (fx.glassCannon || perksList.some(p => p && p.id === 'glass_cannon')) rawKeystones.push('glass_cannon');
      if (fx.ancestralBond || perksList.some(p => p && p.id === 'ancestral_bond')) rawKeystones.push('ancestral_bond');
      if (fx.chaosInoculation || perksList.some(p => p && p.id === 'chaos_inoculation')) rawKeystones.push('chaos_inoculation');
      if (fx.avatarOfFire || perksList.some(p => p && p.id === 'avatar_of_fire')) rawKeystones.push('avatar_of_fire');
      if (fx.crimsonDance || perksList.some(p => p && p.id === 'crimson_dance')) rawKeystones.push('crimson_dance');
      const activeKeystoneIds = _orderedUnique(rawKeystones, KEYSTONE_ORDER);

      const rawHarmonicIds = [];
      const rawRelicIds = [];
      const equipped = (metaState && metaState.equippedModules && typeof metaState.equippedModules === 'object')
        ? metaState.equippedModules
        : null;
      if (equipped) {
        for (const slot of ALL_SLOT_KEYS) {
          const mod = equipped[slot];
          if (!mod || typeof mod !== 'object') continue;
          const seq = detectHarmonicSequence(mod);
          if (seq && seq.id && HARMONIC_SEQUENCE_ORDER.includes(seq.id)) {
            rawHarmonicIds.push(seq.id);
          }
          if (typeof mod.signatureId === 'string' && SIGNATURE_CATALOG[mod.signatureId]) {
            rawRelicIds.push(mod.signatureId);
          }
          if (typeof mod.relicId === 'string' && APEX_RELIC_CATALOG[mod.relicId]) {
            rawRelicIds.push(mod.relicId);
          }
        }
      }
      if (stats && Array.isArray(stats.harmonicSequences)) {
        for (const seq of stats.harmonicSequences) {
          if (seq && typeof seq.id === 'string' && HARMONIC_SEQUENCE_ORDER.includes(seq.id)) {
            rawHarmonicIds.push(seq.id);
          }
        }
      }
      if (Array.isArray(o.harmonicSequenceIds)) {
        for (const seqId of o.harmonicSequenceIds) {
          if (typeof seqId === 'string' && HARMONIC_SEQUENCE_ORDER.includes(seqId)) {
            rawHarmonicIds.push(seqId);
          }
        }
      }
      if (Array.isArray(o.relicIds)) {
        for (const relId of o.relicIds) {
          if (typeof relId === 'string' && RELIC_ORDER.includes(relId)) {
            rawRelicIds.push(relId);
          }
        }
      }

      const harmonicSequenceIds = _orderedUnique(rawHarmonicIds, HARMONIC_SEQUENCE_ORDER);
      const harmonicSequenceNames = harmonicSequenceIds.map(_getHarmonicSequenceName);
      const relicIds = _orderedUnique(rawRelicIds, RELIC_ORDER);
      const relicNames = relicIds.map(_getRelicName);

      const rawFractureKey = o.fractureKeyId ?? (g && g.activeFractureKeyId) ?? (metaState && metaState.activeFractureKey) ?? '';
      const fractureKeyId = (typeof rawFractureKey === 'string' && FRACTURE_KEY_DEFS[rawFractureKey]) ? rawFractureKey : '';
      const fractureKeyName = fractureKeyId ? FRACTURE_KEY_DEFS[fractureKeyId].name : '';

      const topPerks = _extractTopPerks(g, o);
      const arch = deriveBuildArchetype(stats, metaState, activeKeystoneIds, harmonicSequenceIds, relicIds);
      const dominantElement = ELEMENT_COLORS[arch && arch.dominantElement] ? arch.dominantElement : 'void';

      const rawHighlights = [];
      if (mode === 'descent') {
        if (fractureKeyId) rawHighlights.push('FRACTURE');
        if (descentDepth > 1) rawHighlights.push(`DEPTH D${descentDepth}`);
      } else {
        if (outcome === 'ARCHITECT CLEARED') rawHighlights.push('ARCHITECT');
        if (citadelsCleared > 0) rawHighlights.push(`${citadelsCleared}/7 CITADELS`);
        if (Boolean(o.runMythicVault ?? (g && g._runMythicVault))) rawHighlights.push('MYTHIC VAULT');
        if (Boolean(o.runWandererMet ?? (g && g._runWandererMet))) rawHighlights.push('WANDERER');
        if (Boolean(o.runNemesisOrCourier ?? (g && g._runNemesisOrCourier))) rawHighlights.push('NEMESIS');
        if (fractureKeyId) rawHighlights.push('FRACTURE');
      }
      const runHighlights = _sanitizeRunHighlights(rawHighlights, mode);

      const score = computeRunScore({
        mode,
        outcome,
        phase,
        singularityLevel,
        descentDepth,
        runTime,
        enemiesKilled,
        bossesDefeated,
        bestKillStreak,
        dps,
        ehp,
        gearPower,
        activeKeystoneIds,
        harmonicSequenceIds,
        relicIds,
        fractureKeyId
      });

      const snapshot = {
        version: 'NC2',
        outcome,
        mode,
        seed,
        phase,
        singularityLevel,
        descentDepth,
        playerLevel,
        runTime,
        enemiesKilled,
        bossesDefeated,
        bestKillStreak,
        extractionStreak,
        gearPower,
        dps,
        ehp,
        shield,
        totalDamageDealt,
        peakHit,
        citadelsCleared,
        capstoneTier,
        capstoneSeals,
        runHighlights,
        featsUnlocked,
        featsTotal,
        activeKeystoneIds,
        harmonicSequenceIds,
        harmonicSequenceNames,
        relicIds,
        relicNames,
        fractureKeyId,
        fractureKeyName,
        topPerks,
        dominantElement,
        archetypeTitle: arch.archetypeTitle,
        archetypeColor: arch.archetypeColor,
        pbDelta: null,
        dailyDelta: null,
        descentDelta: null,
        isNewBest: false,
        isNewDailyBest: false,
        isNewDescentBest: false,
        score,
        buildCode: ''
      };
      snapshot.buildCode = encodeBuildCode(snapshot);
      return snapshot;
    }

    function collectBuildPillars(snap, limit = 6) {
      const s = (snap && typeof snap === 'object') ? snap : {};
      const cap = Math.max(1, Math.floor(Number(limit) || 6));
      const pillars = [];
      const seen = new Set();
      const pushUnique = (label) => {
        if (typeof label !== 'string') return;
        const clean = label.replace(/[\r\n]+/g, ' ').trim();
        if (!clean || seen.has(clean) || pillars.length >= cap) return;
        seen.add(clean);
        pillars.push(clean);
      };
      if (Array.isArray(s.activeKeystoneIds)) {
        for (const kId of s.activeKeystoneIds) {
          if (KEYSTONE_NAMES[kId]) pushUnique(KEYSTONE_NAMES[kId]);
        }
      }
      if (Array.isArray(s.harmonicSequenceNames) && s.harmonicSequenceNames.length > 0) {
        for (const name of s.harmonicSequenceNames) {
          pushUnique(name);
        }
      } else if (Array.isArray(s.harmonicSequenceIds)) {
        for (const hId of s.harmonicSequenceIds) {
          pushUnique(_getHarmonicSequenceName(hId));
        }
      }
      if (Array.isArray(s.relicNames) && s.relicNames.length > 0) {
        for (const rName of s.relicNames) {
          pushUnique(rName);
        }
      } else if (Array.isArray(s.relicIds)) {
        for (const rId of s.relicIds) {
          pushUnique(_getRelicName(rId));
        }
      }
      if (s.fractureKeyName) {
        pushUnique(s.fractureKeyName);
      } else if (s.fractureKeyId && FRACTURE_KEY_DEFS[s.fractureKeyId]) {
        pushUnique(FRACTURE_KEY_DEFS[s.fractureKeyId].name);
      }
      if (pillars.length < cap && Array.isArray(s.topPerks)) {
        for (const rawPerk of s.topPerks) {
          const cleanPerk = _sanitizePerkEntry(rawPerk);
          if (!cleanPerk) continue;
          const label = cleanPerk.stacks > 1 ? `${cleanPerk.name} x${cleanPerk.stacks}` : cleanPerk.name;
          pushUnique(label);
          if (pillars.length >= cap) break;
        }
      }
      return pillars;
    }

    function formatRivalBadge(snap) {
      const s = (snap && typeof snap === 'object') ? snap : {};
      if (s.mode === 'daily' && s.isNewDailyBest) {
        if (typeof s.dailyDelta === 'number' && Number.isFinite(s.dailyDelta)) {
          return `[DAILY PB +${Math.max(0, Math.round(s.dailyDelta))}]`;
        }
        if (s.isNewBest && typeof s.pbDelta === 'number' && Number.isFinite(s.pbDelta)) {
          return `[NEW PB +${Math.max(0, Math.round(s.pbDelta))}]`;
        }
        return '[DAILY PB]';
      }
      if (s.mode === 'descent' && s.isNewDescentBest) {
        if (typeof s.descentDelta === 'number' && Number.isFinite(s.descentDelta)) {
          return `[CRUCIBLE PB +${Math.max(0, Math.round(s.descentDelta))}]`;
        }
        return '[CRUCIBLE PB]';
      }
      if (s.isNewBest) {
        if (typeof s.pbDelta === 'number' && Number.isFinite(s.pbDelta)) {
          return `[NEW PB +${Math.max(0, Math.round(s.pbDelta))}]`;
        }
        return '[NEW PB]';
      }
      if (s.mode === 'descent' && typeof s.descentDelta === 'number' && Number.isFinite(s.descentDelta)) {
        const cd = Math.round(s.descentDelta);
        return cd < 0 ? `[CRUCIBLE ${cd}]` : `[CRUCIBLE +${cd}]`;
      }
      if (typeof s.pbDelta === 'number' && Number.isFinite(s.pbDelta)) {
        const d = Math.round(s.pbDelta);
        return d < 0 ? `[PB ${d}]` : `[PB +${d}]`;
      }
      if (s.mode === 'daily' && typeof s.dailyDelta === 'number' && Number.isFinite(s.dailyDelta)) {
        const dd = Math.round(s.dailyDelta);
        return dd < 0 ? `[DAILY ${dd}]` : `[DAILY +${dd}]`;
      }
      return '';
    }

    function _resolveSnapshotArchetype(s) {
      if (s && typeof s.archetypeTitle === 'string' && s.archetypeTitle.trim()) {
        const dom = (typeof s.dominantElement === 'string' && ELEMENT_COLORS[s.dominantElement]) ? s.dominantElement : 'void';
        const col = (typeof s.archetypeColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(s.archetypeColor))
          ? s.archetypeColor
          : (ELEMENT_COLORS[dom] || '#00eeff');
        return {
          dominantElement: dom,
          archetypeTitle: s.archetypeTitle.replace(/[\r\n]+/g, ' ').trim().toUpperCase().slice(0, 36),
          archetypeColor: col
        };
      }
      return deriveBuildArchetype(null, null, s && s.activeKeystoneIds, s && s.harmonicSequenceIds, s && s.relicIds);
    }

    /** Formats a 4-line Discord/Reddit plain-text summary without mode-leak strings. */
    function formatShareText(snapshot) {
      const s = (snapshot && typeof snapshot === 'object') ? snapshot : captureRunSnapshot(null, null);
      const modeLabel = s.mode === 'daily' ? 'DAILY' : (s.mode === 'descent' ? 'CRUCIBLE' : 'OVERWORLD');
      const outcome = OUTCOMES.includes(s.outcome) ? s.outcome : 'SYSTEM FAILURE';
      const seed = _sanitizeSeed(s.seed);
      const phase = _clampInt(s.phase, 1, 4, 1);
      const sing = _clampInt(s.singularityLevel, 1, 5, 1);
      const depth = _clampInt(s.descentDepth, 1, 9999, 1);
      const runTime = Math.max(0, Math.floor(Number(s.runTime) || 0));
      const mm = String(Math.floor(runTime / 60)).padStart(2, '0');
      const ss = String(runTime % 60).padStart(2, '0');
      const dps = _safeFiniteNonNeg(s.dps);
      const ehp = _safeFiniteNonNeg(s.ehp);
      const score = _resolveScore(s);
      const kills = _safeFiniteNonNeg(s.enemiesKilled);
      const bosses = Math.min(999, _safeFiniteNonNeg(s.bossesDefeated));
      const streak = _safeFiniteNonNeg(s.bestKillStreak);
      const buildCode = (typeof s.buildCode === 'string' && decodeBuildCode(s.buildCode).valid)
        ? s.buildCode
        : encodeBuildCode(s);
      const arch = _resolveSnapshotArchetype(s);
      const rivalBadge = formatRivalBadge(s);
      const pillars = collectBuildPillars(s, 5);
      const buildLine = pillars.length > 0 ? pillars.join(' • ') : 'BASELINE CHASSIS';
      const totalDmg = _safeFiniteNonNeg(Math.round(Number(s.totalDamageDealt) || 0));
      const peakHit = _safeFiniteNonNeg(Math.round(Number(s.peakHit) || 0));
      const capTier = _clampInt(s.capstoneTier, 0, 4, 0);
      const capSeals = _clampInt(s.capstoneSeals, 0, 6, 0);
      const highlights = _sanitizeRunHighlights(s.runHighlights, s.mode);
      const dmgSuffix = `${totalDmg > 0 ? ` | DMG ${_formatCompactMetric(totalDmg)}` : ''}${peakHit > 0 ? ` | PEAK ${_formatCompactMetric(peakHit)}` : ''}`;
      const capSuffix = (capTier > 0 || capSeals > 0) ? ` | CAP T${capTier}·${capSeals}/6` : '';
      const hlSuffix = highlights.length > 0 ? ` | ${highlights.join(' • ')}` : '';

      const line1 = `[NEONCORE] ${outcome} // ${modeLabel} P${phase}·S${sing}${s.mode === 'descent' ? ` D${depth}` : ''} // SEED ${seed}${rivalBadge ? ` ${rivalBadge}` : ''}`;
      const line2 = `SCORE ${score} | DPS ${dps} | EHP ${ehp} | TIME ${mm}:${ss} | KILLS ${kills} (${streak}x) | BOSSES ${bosses}${dmgSuffix}`;
      const line3 = `[BUILD ${arch.archetypeTitle}] ${buildLine}${capSuffix}${hlSuffix}`;
      const line4 = `SIGNAL: ${buildCode}`;
      return `${line1}\n${line2}\n${line3}\n${line4}`;
    }

    /** Renders an 800x420 Neon-Vector Trading Card (zero shadowBlur, headless-safe). */
    function renderSummaryCardPng(snapshot, opts = {}) {
      const s = (snapshot && typeof snapshot === 'object') ? snapshot : captureRunSnapshot(null, null);
      const buildCode = (typeof s.buildCode === 'string' && decodeBuildCode(s.buildCode).valid)
        ? s.buildCode
        : encodeBuildCode(s);
      const shareText = formatShareText({ ...s, buildCode });
      const width = 800;
      const height = 420;

      let canvas = null;
      let ctx = null;
      if (opts && opts.ctx && typeof opts.ctx.fillRect === 'function' && typeof opts.ctx.fillText === 'function') {
        ctx = opts.ctx;
        canvas = opts.canvas || null;
      } else if (opts && opts.canvas && typeof opts.canvas.getContext === 'function') {
        canvas = opts.canvas;
        canvas.width = width;
        canvas.height = height;
        ctx = canvas.getContext('2d');
      } else if (typeof document !== 'undefined' && document && typeof document.createElement === 'function') {
        canvas = document.createElement('canvas');
        if (canvas) {
          canvas.width = width;
          canvas.height = height;
          ctx = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
        }
      }

      if (!ctx) {
        return { ok: false, width, height, buildCode, shareText, dataUrl: null, drawOps: 0 };
      }

      let drawOps = 0;
      const arch = _resolveSnapshotArchetype(s);
      const rivalBadge = formatRivalBadge(s);
      const accent = s.outcome === 'ARCHITECT CLEARED'
        ? '#ffd700'
        : (s.outcome === 'SAFE EXTRACTION'
            ? '#00eeff'
            : (s.mode === 'descent' ? '#ff22ee' : (s.mode === 'daily' ? '#ffaa00' : '#ff3366')));
      const elemTone = arch.archetypeColor || accent;
      const secondary = s.singularityLevel >= 3 ? '#ff88ff' : '#44aaff';

      if (typeof ctx.save === 'function') ctx.save();
      ctx.shadowBlur = 0;

      // Deep Vector Card Background & Tactical Grid
      ctx.fillStyle = '#050a18';
      ctx.fillRect(0, 0, width, height);
      drawOps++;

      ctx.strokeStyle = 'rgba(0, 238, 255, 0.08)';
      ctx.lineWidth = 1;
      for (let gx = 40; gx < width; gx += 40) {
        ctx.beginPath(); ctx.moveTo(gx, 12); ctx.lineTo(gx, height - 12); ctx.stroke();
        drawOps++;
      }
      for (let gy = 40; gy < height; gy += 40) {
        ctx.beginPath(); ctx.moveTo(12, gy); ctx.lineTo(width - 12, gy); ctx.stroke();
        drawOps++;
      }

      // Outer Frame + Dual-Tone Left Accent Stripe
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.strokeRect(10, 10, width - 20, height - 20);
      drawOps++;
      ctx.fillStyle = accent;
      ctx.fillRect(10, 10, 8, Math.floor((height - 20) * 0.5));
      ctx.fillStyle = elemTone;
      ctx.fillRect(10, 10 + Math.floor((height - 20) * 0.5), 8, Math.ceil((height - 20) * 0.5));
      drawOps += 2;

      // Dual-Tone Element Core Emblem (top-right)
      const embX = 720;
      const embY = 74;
      const sides = Math.min(10, Math.max(5, 4 + (_clampInt(s.phase, 1, 4, 1))));
      for (const rad of [38, 26, 14]) {
        ctx.strokeStyle = rad === 38 ? accent : (rad === 26 ? elemTone : secondary);
        ctx.lineWidth = rad === 38 ? 2 : 1.5;
        ctx.beginPath();
        for (let i = 0; i <= sides; i++) {
          const ang = (Math.PI * 2 * i) / sides - Math.PI * 0.5;
          const vx = embX + Math.cos(ang) * rad;
          const vy = embY + Math.sin(ang) * rad;
          if (i === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.stroke();
        drawOps++;
      }
      // Inner element core diamond
      ctx.fillStyle = elemTone;
      ctx.beginPath();
      ctx.moveTo(embX, embY - 7);
      ctx.lineTo(embX + 7, embY);
      ctx.lineTo(embX, embY + 7);
      ctx.lineTo(embX - 7, embY);
      ctx.closePath();
      ctx.fill();
      drawOps++;

      const spokeCount = Math.min(8, Math.max(3, (Array.isArray(s.harmonicSequenceIds) ? s.harmonicSequenceIds.length : 0) + 3));
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1;
      for (let i = 0; i < spokeCount; i++) {
        const ang = (Math.PI * 2 * i) / spokeCount;
        ctx.beginPath();
        ctx.moveTo(embX + Math.cos(ang) * 14, embY + Math.sin(ang) * 14);
        ctx.lineTo(embX + Math.cos(ang) * 38, embY + Math.sin(ang) * 38);
        ctx.stroke();
        drawOps++;
      }

      // Header Section
      const modeLabel = s.mode === 'daily' ? 'DAILY' : (s.mode === 'descent' ? 'CRUCIBLE' : 'OVERWORLD');
      const phase = _clampInt(s.phase, 1, 4, 1);
      const sing = _clampInt(s.singularityLevel, 1, 5, 1);
      const depth = _clampInt(s.descentDepth, 1, 9999, 1);
      const lvl = _clampInt(s.playerLevel, 1, 999, 1);
      const seed = _sanitizeSeed(s.seed);
      const bosses = Math.min(999, Math.max(0, Math.floor(Number(s.bossesDefeated) || 0)));
      const featsUnlocked = Math.max(0, Math.floor(Number(s.featsUnlocked) || 0));
      const featsTotal = Math.max(1, Math.floor(Number(s.featsTotal) || ACHIEVEMENT_CATALOG.length));
      const score = _resolveScore(s);

      ctx.textAlign = 'left';
      ctx.fillStyle = accent;
      ctx.font = 'bold 13px monospace';
      ctx.fillText(`NEONCORE SIGNAL CARD // ${modeLabel} • P${phase} • S${sing}${s.mode === 'descent' ? ` • D${depth}` : ''}`, 34, 42, rivalBadge ? 436 : 620);
      drawOps++;

      if (rivalBadge) {
        const isNewDaily = s.mode === 'daily' && Boolean(s.isNewDailyBest);
        const isNewDescent = s.mode === 'descent' && Boolean(s.isNewDescentBest);
        const isPositiveDelta = Boolean(s.isNewBest || isNewDaily || isNewDescent);
        const ribCol = isNewDaily
          ? '#ffd700'
          : (isNewDescent ? '#ff22ee' : (s.isNewBest ? '#00ffaa' : '#ff4488'));
        const ribX = 480;
        const ribY = 25;
        const ribW = 186;
        const ribH = 22;
        ctx.fillStyle = isNewDescent
          ? 'rgba(255, 34, 238, 0.16)'
          : (isPositiveDelta ? 'rgba(0, 255, 170, 0.16)' : 'rgba(255, 68, 136, 0.18)');
        ctx.fillRect(ribX, ribY, ribW, ribH);
        ctx.strokeStyle = ribCol;
        ctx.lineWidth = 1.4;
        ctx.strokeRect(ribX, ribY, ribW, ribH);
        ctx.textAlign = 'center';
        ctx.fillStyle = ribCol;
        ctx.font = 'bold 11px monospace';
        ctx.fillText(rivalBadge, ribX + ribW * 0.5, ribY + 15, ribW - 12);
        drawOps += 3;
        ctx.textAlign = 'left';
      }

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 28px monospace';
      ctx.fillText(String(s.outcome || 'SYSTEM FAILURE'), 34, 72, 626);
      drawOps++;

      ctx.fillStyle = elemTone;
      ctx.font = 'bold 13px monospace';
      ctx.fillText(`SIGNATURE BUILD // ${arch.archetypeTitle}`, 34, 96, 626);
      drawOps++;

      const capTier = _clampInt(s.capstoneTier, 0, 4, 0);
      const capSeals = _clampInt(s.capstoneSeals, 0, 6, 0);
      const capHeaderSuffix = (capTier > 0 || capSeals > 0) ? `  •  CAP T${capTier}·${capSeals}/6` : '';
      ctx.fillStyle = '#aaddff';
      ctx.font = '12px monospace';
      ctx.fillText(`SEED #${seed}  •  CORE LVL ${lvl}  •  BOSSES ${bosses}  •  FEATS ${featsUnlocked}/${featsTotal}  •  SCORE ${score}${capHeaderSuffix}`, 34, 117, 626);
      drawOps++;

      // 4 Stat Tiles (DPS / EHP / TIME / KILLS)
      const totalDmg = _safeFiniteNonNeg(Math.round(Number(s.totalDamageDealt) || 0));
      const peakHit = _safeFiniteNonNeg(Math.round(Number(s.peakHit) || 0));
      const citadelsCleared = s.mode === 'descent' ? 0 : _clampInt(s.citadelsCleared, 0, 7, 0);
      const highlights = _sanitizeRunHighlights(s.runHighlights, s.mode);
      const runTime = Math.max(0, Math.floor(Number(s.runTime) || 0));
      const mm = String(Math.floor(runTime / 60)).padStart(2, '0');
      const ss = String(runTime % 60).padStart(2, '0');
      const tiles = [
        { label: 'EST. DPS', value: String(Math.max(0, Math.round(Number(s.dps) || 0))), sub: `GEAR ${Math.max(0, Math.round(Number(s.gearPower) || 0))}${peakHit > 0 ? ` • PK ${_formatCompactMetric(peakHit)}` : ''}`, col: '#ffaa00' },
        { label: 'EFFECTIVE EHP', value: String(Math.max(0, Math.round(Number(s.ehp) || 0))), sub: `SHIELD ${Math.max(0, Math.round(Number(s.shield) || 0))}${totalDmg > 0 ? ` • DMG ${_formatCompactMetric(totalDmg)}` : ''}`, col: '#00eeff' },
        { label: 'SURVIVAL TIME', value: `${mm}:${ss}`, sub: `EXT STREAK ${Math.max(0, Math.floor(Number(s.extractionStreak) || 0))}`, col: '#00ffaa' },
        { label: 'HOSTILES PURGED', value: String(Math.max(0, Math.floor(Number(s.enemiesKilled) || 0))), sub: `STREAK ${Math.max(0, Math.floor(Number(s.bestKillStreak) || 0))}x • BOSS ${bosses}`, col: '#ff4488' }
      ];
      const tileW = 172;
      const tileH = 92;
      const tileGap = 14;
      const tileY = 134;
      for (let i = 0; i < tiles.length; i++) {
        const t = tiles[i];
        const tx = 34 + i * (tileW + tileGap);
        ctx.fillStyle = 'rgba(10, 20, 44, 0.92)';
        ctx.fillRect(tx, tileY, tileW, tileH);
        ctx.strokeStyle = t.col;
        ctx.lineWidth = 1.4;
        ctx.strokeRect(tx, tileY, tileW, tileH);
        drawOps += 2;

        ctx.textAlign = 'left';
        ctx.fillStyle = t.col;
        ctx.font = 'bold 11px monospace';
        ctx.fillText(t.label, tx + 12, tileY + 22, tileW - 24);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 26px monospace';
        ctx.fillText(t.value, tx + 12, tileY + 56, tileW - 24);
        ctx.fillStyle = '#8cb4d8';
        ctx.font = '11px monospace';
        ctx.fillText(t.sub, tx + 12, tileY + 78, tileW - 24);
        drawOps += 3;
      }

      // Compact Combat-Proof Strip between tiles (y=226) and section heading (y=252)
      const modeMilestone = s.mode === 'descent' ? `DEPTH D${depth}` : `CITADELS ${citadelsCleared}/7`;
      const proofParts = [
        `PEAK HIT ${_formatCompactMetric(peakHit)}`,
        `TOTAL DMG ${_formatCompactMetric(totalDmg)}`,
        modeMilestone,
        `CAPSTONE T${capTier} (${capSeals}/6)`
      ];
      for (const hTag of highlights) {
        if (s.mode === 'descent' && hTag === `DEPTH D${depth}`) continue;
        proofParts.push(hTag);
      }
      ctx.fillStyle = elemTone;
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(proofParts.join('  •  '), 34, 239, 730);
      drawOps++;

      // Curated Build Pillars + Top Perks Strip (6 Slots)
      ctx.fillStyle = '#9ec7eb';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'left';
      ctx.fillText('CORE BUILD PILLARS & TOP PERKS', 34, 252, 730);
      drawOps++;

      const pillars = collectBuildPillars(s, 6);
      const badges = pillars.length > 0 ? pillars : ['BASELINE CHASSIS'];
      const cols = 3;
      const badgeW = 236;
      const badgeH = 34;
      for (let i = 0; i < badges.length; i++) {
        const colIdx = i % cols;
        const rowIdx = Math.floor(i / cols);
        const bx = 34 + colIdx * (badgeW + 12);
        const by = 266 + rowIdx * (badgeH + 10);
        ctx.fillStyle = 'rgba(12, 24, 52, 0.94)';
        ctx.fillRect(bx, by, badgeW, badgeH);
        ctx.strokeStyle = i === 0 ? elemTone : 'rgba(0, 238, 255, 0.48)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(bx, by, badgeW, badgeH);
        ctx.fillStyle = '#eef8ff';
        ctx.font = 'bold 12px monospace';
        ctx.fillText(badges[i], bx + 10, by + 21, badgeW - 20);
        drawOps += 3;
      }

      // Footer NC2 Code Strip + PB / Daily / Crucible Record Stamp
      let recordStamp = null;
      if (s.mode === 'daily' && s.isNewDailyBest && s.isNewBest) {
        recordStamp = { label: 'PB + DAILY RECORD', col: '#ffd700', bg: 'rgba(255, 215, 0, 0.16)' };
      } else if (s.mode === 'daily' && s.isNewDailyBest) {
        recordStamp = { label: 'DAILY RECORD', col: '#ffd700', bg: 'rgba(255, 215, 0, 0.16)' };
      } else if (s.mode === 'descent' && s.isNewDescentBest && s.isNewBest) {
        recordStamp = { label: 'PB + CRUCIBLE RECORD', col: '#ff22ee', bg: 'rgba(255, 34, 238, 0.16)' };
      } else if (s.mode === 'descent' && s.isNewDescentBest) {
        recordStamp = { label: 'CRUCIBLE RECORD', col: '#ff22ee', bg: 'rgba(255, 34, 238, 0.16)' };
      } else if (s.isNewBest) {
        recordStamp = { label: 'PB RECORD', col: '#00ffaa', bg: 'rgba(0, 255, 170, 0.16)' };
      } else if (s.mode === 'daily' && typeof s.dailyDelta === 'number' && Number.isFinite(s.dailyDelta)) {
        const dd = Math.round(s.dailyDelta);
        recordStamp = {
          label: dd < 0 ? `DAILY ${dd}` : `DAILY +${dd}`,
          col: dd < 0 ? '#ff4488' : '#ffaa00',
          bg: dd < 0 ? 'rgba(255, 68, 136, 0.16)' : 'rgba(255, 170, 0, 0.14)'
        };
      } else if (s.mode === 'daily') {
        recordStamp = { label: 'DAILY RECORD CARD', col: '#ffaa00', bg: 'rgba(255, 170, 0, 0.14)' };
      } else if (s.mode === 'descent' && typeof s.descentDelta === 'number' && Number.isFinite(s.descentDelta)) {
        const cd = Math.round(s.descentDelta);
        recordStamp = {
          label: cd < 0 ? `CRUCIBLE ${cd}` : `CRUCIBLE +${cd}`,
          col: cd < 0 ? '#ff4488' : '#ff22ee',
          bg: cd < 0 ? 'rgba(255, 68, 136, 0.16)' : 'rgba(255, 34, 238, 0.16)'
        };
      } else if (typeof s.pbDelta === 'number' && Number.isFinite(s.pbDelta)) {
        const pd = Math.round(s.pbDelta);
        recordStamp = { label: pd < 0 ? `PB ${pd}` : `PB +${pd}`, col: '#ff4488', bg: 'rgba(255, 68, 136, 0.16)' };
      }

      const stampW = 166;
      const stampH = 24;
      const stampX = 34 + 732 - 8 - stampW;
      const stampY = 366;
      ctx.fillStyle = 'rgba(6, 14, 34, 0.96)';
      ctx.fillRect(34, 360, 732, 36);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(34, 360, 732, 36);
      ctx.textAlign = 'left';
      ctx.fillStyle = accent;
      ctx.font = 'bold 13px monospace';
      ctx.fillText(`BUILD SIGNAL: ${buildCode}`, 48, 383, recordStamp ? (704 - stampW - 16) : 704);
      drawOps += 3;

      if (recordStamp) {
        ctx.fillStyle = recordStamp.bg;
        ctx.fillRect(stampX, stampY, stampW, stampH);
        ctx.strokeStyle = recordStamp.col;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(stampX, stampY, stampW, stampH);
        ctx.textAlign = 'center';
        ctx.fillStyle = recordStamp.col;
        ctx.font = 'bold 11px monospace';
        ctx.fillText(recordStamp.label, stampX + stampW * 0.5, stampY + 16, stampW - 12);
        ctx.textAlign = 'left';
        drawOps += 3;
      }

      if (typeof ctx.restore === 'function') ctx.restore();

      let dataUrl = null;
      if (canvas && typeof canvas.toDataURL === 'function') {
        try {
          dataUrl = canvas.toDataURL('image/png');
        } catch {
          dataUrl = null;
        }
      }
      return { ok: true, width, height, buildCode, shareText, dataUrl, drawOps };
    }

    return {
      KEYSTONE_ORDER,
      HARMONIC_SEQUENCE_ORDER,
      RELIC_ORDER,
      FRACTURE_KEY_ORDER,
      OUTCOMES,
      MODES,
      ELEMENT_COLORS,
      _computeDpsAndEhp,
      _formatCompactMetric,
      deriveBuildArchetype,
      compareAgainstRecords,
      evaluateLivePace,
      evaluateModePace,
      collectBuildPillars,
      formatRivalBadge,
      captureRunSnapshot,
      computeRunScore,
      encodeBuildCode,
      decodeBuildCode,
      formatShareText,
      renderSummaryCardPng
    };
  })();

  const SignalDirectives = (() => {
    const KEYSTONE_FEAT_MAP = Object.freeze({
      build_keystone_overclocked: 'glass_cannon',
      build_keystone_architect: 'ancestral_bond',
      build_keystone_ignition: 'avatar_of_fire',
      build_keystone_singularity: 'chaos_inoculation',
      build_keystone_hemorrhage: 'crimson_dance'
    });

    function _resolveMode(context = {}) {
      if (context && context.mode === 'descent') return 'descent';
      if (context && context.isDescentMode === true) return 'descent';
      return 'overworld';
    }

    function _getLiveProgress(def, state, globalState, context = {}) {
      const ach = (state && state.achievements && typeof state.achievements === 'object') ? state.achievements : null;
      const existing = (ach && ach.progress && Number.isFinite(Number(ach.progress[def.id])))
        ? Math.max(0, Math.floor(Number(ach.progress[def.id])))
        : 0;
      const lt = (state && state.lifetimeStats && typeof state.lifetimeStats === 'object') ? state.lifetimeStats : {};
      let raw = existing;

      switch (def.id) {
        case 'combat_purge_500': {
          let codexSum = 0;
          if (state && state.codexKills && typeof state.codexKills === 'object') {
            for (const v of Object.values(state.codexKills)) {
              codexSum += Math.max(0, Math.floor(Number(v) || 0));
            }
          }
          raw = Math.max(existing, codexSum, Math.max(0, Math.floor(Number(context.enemiesKilled) || 0)));
          break;
        }
        case 'combat_streak_35':
          raw = Math.max(
            existing,
            Math.max(0, Math.floor(Number(lt.bestKillStreak) || 0)),
            Math.max(0, Math.floor(Number(context.killStreak) || 0)),
            Math.max(0, Math.floor(Number(context.bestKillStreak) || 0))
          );
          break;
        case 'biomes_sectors_all': {
          const secSet = new Set();
          if (state && Array.isArray(state.discoveredSectors)) {
            for (const s of state.discoveredSectors) {
              const norm = _normalizeSectorElement(s);
              if (norm) secSet.add(norm);
            }
          }
          raw = Math.max(existing, secSet.size);
          break;
        }
        case 'biomes_citadel_triad':
        case 'biomes_citadel_all': {
          const conqSet = new Set();
          if (state && Array.isArray(state.conqueredSectors)) {
            for (const s of state.conqueredSectors) {
              const norm = _normalizeSectorElement(s);
              if (norm) conqSet.add(norm);
            }
          }
          raw = Math.max(existing, conqSet.size);
          break;
        }
        case 'descent_depth_5':
        case 'descent_depth_10': {
          const bestD = state ? Math.max(0, Math.floor(Number(state.bestDescentDepth) || 0)) : 0;
          const ctxD = _resolveMode(context) === 'descent' ? Math.max(0, Math.floor(Number(context.descentDepth) || 0)) : 0;
          raw = Math.max(existing, bestD, ctxD);
          break;
        }
        case 'descent_warden_1':
        case 'descent_warden_3':
          raw = Math.max(existing, Math.max(0, Math.floor(Number(lt.crucibleWardensSlain) || 0)));
          break;
        case 'challenge_daily_60': {
          const bestDaily = globalState ? Math.max(0, Math.floor(Number(globalState.bestDailySurvivalSec) || 0)) : 0;
          const curDaily = context.isDailyRun ? Math.max(0, Math.floor(Number(context.runTime) || 0)) : 0;
          raw = Math.max(existing, bestDaily, curDaily);
          break;
        }
        case 'secrets_triple_threat': {
          const combo = (context.runWandererMet ? 1 : 0) + (context.runMythicVault ? 1 : 0) + (context.runNemesisOrCourier ? 1 : 0);
          raw = Math.max(existing, combo);
          break;
        }
        case 'secrets_lore_decoder': {
          const loreSet = new Set();
          if (state && Array.isArray(state.unlockedTransmissions)) {
            for (const tid of state.unlockedTransmissions) {
              if (typeof tid === 'string' && getLoreTransmission(tid.trim())) {
                loreSet.add(tid.trim());
              }
            }
          }
          raw = Math.max(existing, loreSet.size);
          break;
        }
        default:
          break;
      }

      const target = Math.max(1, Math.floor(Number(def.target) || 1));
      return Math.min(target, Math.max(0, raw));
    }

    function _isBuildMatch(def, context = {}) {
      if (!def || typeof def.id !== 'string') return false;
      const ks = Array.isArray(context.activeKeystoneIds) ? context.activeKeystoneIds : [];
      const mappedKeystone = KEYSTONE_FEAT_MAP[def.id];
      if (mappedKeystone && ks.includes(mappedKeystone)) return true;
      if (def.id === 'build_harmonic_boss' && Boolean(context.hasHarmonicSequence)) return true;
      if (def.id === 'challenge_fracture_boss' && Boolean(context.hasFractureKey)) return true;
      return false;
    }

    function formatFeatStatusTag(def, unlocked, context = {}) {
      if (unlocked) return 'UNLOCKED';
      if (!def || typeof def !== 'object') return 'LOCKED';
      const mode = _resolveMode(context);
      const scope = def.modeScope || 'any';
      if (scope === 'descent' && mode !== 'descent') return 'DESCENT ONLY';
      if (scope === 'overworld' && mode === 'descent') return 'OVERWORLD';
      if (_isBuildMatch(def, context)) return 'BUILD MATCH';
      const target = Math.max(1, Math.floor(Number(def.target) || 1));
      const prog = Math.max(0, Math.floor(Number(context.progress) || 0));
      if (target > 1 && prog > 0 && (prog / target) >= 0.5) return 'NEAR CLEAR';
      return 'LOCKED';
    }

    function getSectorDirectiveSummary(meta, element) {
      const el = _normalizeSectorElement(element);
      if (!el) {
        return {
          element: null,
          openContracts: [],
          readyContracts: [],
          mastery: null,
          citadelConquered: false,
          hasDirective: false,
          shortTag: '',
          summaryLine: ''
        };
      }
      const state = (meta && meta.data && typeof meta.data === 'object') ? meta.data : (meta && typeof meta === 'object' ? meta : null);
      const contracts = (state && Array.isArray(state.activeContracts)) ? state.activeContracts : [];
      const openContracts = contracts.filter(c => c && !c.completed && c.targetElement === el);
      const readyContracts = contracts.filter(c => c && c.completed && c.targetElement === el);

      const rawBM = (state && state.biomeMastery && state.biomeMastery[el] && typeof state.biomeMastery[el] === 'object')
        ? state.biomeMastery[el]
        : {};
      const kills = Math.max(0, Math.floor(Number(rawBM.kills) || 0));
      const m1 = kills >= 150;
      const m2 = Boolean(rawBM.outpostCleared);
      const m3 = Boolean(rawBM.bossDefeated);
      const completed = (m1 ? 1 : 0) + (m2 ? 1 : 0) + (m3 ? 1 : 0);
      const missingKills = Math.max(0, 150 - kills);
      const mastery = { kills, killTarget: 150, m1, m2, m3, completed, missingKills, needsMastery: completed < 3 };

      const citadelConquered = Boolean(
        state && Array.isArray(state.conqueredSectors) && state.conqueredSectors.some(s => _normalizeSectorElement(s) === el)
      );

      const parts = [];
      let shortTag = '';
      if (readyContracts.length > 0) {
        shortTag = 'CLAIM';
        parts.push('CONTRACT READY');
      } else if (openContracts.length > 0) {
        const c = openContracts[0];
        const prog = Math.max(0, Math.floor(Number(c.progress) || 0));
        const tgt = Math.max(1, Math.floor(Number(c.target) || 1));
        shortTag = 'CONTRACT';
        parts.push(tgt > 1 ? `CONTRACT ${prog}/${tgt}` : 'CONTRACT OPEN');
      }
      if (completed < 3) {
        if (!shortTag) shortTag = `MASTERY ${completed}/3`;
        if (!m1 && missingKills > 0) {
          parts.push(`MASTERY ${completed}/3 (${missingKills} KILLS)`);
        } else if (!m2) {
          parts.push(`MASTERY ${completed}/3 (OUTPOST)`);
        } else {
          parts.push(`MASTERY ${completed}/3 (CITADEL)`);
        }
      } else if (!shortTag) {
        shortTag = 'MASTERED';
      }

      return {
        element: el,
        openContracts,
        readyContracts,
        mastery,
        citadelConquered,
        hasDirective: Boolean(openContracts.length > 0 || readyContracts.length > 0 || completed < 3),
        shortTag,
        summaryLine: parts.join(' • ')
      };
    }

    function selectRunDirectives(meta, context = {}) {
      const ctx = (context && typeof context === 'object') ? context : {};
      const modeScope = _resolveMode(ctx);
      const state = (meta && meta.data && typeof meta.data === 'object') ? meta.data : (meta && typeof meta === 'object' ? meta : null);
      const globalState = (meta && meta.globalData && typeof meta.globalData === 'object') ? meta.globalData : null;
      const unlockedMap = (state && state.achievements && state.achievements.unlocked && typeof state.achievements.unlocked === 'object')
        ? state.achievements.unlocked
        : {};

      const allContracts = (state && Array.isArray(state.activeContracts)) ? state.activeContracts : [];
      const completedContractsReady = allContracts.filter(c => c && c.completed);
      const openContracts = allContracts.filter(c => {
        if (!c || c.completed) return false;
        if (modeScope === 'descent') return c.type === 'reach_depth';
        return c.type !== 'reach_depth';
      });
      const openContractTypes = new Set(openContracts.map(c => c.type));

      const masteryGaps = [];
      if (modeScope === 'overworld' && state && state.biomeMastery && typeof state.biomeMastery === 'object') {
        for (const el of SHARD_ELEMENTS) {
          const sum = getSectorDirectiveSummary(meta, el);
          if (sum.mastery && sum.mastery.needsMastery) {
            masteryGaps.push({
              element: el,
              completed: sum.mastery.completed,
              missingKills: sum.mastery.missingKills,
              m1: sum.mastery.m1,
              m2: sum.mastery.m2,
              m3: sum.mastery.m3
            });
          }
        }
      }

      const catRemaining = Object.create(null);
      for (let i = 0; i < ACHIEVEMENT_CATALOG.length; i++) {
        const def = ACHIEVEMENT_CATALOG[i];
        if (!unlockedMap[def.id]) {
          catRemaining[def.category] = (catRemaining[def.category] || 0) + 1;
        }
      }

      const rankedFeats = [];
      for (let i = 0; i < ACHIEVEMENT_CATALOG.length; i++) {
        const def = ACHIEVEMENT_CATALOG[i];
        if (unlockedMap[def.id]) continue;

        const target = Math.max(1, Math.floor(Number(def.target) || 1));
        const progress = _getLiveProgress(def, state, globalState, ctx);
        const pct = Math.min(1, progress / target);
        const scope = def.modeScope || 'any';
        const modeEligible = scope === 'any' || scope === modeScope;
        const buildMatch = modeEligible && _isBuildMatch(def, ctx);
        const nearClear = modeEligible && target > 1 && progress > 0 && pct >= 0.5;
        const sealProximity = Boolean(modeEligible && catRemaining[def.category] === 1);

        let score = modeEligible ? 20 : -100;
        if (scope === modeScope) score += 8;

        if (buildMatch) {
          if (KEYSTONE_FEAT_MAP[def.id]) score += 80;
          else if (def.id === 'build_harmonic_boss') score += 65;
          else if (def.id === 'challenge_fracture_boss') score += 60;
        }

        if (modeScope === 'overworld' && ctx.isDailyRun && def.id === 'challenge_daily_60') {
          score += 70;
        }

        if (modeScope === 'overworld' && def.id === 'secrets_triple_threat') {
          const runCombo = (ctx.runWandererMet ? 1 : 0) + (ctx.runMythicVault ? 1 : 0) + (ctx.runNemesisOrCourier ? 1 : 0);
          if (runCombo > 0) score += 55 + runCombo * 20;
        }

        if (target > 1) {
          score += Math.round(pct * 45);
          if (nearClear) score += 15;
        }

        if (modeEligible) {
          if (modeScope === 'descent' && openContractTypes.has('reach_depth') && (def.id === 'descent_depth_5' || def.id === 'descent_depth_10')) {
            score += 18;
          }
          if (modeScope === 'overworld' && openContractTypes.has('defeat_boss') && (def.id === 'biomes_citadel_triad' || def.id === 'biomes_citadel_all' || def.id === 'biomes_architect')) {
            score += 14;
          }
          if (modeScope === 'overworld' && openContractTypes.has('collect_vault') && def.id === 'secrets_mythic_vault') {
            score += 12;
          }
          if (modeScope === 'overworld' && masteryGaps.length > 0 && (def.id === 'biomes_citadel_triad' || def.id === 'biomes_citadel_all')) {
            score += 6;
          }
          if (sealProximity) {
            score += 14;
          }
        }

        const tag = formatFeatStatusTag(def, false, { ...ctx, mode: modeScope, progress });
        rankedFeats.push({
          index: i,
          id: def.id,
          def,
          score,
          progress,
          target,
          pct,
          tag,
          buildMatch,
          nearClear,
          sealProximity,
          modeEligible
        });
      }

      rankedFeats.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (b.pct !== a.pct) return b.pct - a.pct;
        return a.index - b.index;
      });

      const recommended = rankedFeats.length > 0 ? rankedFeats[0] : null;
      const curSector = _normalizeSectorElement(ctx.sectorId);
      let directiveSummary = '';
      if (modeScope === 'descent') {
        const readyDepth = completedContractsReady.filter(c => c.type === 'reach_depth');
        if (readyDepth.length > 0) {
          directiveSummary = `CONTRACT READY: ${readyDepth.length} CRUCIBLE`;
        } else {
          const depthC = openContracts[0];
          if (depthC) {
            const tgt = Math.max(1, Math.floor(Number(depthC.target) || 1));
            const prog = Math.max(0, Math.floor(Number(depthC.progress) || 0));
            directiveSummary = `CONTRACT: ${depthC.title || 'DESCENT'} (${prog}/${tgt})`;
          }
        }
      } else if (completedContractsReady.length > 0) {
        directiveSummary = `CONTRACT READY: ${completedContractsReady.length} AT ARCHIVIST`;
      } else {
        const sectorContract = curSector ? openContracts.find(c => c.targetElement === curSector) : null;
        const primaryContract = sectorContract || openContracts[0] || null;
        if (primaryContract) {
          const tgt = Math.max(1, Math.floor(Number(primaryContract.target) || 1));
          const prog = Math.max(0, Math.floor(Number(primaryContract.progress) || 0));
          directiveSummary = `CONTRACT: ${primaryContract.title || primaryContract.type} (${prog}/${tgt})`;
        } else if (curSector) {
          const sSum = getSectorDirectiveSummary(meta, curSector);
          if (sSum.mastery && sSum.mastery.needsMastery) {
            directiveSummary = `${curSector.toUpperCase()} ${sSum.summaryLine}`;
          }
        } else if (masteryGaps.length > 0) {
          const bestGap = masteryGaps.slice().sort((a, b) => a.missingKills - b.missingKills || b.completed - a.completed)[0];
          directiveSummary = bestGap.m1
            ? `${bestGap.element.toUpperCase()} MASTERY ${bestGap.completed}/3`
            : `${bestGap.element.toUpperCase()} MASTERY ${bestGap.completed}/3 (${bestGap.missingKills} KILLS)`;
        }
      }

      return {
        modeScope,
        recommendedFeatIndex: recommended ? recommended.index : 0,
        recommendedFeat: recommended,
        rankedFeats,
        openContracts,
        completedContractsReady,
        masteryGaps,
        directiveSummary
      };
    }

    function getRecommendedFeatIndex(meta, context = {}) {
      return selectRunDirectives(meta, context).recommendedFeatIndex;
    }

    return {
      selectRunDirectives,
      getRecommendedFeatIndex,
      getSectorDirectiveSummary,
      formatFeatStatusTag
    };
  })();

  return {
    MAX_MODULE_INVENTORY,
    ATTRIBUTE_DEFS,
    ATTRIBUTE_KEYS,
    ATTRIBUTE_MILESTONES,
    MODULE_SLOTS,
    ALL_EQUIPMENT_SLOTS,
    SLOT_IMPLICITS,
    SYNERGY_AFFIX_DEFS,
    MODULE_QUALITIES,
    MODULE_PROPERTIES,
    SIGNATURE_CATALOG,
    APEX_RELIC_CATALOG,
    SHARD_ELEMENTS,
    HARMONIC_SEQUENCES,
    WORLD_PHASES,
    ELITE_MODIFIER_DEFS,
    FRACTURE_KEY_DEFS,
    CONTRACT_TYPES,
    _hyp,
    hyp: _hyp,
    getPhaseConfig,
    getOverclockSyncCost,
    getEffectiveAttributes,
    detectHarmonicSequence,
    formatModuleProperty,
    generateModule,
    generateApexRelic,
    addModuleToInventory,
    equipModule,
    unequipModule,
    salvageModule,
    socketShard,
    unsocketShard,
    synthesizeShards,
    autoSynthesizeAllShards,
    addFrequencyShard,
    getAutoResonanceBonuses,
    getModuleUpgradeCost,
    upgradeModuleLevel,
    autoEquipBestModules,
    salvageWorseModules,
    saveLoadoutPreset,
    applyLoadoutPreset,
    recalibrateModule,
    amplifyModule,
    overdriveModule,
    getBrokerCapsuleCost,
    buyBrokerCapsule,
    SIGNAL_MATRIX_STAKE_CRYSTALS,
    createSignalMatrixBoard,
    createEmptySignalMatrixPot,
    applySignalMatrixTileToPot,
    formatSignalMatrixPot,
    claimSignalMatrixPot,
    ensureContracts,
    recordContractEvent,
    claimContract,
    claimAllCompletedContracts,
    getModulePowerScore,
    getEquippedGearPower,
    applyAttributesAndModules,
    LORE_TRANSMISSIONS,
    getLoreTransmission,
    getLoreTransmissionsByCategory,
    getTransmissionProgress,
    ACHIEVEMENT_CATEGORIES,
    ACHIEVEMENT_CATALOG,
    FEAT_CAPSTONES,
    getAchievementDef,
    getCapstoneDef,
    getAchievementProgressSnapshot,
    evaluateAchievements,
    evaluateCapstones,
    formatAchievementReward,
    compactInPlace,
    createCombatBatchRenderer,
    createXpOrbClusterer,
    createCombatBroadphase,
    createSignalTelemetry,
    SignalEchoes,
    BOSS_INTERCEPTS,
    getBossIntercept,
    RunSummary,
    SignalDirectives
  };
})();

if (typeof globalThis !== 'undefined') globalThis.NeonSystems = NeonSystems;
if (typeof window !== 'undefined') window.NeonSystems = NeonSystems;
if (typeof Meta !== 'undefined' && Meta && Meta.data && typeof Meta.sanitizeSlotData === 'function') {
  Meta.sanitizeSlotData();
}
if (typeof module !== 'undefined' && module.exports) module.exports = NeonSystems;
