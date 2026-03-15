"use strict";

const cloud = require("wx-server-sdk");

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const collection = db.collection("player_profiles");

exports.main = async (event) => {
  const context = cloud.getWXContext();
  const openid = event?.openid || context.OPENID;
  const result = await collection.where({ openid }).limit(1).get();
  return {
    profile: result.data[0] || null
  };
};
