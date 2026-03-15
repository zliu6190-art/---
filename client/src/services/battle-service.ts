import { BattleEngine } from "../core/battle-engine.js";
import { createGameDatabase } from "../core/database.js";
import type { BattleSnapshot, CardPlayTarget, MetaRewardDelta, PlayerProfile } from "../core/types.js";
import { cloneValue } from "../lib/clone.js";
import { ProfileService } from "./profile-service.js";

export class BattleService {
  private engine: BattleEngine | null = null;

  constructor(
    private readonly profileService: ProfileService,
    private readonly database = createGameDatabase()
  ) {}

  startRun(characterId: string): BattleSnapshot {
    const profile = this.profileService.getProfile();
    this.engine = new BattleEngine(this.database, characterId, {
      handCapacityBonus: profile.handCapacityBonus
    });
    return this.engine.getSnapshot();
  }

  advance(deltaSeconds: number): BattleSnapshot {
    return this.requireEngine().advance(deltaSeconds);
  }

  playCard(cardInstanceId: string, target: CardPlayTarget = {}): BattleSnapshot {
    return this.requireEngine().playCard(cardInstanceId, target);
  }

  finishWave(): BattleSnapshot {
    const engine = this.requireEngine();
    const snapshot = engine.finishWave();
    this.profileService.applyMetaReward(engine.drainPendingWaveReward());
    return snapshot;
  }

  chooseAbility(cardId: string): BattleSnapshot {
    return this.requireEngine().chooseAbility(cardId);
  }

  setAimSlowdown(active: boolean): BattleSnapshot {
    const engine = this.requireEngine();
    engine.setTimeScale(active ? 0.2 : 1);
    return engine.getSnapshot();
  }

  finishRun(): BattleSnapshot {
    const engine = this.requireEngine();
    const snapshot = engine.finishRun();
    const delta = engine.drainPendingWaveReward();
    if (delta.gold > 0 || delta.chests.length > 0 || delta.fragments.length > 0) {
      this.profileService.applyMetaReward(delta);
    }
    return snapshot;
  }

  async flushProfile(): Promise<void> {
    await this.profileService.flushPendingDelta();
  }

  getSnapshot(): BattleSnapshot {
    return this.requireEngine().getSnapshot();
  }

  getProfile(): PlayerProfile {
    return this.profileService.getProfile();
  }

  hasActiveRun(): boolean {
    return this.engine !== null;
  }

  getSnapshotOrNull(): BattleSnapshot | null {
    return this.engine ? this.engine.getSnapshot() : null;
  }

  getDatabase() {
    return cloneValue(this.database);
  }

  debugSpawnEnemy(monsterId: string, lane: 0 | 1 | 2, y = 6): BattleSnapshot {
    const engine = this.requireEngine();
    engine.spawnEnemyForTest(monsterId, lane, y);
    return engine.getSnapshot();
  }

  debugGiveCard(cardId: string): BattleSnapshot {
    const engine = this.requireEngine();
    engine.enqueueCard(cardId);
    return engine.getSnapshot();
  }

  private requireEngine(): BattleEngine {
    if (!this.engine) {
      throw new Error("No battle is active.");
    }
    return this.engine;
  }
}
