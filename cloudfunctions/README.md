# Cloud Functions

当前首版只依赖 3 个微信云函数：

- `login`
- `getProfile`
- `saveProfileDelta`

## 目录说明
- 每个函数目录都已经带了自己的 `package.json`
- 集合名固定为 `player_profiles`
- 客户端对应调用入口在：
- [auth-service.ts](e:/unity/新建文件夹/wechatgame/client/src/services/auth-service.ts)
- [cloud-sync-service.ts](e:/unity/新建文件夹/wechatgame/client/src/services/cloud-sync-service.ts)

## 部署建议
1. 在微信开发者工具中开通云开发环境。
2. 在云函数面板导入 `cloudfunctions/` 下的 3 个函数。
3. 为每个函数安装依赖并部署。
4. 新建数据库集合 `player_profiles`。
5. 按 [cloud-setup.md](e:/unity/新建文件夹/wechatgame/docs/cloud-setup.md) 配置权限与示例文档结构。
