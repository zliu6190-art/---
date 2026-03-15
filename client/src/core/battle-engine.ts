import { createRuntimeId } from "../lib/id.js";
import { cloneValue } from "../lib/clone.js";
import { SeededRandom, type RandomSource } from "../lib/random.js";
import { cloneRewardDelta, createEmptyRewardDelta, mergeRewardDelta } from "../lib/rewards.js";
import type {
  AbilityChoiceSet,
  ActiveBuff,
  BattleSnapshot,
  CardDefinition,
  CardEffectDefinition,
  CardInstance,
  CardPlayTarget,
  CharacterDefinition,
  CharacterRuntime,
  ChestDrop,
  EnemyRuntime,
  GameDatabase,
  LootDropResult,
  LootTableDefinition,
  MetaRewardDelta,
  MonsterDefinition,
  RunState,
  WaveDefinition,
  WaveSpawnDefinition
} from "./types.js";

const HERO_X = 0;
const HERO_Y = 0;
const LANE_X: Record<0 | 1 | 2, number> = {
  0: -2.8,
  1: 0,
  2: 2.8
};
const ENEMY_SPAWN_Y = 11;
const BASE_HAND_CAPACITY = 8;

interface WaveSpawnTracker {
  definition: WaveSpawnDefinition;
  spawned: number;
}

interface CharacterStats {
  maxHp: number;
  attackPower: number;
  defense: number;
  attackInterval: number;
  critChance: number;
  range: number;
  extraTargets: number;
  critEchoRatio: number;
  executeBonus: number;
  executeThreshold: number;
}

export class BattleEngine {
  private readonly database: GameDatabase;
  private readonly random: RandomSource;
  private readonly characterById: Map<string, CharacterDefinition>;
  private readonly monsterById: Map<string, MonsterDefinition>;
  private readonly lootTableById: Map<string, LootTableDefinition>;
  private readonly cardById: Map<string, CardDefinition>;
  private readonly supportCards: CardDefinition[];
  private readonly attackCards: CardDefinition[];
  private readonly abilityCards: CardDefinition[];

  private readonly character: CharacterRuntime;
  private readonly runState: RunState;
  private readonly handCapacityBonus: number;

  private currentWave?: WaveDefinition;
  private spawnTrackers: WaveSpawnTracker[] = [];
  private enemies: EnemyRuntime[] = [];
  private pendingWaveReward: MetaRewardDelta = createEmptyRewardDelta();
  private goldMultiplier = 1;
  private buffDurationMultiplier = 1;

  constructor(
    database: GameDatabase,
    characterId: string,
    options?: {
      random?: RandomSource;
      handCapacityBonus?: number;
    }
  ) {
    this.database = database;
    this.random = options?.random ?? new SeededRandom();
    this.handCapacityBonus = options?.handCapacityBonus ?? 0;

    this.characterById = new Map(database.characters.map((entry) => [entry.id, entry]));
    this.monsterById = new Map(database.monsters.map((entry) => [entry.id, entry]));
    this.lootTableById = new Map(database.lootTables.map((entry) => [entry.id, entry]));
    this.supportCards = database.supportCards;
    this.attackCards = database.attackCards;
    this.abilityCards = database.abilityCards;
    this.cardById = new Map(
      [...database.supportCards, ...database.attackCards, ...database.abilityCards].map((entry) => [
        entry.id,
        entry
      ])
    );

    const definition = this.requireCharacter(characterId);
    this.character = {
      definition,
      hp: definition.baseHp,
      maxHp: definition.baseHp,
      defense: definition.baseDefense,
      critChance: definition.baseCritChance,
      critMultiplier: definition.baseCritMultiplier,
      attackCooldownRemaining: 0,
      buffs: []
    };

    this.runState = {
      status: "running",
      currentWaveIndex: 1,
      elapsedInWave: 0,
      characterId,
      hand: [],
      pendingQueue: [],
      activeAbilityIds: [],
      rewards: createEmptyRewardDelta(),
      timeScale: 1
    };

    this.prepareWave(1);
  }

