"use strict";

const cloud = require("wx-server-sdk");

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const collection = db.collection("player_profiles");

function mergeDelta(profile, delta) {
  profile.gold = (profile.gold || 0) + (delta.gold || 0);
  profile.ownedChests = profile.ownedChests || { wood: 0, silver: 0, gold: 0 };
  for (const chest of delta.chests || []) {
    profile.ownedChests[chest.rarity] = (profile.ownedChests[chest.rarity] || 0) + chest.count;
  }

  profile.ownedFragments = profile.ownedFragments || {};
  for (const fragment of delta.fragments || []) {
    profile.ownedFragments[fragment.id] =
      (profile.ownedFragments[fragment.id] || 0) + fragment.count;
  }
}

exports.main = async (event) => {
  const context = cloud.getWXContext();
  const openid = event?.openid || context.OPENID;
  const delta = event?.delta || { gold: 0, chests: [], fragments: [] };

  const current = await collection.where({ openid }).limit(1).get();
  const profile =
    current.data[0] || {
      openid,
      version: 1,
      gold: 0,
      ownedCharacters: ["ranger", "runemage", "demolitionist"],
      ownedFragments: {},
      ownedChests: { wood: 0, silver: 0, gold: 0 },
      inventoryCapacity: event?.inventoryCapacity || 40,
      handCapacityBonus: event?.handCapacityBonus || 0,
      settings: { hasSeenTutorial: false }
    };

  mergeDelta(profile, delta);

  if (typeof event?.inventoryCapacity === "number") {
    profile.inventoryCapacity = event.inventoryCapacity;
  }

  if (typeof event?.handCapacityBonus === "number") {
    profile.handCapacityBonus = event.handCapacityBonus;
  }

  if (current.data[0]) {
    await collection.doc(current.data[0]._id).update({ data: profile });
  } else {
    await collection.add({ data: profile });
  }

  return {
    ok: true
  };
};
