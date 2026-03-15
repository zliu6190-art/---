import characters from "../config/characters.json" with { type: "json" };
import monsters from "../config/monsters.json" with { type: "json" };
import waves from "../config/waves.json" with { type: "json" };
import supportCards from "../config/cards-support.json" with { type: "json" };
import attackCards from "../config/cards-attack.json" with { type: "json" };
import abilityCards from "../config/cards-ability.json" with { type: "json" };
import lootTables from "../config/loot-tables.json" with { type: "json" };
import { cloneValue } from "../lib/clone.js";
import type {
  CardDefinition,
  CharacterDefinition,
  GameDatabase,
  LootTableDefinition,
  MonsterDefinition,
  WaveDefinition
} from "./types.js";

export function createGameDatabase(): GameDatabase {
  return {
    characters: cloneValue(characters) as CharacterDefinition[],
    monsters: cloneValue(monsters) as MonsterDefinition[],
    waves: cloneValue(waves) as WaveDefinition[],
    supportCards: cloneValue(supportCards) as CardDefinition[],
    attackCards: cloneValue(attackCards) as CardDefinition[],
    abilityCards: cloneValue(abilityCards) as CardDefinition[],
    lootTables: cloneValue(lootTables) as LootTableDefinition[]
  };
}