  getSnapshot(): BattleSnapshot {
    this.syncCharacterDerivedStats();
    return {
      status: this.runState.status,
      runState: cloneValue(this.runState),
      character: cloneValue(this.character),
      enemies: cloneValue(this.enemies)
    };
  }

  getHandCapacity(): number {
    return BASE_HAND_CAPACITY + this.handCapacityBonus;
  }

  setTimeScale(timeScale: number): void {
    this.runState.timeScale = Math.max(0.1, Math.min(1, timeScale));
  }

  enqueueCard(definitionId: string): CardInstance {
    const definition = this.requireCard(definitionId);
    const instance: CardInstance = {
      instanceId: createRuntimeId("card"),
      definitionId,
      category: definition.category
    };

    if (this.runState.hand.length < this.getHandCapacity()) {
      this.runState.hand.push(instance);
    } else {
      this.runState.pendingQueue.push(instance);
    }

    return instance;
  }

  spawnEnemyForTest(monsterId: string, lane: 0 | 1 | 2, y = 6): EnemyRuntime {
    const enemy = this.instantiateEnemy(this.requireMonster(monsterId), lane, y);
    this.enemies.push(enemy);
    return enemy;
  }

  advance(deltaSeconds: number): BattleSnapshot {
    if (this.runState.status !== "running") {
      return this.getSnapshot();
    }

    const scaledDelta = deltaSeconds * this.runState.timeScale;
    this.runState.elapsedInWave += scaledDelta;

    this.spawnWaveEnemies();
    this.tickCharacterBuffs();
    this.syncCharacterDerivedStats();
    this.tickEnemyBuffs(scaledDelta);
    this.tickEnemies(scaledDelta);
    this.tickCharacterCombat(scaledDelta);
    this.cleanupDeadEnemies();

    if (this.character.hp <= 0) {
      this.runState.status = "defeat";
    }

    if (this.runState.status === "running" && this.isWaveClear()) {
      this.runState.status = "awaiting_wave_finish";
    }

    return this.getSnapshot();
  }

  playCard(cardInstanceId: string, target: CardPlayTarget = {}): BattleSnapshot {
    if (this.runState.status !== "running") {
      return this.getSnapshot();
    }

    const handIndex = this.runState.hand.findIndex((entry) => entry.instanceId === cardInstanceId);
    if (handIndex === -1) {
      return this.getSnapshot();
    }

    const [instance] = this.runState.hand.splice(handIndex, 1);
    const card = this.requireCard(instance.definitionId);

    if (card.category === "support_skill") {
      this.applySupportCard(card);
    } else if (card.category === "attack_skill") {
      this.applyAttackCard(card, target);
    }

    this.promotePendingCards();
    return this.getSnapshot();
  }

  finishWave(): BattleSnapshot {
    if (this.runState.status !== "awaiting_wave_finish") {
      return this.getSnapshot();
    }

    if (this.runState.currentWaveIndex === 8) {
      this.runState.pendingAbilityChoice = this.generateAbilityChoices();
      this.runState.status = "awaiting_ability_choice";
      return this.getSnapshot();
    }

    if (this.runState.currentWaveIndex === this.database.waves.length) {
      this.runState.status = "victory";
      return this.getSnapshot();
    }

    this.prepareWave(this.runState.currentWaveIndex + 1);
    return this.getSnapshot();
  }

  chooseAbility(cardId: string): BattleSnapshot {
    if (this.runState.status !== "awaiting_ability_choice" || !this.runState.pendingAbilityChoice) {
      return this.getSnapshot();
    }

    const ability = this.runState.pendingAbilityChoice.choices.find((entry) => entry.id === cardId);
    if (!ability) {
      return this.getSnapshot();
    }

    this.applyPermanentAbility(ability);
    this.runState.activeAbilityIds.push(ability.id);
    this.runState.pendingAbilityChoice = undefined;
    this.prepareWave(this.runState.currentWaveIndex + 1);
    return this.getSnapshot();
  }

