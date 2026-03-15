export type AttackType = "single" | "pierce" | "explosive";
export type CardCategory = "support_skill" | "attack_skill" | "permanent_ability";
export type CardTargetType = "self" | "enemy" | "lane" | "none";
export type CardRarity = "common" | "rare" | "epic";
export type StackRule = "stack_layers" | "refresh" | "unique";
export type EffectKind =
  | "stat_modifier"
  | "heal"
  | "shield"
  | "extend_buffs"
  | "extra_attack_window"
  | "damage"
  | "lane_damage"
  | "slow"
  | "stun"
  | "chain_damage"
  | "dot"
  | "armor_break"
  | "grant_extra_target"
  | "crit_echo"
  | "execute_bonus";
export type DamageKind = "direct" | "physical" | "magical";
export type ChestRarity = "wood" | "silver" | "gold";
export type BattleStatus = "idle" | "running" | "awaiting_wave_finish" | "awaiting_ability_choice" | "victory" | "defeat";

export interface ProjectileBehavior {
  pierceCount?: number;
  splashRadius?: number;
  splashDamageRatio?: number;
  projectileSpeed?: number;
}

export interface CharacterDefinition {
  id: string;
  name: string;
  baseHp: number;
  baseDefense: number;
  attackPower: number;
  attackType: AttackType;
  attackInterval: number;
  attackRange: number;
  projectileBehavior: ProjectileBehavior;
  baseCritChance: number;
  baseCritMultiplier: number;
}

export interface MonsterDefinition {
  id: string;
  name: string;
  baseHp: number;
  baseDefense: number;
  attackPower: number;
  attackInterval: number;
  attackRange: number;
  moveSpeed: number;
  rewardGold: number;
  lootTableId: string;
  tags: string[];
}

export interface WaveSpawnDefinition {
  monsterId: string;
  lane: 0 | 1 | 2;
  count: number;
  startTime: number;
  interval: number;
}

export interface WaveDefinition {
  index: number;
  kind: "normal" | "elite" | "boss";
  spawns: WaveSpawnDefinition[];
}

export interface CardEffectDefinition {
  kind: EffectKind;
  stat?:
    | "attackPower"
    | "defense"
    | "attackIntervalMultiplier"
    | "critChance"
    | "range"
    | "maxHp";
  mode?: "add" | "multiply";
  value?: number;
  duration?: number;
  interval?: number;
  chains?: number;
  threshold?: number;
  maxTargets?: number;
  stackLimit?: number;
}

export interface CardDefinition {
  id: string;
  name: string;
  category: CardCategory;
  targetType: CardTargetType;
  rarity: CardRarity;
  stackRule: StackRule;
  description: string;
  effects: CardEffectDefinition[];
}

export interface LootTableDefinition {
  id: string;
  cardDropChance: number;
  supportWeight: number;
  attackWeight: number;
  chestDropChance: number;
  chestWeights: Record<ChestRarity, number>;
}

export interface GameDatabase {
  characters: CharacterDefinition[];
  monsters: MonsterDefinition[];
  waves: WaveDefinition[];
  supportCards: CardDefinition[];
  attackCards: CardDefinition[];
  abilityCards: CardDefinition[];
  lootTables: LootTableDefinition[];
}

export interface MetaRewardDelta {
  gold: number;
  chests: ChestDrop[];
  fragments: FragmentDrop[];
}

export interface ChestDrop {
  rarity: ChestRarity;
  count: number;
}

export interface FragmentDrop {
  category: "character" | "weapon" | "skin" | "ticket";
  id: string;
  count: number;
}

export interface LootDropResult {
  gold: number;
  droppedCards: CardDefinition[];
  chests: ChestDrop[];
  fragments: FragmentDrop[];
}

export interface CardInstance {
  instanceId: string;
  definitionId: string;
  category: CardCategory;
}

export interface ActiveBuff {
  id: string;
  sourceCardId: string;
  label: string;
  expiresAt: number | null;
  effects: CardEffectDefinition[];
  modifiers: Partial<CharacterModifiers>;
  extraAttackPerShot?: number;
  shieldAmount?: number;
  nextAttackAmplify?: number;
  nonRecursive?: boolean;
  dotDamagePerTick?: number;
  dotInterval?: number;
  dotNextTickAt?: number;
  moveSpeedMultiplier?: number;
  stunned?: boolean;
}

export interface CharacterModifiers {
  maxHp: number;
  attackPower: number;
  defense: number;
  attackIntervalMultiplier: number;
  critChance: number;
  range: number;
  extraTargets: number;
  critEchoRatio: number;
  executeBonus: number;
  executeThreshold: number;
}

export interface CharacterRuntime {
  definition: CharacterDefinition;
  hp: number;
  maxHp: number;
  defense: number;
  critChance: number;
  critMultiplier: number;
  attackCooldownRemaining: number;
  buffs: ActiveBuff[];
}

export interface EnemyRuntime {
  runtimeId: string;
  definition: MonsterDefinition;
  lane: 0 | 1 | 2;
  y: number;
  hp: number;
  defense: number;
  attackCooldownRemaining: number;
  buffs: ActiveBuff[];
  isDead: boolean;
}

export interface AbilityChoiceSet {
  waveIndex: number;
  choices: CardDefinition[];
}

export interface RunState {
  status: BattleStatus;
  currentWaveIndex: number;
  elapsedInWave: number;
  characterId: string;
  hand: CardInstance[];
  pendingQueue: CardInstance[];
  activeAbilityIds: string[];
  pendingAbilityChoice?: AbilityChoiceSet;
  rewards: MetaRewardDelta;
  timeScale: number;
}

export interface BattleSnapshot {
  status: BattleStatus;
  runState: RunState;
  character: CharacterRuntime;
  enemies: EnemyRuntime[];
}

export interface PlayerProfile {
  openid: string;
  version: number;
  gold: number;
  ownedCharacters: string[];
  ownedFragments: Record<string, number>;
  ownedChests: Record<ChestRarity, number>;
  inventoryCapacity: number;
  handCapacityBonus: number;
  settings: {
    hasSeenTutorial: boolean;
  };
}

export interface CloudSavePayload {
  openid: string;
  delta: MetaRewardDelta;
  handCapacityBonus?: number;
  inventoryCapacity?: number;
}

export interface CardPlayTarget {
  enemyId?: string;
  lane?: 0 | 1 | 2;
}
