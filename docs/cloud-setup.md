# Cloud Setup

## Cloud Functions
- `login`
- `getProfile`
- `saveProfileDelta`

三者都在 [cloudfunctions](e:/unity/新建文件夹/wechatgame/cloudfunctions) 下，已包含最小 `package.json`。

## Collection
- 集合名：`player_profiles`

## Document shape

```json
{
  "openid": "wx_xxx",
  "version": 1,
  "gold": 0,
  "ownedCharacters": ["ranger", "runemage", "demolitionist"],
  "ownedFragments": {},
  "ownedChests": {
    "wood": 0,
    "silver": 0,
    "gold": 0
  },
  "inventoryCapacity": 40,
  "handCapacityBonus": 0,
  "settings": {
    "hasSeenTutorial": false
  }
}
```

## Permission notes
- 首版建议只允许登录用户读写自己的文档。
- 由于服务端函数已经基于 `OPENID` 读写，客户端不应该直接改写 `player_profiles`。
- `getProfile` 和 `saveProfileDelta` 应该作为唯一入口。

## Client hook points
- 登录入口：[auth-service.ts](e:/unity/新建文件夹/wechatgame/client/src/services/auth-service.ts)
- 云同步入口：[cloud-sync-service.ts](e:/unity/新建文件夹/wechatgame/client/src/services/cloud-sync-service.ts)
- 档案累计逻辑：[profile-service.ts](e:/unity/新建文件夹/wechatgame/client/src/services/profile-service.ts)