  finishRun(): BattleSnapshot {
    if (this.runState.status === "running") {
      this.runState.status = "defeat";
    }
    return this.getSnapshot();
  }

  drainPendingWaveReward(): MetaRewardDelta {
    const drained = cloneRewardDelta(this.pendingWaveReward);
    this.pendingWaveReward = createEmptyRewardDelta();
    return drained;
  }

  private prepareWave(waveIndex: number): void {
    const wave = this.database.waves.find((entry) => entry.index === waveIndex);
    if (!wave) {
      throw new Error(`Wave not found: ${waveIndex}`);
    }

    this.currentWave = wave;
    this.spawnTrackers = wave.spawns.map((definition) => ({
      definition,
      spawned: 0
    }));
    this.enemies = [];
    this.runState.currentWaveIndex = waveIndex;
    this.runState.elapsedInWave = 0;
    this.runState.status = "running";
  }

  private spawnWaveEnemies(): void {
    if (!this.currentWave) {
      return;
    }

    for (const tracker of this.spawnTrackers) {
      while (tracker.spawned < tracker.definition.count) {
        const spawnAt = tracker.definition.startTime + tracker.spawned * tracker.definition.interval;
        if (spawnAt > this.runState.elapsedInWave) {
          break;
        }

        const definition = this.requireMonster(tracker.definition.monsterId);
        this.enemies.push(this.instantiateEnemy(definition, tracker.definition.lane, ENEMY_SPAWN_Y));
        tracker.spawned += 1;
      }
    }
  }

  private instantiateEnemy(
    definition: MonsterDefinition,
    lane: 0 | 1 | 2,
    y: number
  ): EnemyRuntime {
    return {
      runtimeId: createRuntimeId(definition.id),
      definition,
      lane,
      y,
      hp: definition.baseHp,
      defense: definition.baseDefense,
      attackCooldownRemaining: 0,
      buffs: [],
      isDead: false
    };
  }

  private tickCharacterBuffs(): void {
    const now = this.runState.elapsedInWave;
    this.character.buffs = this.character.buffs.filter((buff) => buff.expiresAt === null || buff.expiresAt > now);
  }

  private tickEnemyBuffs(deltaSeconds: number): void {
    const now = this.runState.elapsedInWave;
    for (const enemy of this.enemies) {
      if (enemy.isDead) {
        continue;
      }

      for (const buff of enemy.buffs) {
        if (buff.dotDamagePerTick && buff.dotInterval) {
          buff.dotNextTickAt ??= now + buff.dotInterval;
          while (buff.dotNextTickAt <= now) {
            this.applyDamageToEnemy(enemy, buff.dotDamagePerTick, {
              canCrit: false,
              ignoreDefense: false
            });
            buff.dotNextTickAt += buff.dotInterval;
          }
        }
      }

      enemy.buffs = enemy.buffs.filter((buff) => buff.expiresAt === null || buff.expiresAt > now);
      enemy.attackCooldownRemaining = Math.max(0, enemy.attackCooldownRemaining - deltaSeconds);
    }
  }

  private tickEnemies(deltaSeconds: number): void {
    for (const enemy of this.enemies) {
      if (enemy.isDead) {
        continue;
      }

      const distanceToHero = this.measureDistanceToHero(enemy);
      if (distanceToHero <= this.getEnemyAttackRange(enemy)) {
        if (enemy.attackCooldownRemaining <= 0) {
          const damage = Math.max(1, Math.round(enemy.definition.attackPower - this.getCharacterStats().defense));
          this.applyDamageToCharacter(damage);
          enemy.attackCooldownRemaining = this.getEnemyAttackInterval(enemy);
        }
        continue;
      }

      if (this.isEnemyStunned(enemy)) {
        continue;
      }

      const moveSpeed = this.getEnemyMoveSpeed(enemy);
      enemy.y = Math.max(0, enemy.y - moveSpeed * deltaSeconds);
    }
  }

