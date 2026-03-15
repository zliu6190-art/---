# WeChat Game Prototype

微信小游戏原型项目，当前主线实现基于：

- `Cocos Creator 3.8.6+`
- `TypeScript`
- `微信小游戏`
- `微信云开发`

## Repository layout

- [client](e:/unity/新建文件夹/wechatgame/client): Cocos 项目根目录，包含战斗逻辑、场景控制器、配置表和测试
- [cloudfunctions](e:/unity/新建文件夹/wechatgame/cloudfunctions): 微信云函数，负责登录和档案同步
- [docs](e:/unity/新建文件夹/wechatgame/docs): 场景施工单、导入说明、云开发接线说明
- [tools](e:/unity/新建文件夹/wechatgame/tools): 本地验证和 Cocos 资源同步脚本
- [wechatgame](e:/unity/新建文件夹/wechatgame/wechatgame): 旧 Unity 原型，仅作视觉参考

## Useful commands

```powershell
npm.cmd --prefix client run typecheck
npm.cmd --prefix client run validate:config
npm.cmd --prefix client run test
npm.cmd --prefix client run sync:cocos
```

## Build order

1. 打开 [client](e:/unity/新建文件夹/wechatgame/client) 作为 Cocos 项目
2. 阅读 [creator-scene-workflow.md](e:/unity/新建文件夹/wechatgame/docs/creator-scene-workflow.md)
3. 按 [scene-construction-checklist.md](e:/unity/新建文件夹/wechatgame/docs/scene-construction-checklist.md) 创建 5 个场景
4. 在微信开发者工具中部署 [cloudfunctions](e:/unity/新建文件夹/wechatgame/cloudfunctions)
