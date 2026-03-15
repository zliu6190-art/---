import characters from "../config/characters.json";
import monsters from "../config/monsters.json";
import waves from "../config/waves.json";
import supportCards from "../config/cards-support.json";
import attackCards from "../config/cards-attack.json";
import abilityCards from "../config/cards-ability.json";
import lootTables from "../config/loot-tables.json";
import { cloneValue } from "../lib/clone";
import type {
  CardDefinition,
  CharacterDefinition,
  GameDatabase,
  LootTableDefinition,
  MonsterDefinition,
  WaveDefinition
} from "./types";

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