  private tickCharacterCombat(deltaSeconds: number): void {
    this.character.attackCooldownRemaining = Math.max(0, this.character.attackCooldownRemaining - deltaSeconds);
    const target = this.selectPrimaryTarget();
    if (!target || this.character.attackCooldownRemaining > 0) {
      return;
    }

    this.performCharacterAttack(target, true);
    this.character.attackCooldownRemaining = this.getCharacterStats().attackInterval;
  }

  private performCharacterAttack(target: EnemyRuntime, allowExtraAttack: boolean): void {
    const attackBuff = this.consumeNextAttackAmplify();
    const stats = this.getCharacterStats();
    const baseDamage = stats.attackPower * attackBuff;
    const targets = this.resolveAttackTargets(target, stats.extraTargets);

    for (const enemy of targets) {
      const result = this.applyDamageToEnemy(enemy, baseDamage, {
        canCrit: true,
        ignoreDefense: false
      });

      if (result.wasCritical && stats.critEchoRatio > 0 && !enemy.isDead) {
        this.applyDamageToEnemy(enemy, baseDamage * stats.critEchoRatio, {
          canCrit: false,
          ignoreDefense: false
        });
      }
    }

    if (!allowExtraAttack) {
      return;
    }

    const extraAttackCount = this.character.buffs.reduce(
      (total, buff) => total + (buff.extraAttackPerShot ?? 0),
      0
    );

    if (extraAttackCount <= 0) {
      return;
    }

    const followTarget = !target.isDead ? target : this.selectPrimaryTarget();
    if (!followTarget) {
      return;
    }

    for (let index = 0; index < extraAttackCount; index += 1) {
      const extraTargets = this.resolveAttackTargets(followTarget, stats.extraTargets);
      for (const enemy of extraTargets) {
        const result = this.applyDamageToEnemy(enemy, baseDamage, {
          canCrit: true,
          ignoreDefense: false
        });

        if (result.wasCritical && stats.critEchoRatio > 0 && !enemy.isDead) {
          this.applyDamageToEnemy(enemy, baseDamage * stats.critEchoRatio, {
            canCrit: false,
            ignoreDefense: false
          });
        }
      }
    }
  }

  private resolveAttackTargets(primaryTarget: EnemyRuntime, extraTargets: number): EnemyRuntime[] {
    const stats = this.getCharacterStats();
    const attackType = this.character.definition.attackType;
    const results: EnemyRuntime[] = [];

    if (attackType === "single") {
      results.push(primaryTarget);
    } else if (attackType === "pierce") {
      const limit = this.character.definition.projectileBehavior.pierceCount ?? 3;
      const laneEnemies = this.enemies
        .filter(
          (enemy) =>
            !enemy.isDead &&
            enemy.lane === primaryTarget.lane &&
            this.measureDistanceToHero(enemy) <= stats.range
        )
        .sort((left, right) => this.measureDistanceToHero(left) - this.measureDistanceToHero(right))
        .slice(0, limit);
      results.push(...laneEnemies);
    } else {
      const splashRadius = this.character.definition.projectileBehavior.splashRadius ?? 1;
      const targetX = LANE_X[primaryTarget.lane];
      results.push(
        ...this.enemies.filter((enemy) => {
          if (enemy.isDead) {
            return false;
          }

          const distance = Math.hypot(targetX - LANE_X[enemy.lane], primaryTarget.y - enemy.y);
          return distance <= splashRadius;
        })
      );
    }

    const seen = new Set<string>();
    const uniqueTargets = results.filter((enemy) => {
      if (seen.has(enemy.runtimeId)) {
        return false;
      }
      seen.add(enemy.runtimeId);
      return true;
    });

    if (extraTargets > 0) {
      const extras = this.enemies
        .filter((enemy) => !enemy.isDead && !seen.has(enemy.runtimeId) && this.measureDistanceToHero(enemy) <= stats.range)
        .sort((left, right) => this.measureDistanceToHero(left) - this.measureDistanceToHero(right))
        .slice(0, extraTargets);

      uniqueTargets.push(...extras);
    }

    return uniqueTargets;
  }

