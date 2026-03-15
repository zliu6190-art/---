import characters from "../client/src/config/characters.json" with { type: "json" };
import waves from "../client/src/config/waves.json" with { type: "json" };
import supportCards from "../client/src/config/cards-support.json" with { type: "json" };
import attackCards from "../client/src/config/cards-attack.json" with { type: "json" };
import abilityCards from "../client/src/config/cards-ability.json" with { type: "json" };

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

assert(characters.length === 3, "Expected exactly 3 launch characters.");
assert(
  new Set(characters.map((entry) => entry.baseHp)).size === 1,
  "Launch characters must share the same baseHp."
);
assert(
  new Set(characters.map((entry) => entry.baseDefense)).size === 1,
  "Launch characters must share the same baseDefense."
);
assert(waves.length === 12, "Expected 12 configured waves.");
assert(supportCards.length === 10, "Expected 10 support cards.");
assert(attackCards.length === 8, "Expected 8 attack cards.");
assert(abilityCards.length === 8, "Expected 8 ability cards.");

console.log("Config validation passed.");
