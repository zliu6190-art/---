import type { ChestDrop, FragmentDrop, MetaRewardDelta } from "../core/types.js";
import { cloneValue } from "./clone.js";

export function createEmptyRewardDelta(): MetaRewardDelta {
  return {
    gold: 0,
    chests: [],
    fragments: []
  };
}

export function cloneRewardDelta(delta: MetaRewardDelta): MetaRewardDelta {
  return cloneValue(delta);
}

export function mergeRewardDelta(target: MetaRewardDelta, delta: MetaRewardDelta): MetaRewardDelta {
  target.gold += delta.gold;

  for (const chest of delta.chests) {
    mergeChest(target.chests, chest);
  }

  for (const fragment of delta.fragments) {
    mergeFragment(target.fragments, fragment);
  }

  return target;
}

function mergeChest(chests: ChestDrop[], chest: ChestDrop): void {
  const current = chests.find((entry) => entry.rarity === chest.rarity);
  if (current) {
    current.count += chest.count;
    return;
  }

  chests.push(cloneValue(chest));
}

function mergeFragment(fragments: FragmentDrop[], fragment: FragmentDrop): void {
  const current = fragments.find(
    (entry) => entry.category === fragment.category && entry.id === fragment.id
  );

  if (current) {
    current.count += fragment.count;
    return;
  }

  fragments.push(cloneValue(fragment));
}