  private applySupportCard(card: CardDefinition): void {
    for (const effect of card.effects) {
      switch (effect.kind) {
        case "heal":
          this.syncCharacterDerivedStats();
          this.character.hp = Math.min(
            this.character.maxHp,
            this.character.hp + Math.round(this.character.maxHp * (effect.value ?? 0))
          );
          break;
        case "extend_buffs":
          for (const buff of this.character.buffs) {
            if (buff.expiresAt !== null) {
              buff.expiresAt += effect.value ?? 0;
            }
          }
          break;
        default:
          this.character.buffs.push(this.createBuffFromEffect(card, effect, false));
          break;
      }
    }

    this.syncCharacterDerivedStats();
  }

  private applyAttackCard(card: CardDefinition, target: CardPlayTarget): void {
    const enemy = target.enemyId ? this.enemies.find((entry) => entry.runtimeId === target.enemyId) : undefined;
    for (const effect of card.effects) {
      switch (effect.kind) {
        case "damage":
          if (enemy && !enemy.isDead) {
            this.applyDamageToEnemy(enemy, effect.value ?? 0, {
              canCrit: false,
              ignoreDefense: false
            });
          }
          break;
        case "lane_damage":
          if (target.lane === undefined) {
            break;
          }
          for (const targetEnemy of this.enemies.filter(
            (entry) => !entry.isDead && entry.lane === target.lane
          )) {
            this.applyDamageToEnemy(targetEnemy, effect.value ?? 0, {
              canCrit: false,
              ignoreDefense: false
            });
          }
          break;
        case "slow":
          if (target.lane === undefined) {
            break;
          }
          for (const targetEnemy of this.enemies.filter(
            (entry) => !entry.isDead && entry.lane === target.lane
          )) {
            targetEnemy.buffs.push(this.createEnemyControlBuff(card, effect, { moveSpeedMultiplier: effect.value ?? 1 }));
          }
          break;
        case "stun":
          if (enemy && !enemy.isDead) {
            enemy.buffs.push(this.createEnemyControlBuff(card, effect, { stunned: true }));
          }
          break;
        case "chain_damage":
          if (!enemy || enemy.isDead) {
            break;
          }
          for (const targetEnemy of this.enemies
            .filter((entry) => !entry.isDead)
            .sort((left, right) => this.measureEnemyDistance(enemy, left) - this.measureEnemyDistance(enemy, right))
            .slice(0, effect.chains ?? 3)) {
            this.applyDamageToEnemy(targetEnemy, effect.value ?? 0, {
              canCrit: false,
              ignoreDefense: false
            });
          }
          break;
        case "dot":
          if (enemy && !enemy.isDead) {
            enemy.buffs.push(this.createEnemyControlBuff(card, effect, {
              dotDamagePerTick: effect.value,
              dotInterval: effect.interval
            }));
          }
          break;
        case "armor_break":
          if (enemy && !enemy.isDead) {
            enemy.buffs.push(this.createEnemyControlBuff(card, effect, {}));
          }
          break;
        default:
          break;
      }
    }
  }

  private applyPermanentAbility(card: CardDefinition): void {
    if (card.id === "echo_amplifier") {
      this.buffDurationMultiplier *= 1.25;
      return;
    }

    if (card.id === "greedy_contract") {
      this.goldMultiplier *= 1.4;
    }

    for (const effect of card.effects) {
      const buff = this.createBuffFromEffect(card, effect, true);
      this.character.buffs.push(buff);
    }

    this.syncCharacterDerivedStats();
  }

  private createBuffFromEffect(
    card: CardDefinition,
    effect: CardEffectDefinition,
    permanent: boolean
  ): ActiveBuff {
    const duration = permanent ? null : this.getBuffDuration(effect.duration ?? 0);
    return {
      id: createRuntimeId("buff"),
      sourceCardId: card.id,
      label: card.name,
      expiresAt: duration === null ? null : this.runState.elapsedInWave + duration,
      effects: [effect],
      modifiers: {},
      extraAttackPerShot: effect.kind === "extra_attack_window" ? Math.round(effect.value ?? 0) : undefined,
      shieldAmount: effect.kind === "shield" ? effect.value : undefined,
      nextAttackAmplify: card.id === "rune_infusion" ? effect.value : undefined,
      nonRecursive: effect.kind === "extra_attack_window",
      dotDamagePerTick: effect.kind === "dot" ? effect.value : undefined,
      dotInterval: effect.kind === "dot" ? effect.interval : undefined,
      dotNextTickAt: undefined
    };
  }

