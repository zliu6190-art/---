import assert from "node:assert/strict";
import { BattleEngine } from "../src/core/battle-engine.js";
import { createGameDatabase } from "../src/core/database.js";
import { type RandomSource } from "../src/lib/random.js";
import type { GameDatabase, WaveDefinition } from "../src/core/types.js";

class ScriptedRandom implements RandomSource {
  private index = 0;

  constructor(private readonly values: number[]) {}

  next(): number {
    const value = this.values[this.index] ?? this.values[this.values.length - 1] ?? 0.99;
    this.index += 1;
    return value;
  }
}

function createDatabaseWithWaves(waves: WaveDefinition[]): GameDatabase {
  const database = createGameDatabase();
  database.waves = waves;
  return database;
}

const tests: Array<{ name: string; run: () => void }> = [];

function registerTest(name: string, run: () => void): void {
  tests.push({ name, run });
}

registerTest("keeps the three launch characters equal on hp and defense, while attack profiles differ", () => {
    const database = createGameDatabase();
    const [ranger, runemage, demolitionist] = database.characters;

    assert.equal(ranger.baseHp, runemage.baseHp);
    assert.equal(runemage.baseHp, demolitionist.baseHp);
    assert.equal(ranger.baseDefense, runemage.baseDefense);
    assert.equal(runemage.baseDefense, demolitionist.baseDefense);

    assert.equal(ranger.attackType, "single");
    assert.equal(runemage.attackType, "pierce");
    assert.equal(demolitionist.attackType, "explosive");

    assert.equal(new Set(database.characters.map((entry) => entry.attackInterval)).size, 3);
    assert.equal(new Set(database.characters.map((entry) => entry.attackRange)).size, 3);
});

const emptyWave: WaveDefinition = { index: 1, kind: "normal", spawns: [] };

registerTest("ranger only damages a single target per basic attack", () => {
    const engine = new BattleEngine(createDatabaseWithWaves([emptyWave]), "ranger", {
      random: new ScriptedRandom([0.99, 0.99, 0.99])
    });
    const first = engine.spawnEnemyForTest("bone_grunt", 1, 4);
    const second = engine.spawnEnemyForTest("bone_grunt", 1, 5);

    engine.advance(0.81);

    const snapshot = engine.getSnapshot();
    const hitFirst = snapshot.enemies.find((entry) => entry.runtimeId === first.runtimeId);
    const hitSecond = snapshot.enemies.find((entry) => entry.runtimeId === second.runtimeId);

    assert.ok((hitFirst?.hp ?? first.definition.baseHp) < first.definition.baseHp);
    assert.equal(hitSecond?.hp, second.definition.baseHp);
});

registerTest("runemage pierces enemies in the same lane", () => {
    const engine = new BattleEngine(createDatabaseWithWaves([emptyWave]), "runemage", {
      random: new ScriptedRandom([0.99, 0.99, 0.99])
    });
    const first = engine.spawnEnemyForTest("bone_grunt", 1, 4);
    const second = engine.spawnEnemyForTest("bone_grunt", 1, 5);

    engine.advance(1.21);

    const snapshot = engine.getSnapshot();
    const hitFirst = snapshot.enemies.find((entry) => entry.runtimeId === first.runtimeId);
    const hitSecond = snapshot.enemies.find((entry) => entry.runtimeId === second.runtimeId);

    assert.ok((hitFirst?.hp ?? first.definition.baseHp) < first.definition.baseHp);
    assert.ok((hitSecond?.hp ?? second.definition.baseHp) < second.definition.baseHp);
});

registerTest("demolitionist splashes clustered enemies", () => {
    const engine = new BattleEngine(createDatabaseWithWaves([emptyWave]), "demolitionist", {
      random: new ScriptedRandom([0.99, 0.99, 0.99])
    });
    const first = engine.spawnEnemyForTest("bone_grunt", 1, 4);
    const second = engine.spawnEnemyForTest("bone_grunt", 1, 4.4);

    engine.advance(1.71);

    const snapshot = engine.getSnapshot();
    const hitFirst = snapshot.enemies.find((entry) => entry.runtimeId === first.runtimeId);
    const hitSecond = snapshot.enemies.find((entry) => entry.runtimeId === second.runtimeId);

    assert.ok((hitFirst?.hp ?? first.definition.baseHp) < first.definition.baseHp);
    assert.ok((hitSecond?.hp ?? second.definition.baseHp) < second.definition.baseHp);
});

registerTest("keeps frenzy reload as a non-recursive extra attack window", () => {
    const engine = new BattleEngine(
      createDatabaseWithWaves([{ index: 1, kind: "normal", spawns: [] }]),
      "ranger",
      {
        random: new ScriptedRandom([0.99, 0.99, 0.99, 0.99])
      }
    );

    const card = engine.enqueueCard("frenzy_reload");
    const enemy = engine.spawnEnemyForTest("shield_skeleton", 1, 4);

    engine.playCard(card.instanceId);
    engine.advance(0.81);

    const snapshot = engine.getSnapshot();
    const target = snapshot.enemies.find((entry) => entry.runtimeId === enemy.runtimeId);

    assert.equal(target?.hp, 30);
});

registerTest("drops cards directly into hand and preserves unplayed cards across waves", () => {
    const engine = new BattleEngine(
      createDatabaseWithWaves([
        { index: 1, kind: "normal", spawns: [] },
        { index: 2, kind: "normal", spawns: [] }
      ]),
      "demolitionist",
      {
        random: new ScriptedRandom([0.4, 0.2, 0.05, 0.3, 0.99, 0.99])
      }
    );

    const finisher = engine.enqueueCard("piercing_arrow");
    const enemy = engine.spawnEnemyForTest("grave_bat", 1, 4);

    engine.playCard(finisher.instanceId, { enemyId: enemy.runtimeId });
    assert.equal(engine.getSnapshot().runState.hand.length, 1);

    engine.advance(0.01);
    assert.equal(engine.getSnapshot().status, "awaiting_wave_finish");

    engine.finishWave();
    const postWaveSnapshot = engine.getSnapshot();
    assert.equal(postWaveSnapshot.runState.currentWaveIndex, 2);
    assert.equal(postWaveSnapshot.runState.hand.length, 1);
});

registerTest("offers five ability choices after wave 8", () => {
    const waves = Array.from({ length: 9 }, (_, index) => ({
      index: index + 1,
      kind: index + 1 === 8 ? "elite" : "normal",
      spawns: []
    })) as WaveDefinition[];
    const engine = new BattleEngine(createDatabaseWithWaves(waves), "ranger", {
      random: new ScriptedRandom([0.1, 0.2, 0.3, 0.4, 0.5, 0.6])
    });

    for (let index = 1; index <= 7; index += 1) {
      engine.advance(0.01);
      assert.equal(engine.getSnapshot().status, "awaiting_wave_finish");
      engine.finishWave();
    }

    engine.advance(0.01);
    assert.equal(engine.getSnapshot().status, "awaiting_wave_finish");
    engine.finishWave();

    const snapshot = engine.getSnapshot();
    assert.equal(snapshot.status, "awaiting_ability_choice");
    assert.equal(snapshot.runState.pendingAbilityChoice?.choices.length, 5);
});

let failures = 0;

for (const entry of tests) {
  try {
    entry.run();
    console.log(`PASS ${entry.name}`);
  } catch (error) {
    failures += 1;
    console.error(`FAIL ${entry.name}`);
    console.error(error);
  }
}

if (failures > 0) {
  process.exitCode = 1;
} else {
  console.log(`All ${tests.length} tests passed.`);
}