  private createEnemyControlBuff(
    card: CardDefinition,
    effect: CardEffectDefinition,
    extras: Pick<ActiveBuff, "moveSpeedMultiplier" | "stunned" | "dotDamagePerTick" | "dotInterval">
  ): ActiveBuff {
    return {
      id: createRuntimeId("enemy_buff"),
      sourceCardId: card.id,
      label: card.name,
      expiresAt: this.runState.elapsedInWave + this.getBuffDuration(effect.duration ?? 0),
      effects: [effect],
      modifiers: {},
      moveSpeedMultiplier: extras.moveSpeedMultiplier,
      stunned: extras.stunned,
      dotDamagePerTick: extras.dotDamagePerTick,
      dotInterval: extras.dotInterval,
      dotNextTickAt: extras.dotInterval
        ? this.runState.elapsedInWave + extras.dotInterval
        : undefined
    };
  }

  private getBuffDuration(duration: number): number {
    return duration * this.buffDurationMultiplier;
  }

  private getCharacterStats(): CharacterStats {
    let maxHp = this.character.definition.baseHp;
    let attackPower = this.character.definition.attackPower;
    let defense = this.character.definition.baseDefense;
    let attackInterval = this.character.definition.attackInterval;
    let critChance = this.character.definition.baseCritChance;
    let range = this.character.definition.attackRange;
    let extraTargets = 0;
    let critEchoRatio = 0;
    let executeBonus = 1;
    let executeThreshold = 0.3;

    for (const buff of this.character.buffs) {
      for (const effect of buff.effects) {
        if (effect.kind === "stat_modifier" && effect.stat && effect.value !== undefined) {
          if (effect.stat === "maxHp") {
            maxHp = this.applyStatMode(maxHp, effect.mode, effect.value);
          } else if (effect.stat === "attackPower") {
            attackPower = this.applyStatMode(attackPower, effect.mode, effect.value);
          } else if (effect.stat === "defense") {
            defense = this.applyStatMode(defense, effect.mode, effect.value);
          } else if (effect.stat === "attackIntervalMultiplier") {
            attackInterval = this.applyStatMode(attackInterval, effect.mode, effect.value);
          } else if (effect.stat === "critChance") {
            critChance = this.applyStatMode(critChance, effect.mode, effect.value);
          } else if (effect.stat === "range") {
            range = this.applyStatMode(range, effect.mode, effect.value);
          }
        }

        if (effect.kind === "grant_extra_target") {
          extraTargets += Math.round(effect.value ?? 0);
        }

        if (effect.kind === "crit_echo") {
          critEchoRatio = Math.max(critEchoRatio, effect.value ?? 0);
        }

        if (effect.kind === "execute_bonus") {
          executeBonus = Math.max(executeBonus, effect.value ?? 1);
          executeThreshold = effect.threshold ?? executeThreshold;
        }
      }
    }

    return {
      maxHp: Math.max(1, maxHp),
      attackPower,
      defense,
      attackInterval: Math.max(0.2, attackInterval),
      critChance: Math.max(0, Math.min(1, critChance)),
      range,
      extraTargets,
      critEchoRatio,
      executeBonus,
      executeThreshold
    };
  }

  private applyStatMode(current: number, mode: CardEffectDefinition["mode"], value: number): number {
    if (mode === "add") {
      return current + value;
    }

    return current * value;
  }

  private consumeNextAttackAmplify(): number {
    const index = this.character.buffs.findIndex((buff) => typeof buff.nextAttackAmplify === "number");
    if (index === -1) {
      return 1;
    }

    const [buff] = this.character.buffs.splice(index, 1);
    return buff.nextAttackAmplify ?? 1;
  }

  private applyDamageToCharacter(amount: number): void {
    let remaining = amount;
    for (const buff of this.character.buffs) {
      if (!buff.shieldAmount || remaining <= 0) {
        continue;
      }

      const absorbed = Math.min(buff.shieldAmount, remaining);
      buff.shieldAmount -= absorbed;
      remaining -= absorbed;
    }

    this.character.buffs = this.character.buffs.filter((buff) => (buff.shieldAmount ?? 1) > 0);
    this.character.hp = Math.max(0, this.character.hp - remaining);
  }

  private applyDamageToEnemy(
    enemy: EnemyRuntime,
    rawAmount: number,
    options: { canCrit: boolean; ignoreDefense: boolean }
  ): { damage: number; wasCritical: boolean } {
    if (enemy.isDead) {
      return {
        damage: 0,
        wasCritical: false
      };
    }

    const stats = this.getCharacterStats();
    let amount = rawAmount;
    if (enemy.hp / enemy.definition.baseHp <= stats.executeThreshold) {
      amount *= stats.executeBonus;
    }

    let wasCritical = false;
    if (options.canCrit && this.random.next() < stats.critChance) {
      amount *= this.character.critMultiplier;
      wasCritical = true;
    }

    const damage = options.ignoreDefense
      ? Math.max(1, Math.round(amount))
      : Math.max(1, Math.round(amount - this.getEnemyDefense(enemy)));

    enemy.hp = Math.max(0, enemy.hp - damage);

    if (enemy.hp <= 0) {
      enemy.isDead = true;
      const loot = this.rollLoot(enemy);
      mergeRewardDelta(this.runState.rewards, {
        gold: loot.gold,
        chests: loot.chests,
        fragments: loot.fragments
      });
      mergeRewardDelta(this.pendingWaveReward, {
        gold: loot.gold,
        chests: loot.chests,
        fragments: loot.fragments
      });
      for (const card of loot.droppedCards) {
        this.enqueueCard(card.id);
      }
    }

    return {
      damage,
      wasCritical
    };
  }

  private getEnemyDefense(enemy: EnemyRuntime): number {
    let defense = enemy.definition.baseDefense;
    for (const buff of enemy.buffs) {
      for (const effect of buff.effects) {
        if (effect.kind === "armor_break" && effect.value !== undefined) {
          defense *= 1 - effect.value;
        }
      }
    }
    return Math.max(0, defense);
  }

  private isEnemyStunned(enemy: EnemyRuntime): boolean {
    return enemy.buffs.some((buff) => buff.stunned);
  }

  private getEnemyMoveSpeed(enemy: EnemyRuntime): number {
    let speed = enemy.definition.moveSpeed;
    for (const buff of enemy.buffs) {
      if (typeof buff.moveSpeedMultiplier === "number") {
        speed *= buff.moveSpeedMultiplier;
      }
    }
    return speed;
  }

  private getEnemyAttackRange(enemy: EnemyRuntime): number {
    return enemy.definition.attackRange;
  }

  private getEnemyAttackInterval(enemy: EnemyRuntime): number {
    return enemy.definition.attackInterval;
  }

  private selectPrimaryTarget(): EnemyRuntime | undefined {
    const stats = this.getCharacterStats();
    return this.enemies
      .filter((enemy) => !enemy.isDead && this.measureDistanceToHero(enemy) <= stats.range)
      .sort((left, right) => this.measureDistanceToHero(left) - this.measureDistanceToHero(right))[0];
  }

  private measureDistanceToHero(enemy: EnemyRuntime): number {
    return Math.hypot(LANE_X[enemy.lane] - HERO_X, enemy.y - HERO_Y);
  }

  private measureEnemyDistance(origin: EnemyRuntime, target: EnemyRuntime): number {
    return Math.hypot(LANE_X[origin.lane] - LANE_X[target.lane], origin.y - target.y);
  }

  private cleanupDeadEnemies(): void {
    this.enemies = this.enemies.filter((enemy) => !enemy.isDead);
  }

  private syncCharacterDerivedStats(): void {
    const stats = this.getCharacterStats();
    this.character.maxHp = stats.maxHp;
    this.character.defense = stats.defense;
    this.character.critChance = stats.critChance;
    this.character.hp = Math.min(this.character.hp, this.character.maxHp);
  }

  private isWaveClear(): boolean {
    const allSpawned = this.spawnTrackers.every(
      (tracker) => tracker.spawned >= tracker.definition.count
    );
    return allSpawned && this.enemies.length === 0;
  }

  private generateAbilityChoices(): AbilityChoiceSet {
    const available = this.abilityCards.filter(
      (entry) => !this.runState.activeAbilityIds.includes(entry.id)
    );
    const pool = available.length >= 5 ? available : this.abilityCards;
    const choices: CardDefinition[] = [];
    const picked = new Set<string>();

    while (choices.length < Math.min(5, pool.length)) {
      const candidate = pool[Math.floor(this.random.next() * pool.length)];
      if (picked.has(candidate.id)) {
        continue;
      }
      picked.add(candidate.id);
      choices.push(candidate);
    }

    return {
      waveIndex: this.runState.currentWaveIndex,
      choices
    };
  }

  private rollLoot(enemy: EnemyRuntime): LootDropResult {
    const lootTable = this.requireLootTable(enemy.definition.lootTableId);
    const gold = Math.round(enemy.definition.rewardGold * this.goldMultiplier);
    const droppedCards: CardDefinition[] = [];
    const chests: ChestDrop[] = [];

    if (this.random.next() <= lootTable.cardDropChance) {
      const cardPool =
        this.random.next() <= lootTable.supportWeight ? this.supportCards : this.attackCards;
      droppedCards.push(cardPool[Math.floor(this.random.next() * cardPool.length)]);
    }

    if (this.random.next() <= lootTable.chestDropChance) {
      const rarity = this.pickWeightedChest(lootTable);
      chests.push({
        rarity,
        count: 1
      });
    }

    return {
      gold,
      droppedCards,
      chests,
      fragments: []
    };
  }

  private pickWeightedChest(lootTable: LootTableDefinition): ChestDrop["rarity"] {
    const roll = this.random.next();
    const weights = lootTable.chestWeights;
    const thresholds: Array<{ rarity: ChestDrop["rarity"]; cumulative: number }> = [
      { rarity: "wood", cumulative: weights.wood },
      { rarity: "silver", cumulative: weights.wood + weights.silver },
      { rarity: "gold", cumulative: weights.wood + weights.silver + weights.gold }
    ];

    for (const entry of thresholds) {
      if (roll <= entry.cumulative) {
        return entry.rarity;
      }
    }

    return "wood";
  }

  private promotePendingCards(): void {
    while (this.runState.hand.length < this.getHandCapacity() && this.runState.pendingQueue.length > 0) {
      const nextCard = this.runState.pendingQueue.shift();
      if (nextCard) {
        this.runState.hand.push(nextCard);
      }
    }
  }

  private requireCharacter(characterId: string): CharacterDefinition {
    const definition = this.characterById.get(characterId);
    if (!definition) {
      throw new Error(`Character not found: ${characterId}`);
    }
    return definition;
  }

  private requireMonster(monsterId: string): MonsterDefinition {
    const definition = this.monsterById.get(monsterId);
    if (!definition) {
      throw new Error(`Monster not found: ${monsterId}`);
    }
    return definition;
  }

  private requireLootTable(lootTableId: string): LootTableDefinition {
    const definition = this.lootTableById.get(lootTableId);
    if (!definition) {
      throw new Error(`Loot table not found: ${lootTableId}`);
    }
    return definition;
  }

  private requireCard(cardId: string): CardDefinition {
    const definition = this.cardById.get(cardId);
    if (!definition) {
      throw new Error(`Card not found: ${cardId}`);
    }
    return definition;
  }
}
