# Scene Bindings

`client/` 是当前的 Cocos 项目根目录。  
如果你要在 Creator 里开始搭 5 个首版场景，建议按下面顺序阅读：

1. [creator-scene-workflow.md](e:/unity/新建文件夹/wechatgame/docs/creator-scene-workflow.md)
2. [scene-construction-checklist.md](e:/unity/新建文件夹/wechatgame/docs/scene-construction-checklist.md)
3. [scene-blueprints](e:/unity/新建文件夹/wechatgame/client/assets/resources/scene-blueprints)
4. [cocos-import.md](e:/unity/新建文件夹/wechatgame/docs/cocos-import.md)

## Controller mapping
- `Boot` -> [BootSceneController.ts](e:/unity/新建文件夹/wechatgame/client/src/cocos/BootSceneController.ts)
- `MainMenu` -> [MainMenuController.ts](e:/unity/新建文件夹/wechatgame/client/src/cocos/MainMenuController.ts)
- `CharacterSelect` -> [CharacterSelectController.ts](e:/unity/新建文件夹/wechatgame/client/src/cocos/CharacterSelectController.ts)
- `Battle` -> [BattleSceneController.ts](e:/unity/新建文件夹/wechatgame/client/src/cocos/BattleSceneController.ts)
- `Result` -> [ResultSceneController.ts](e:/unity/新建文件夹/wechatgame/client/src/cocos/ResultSceneController.ts)

## Binding rule
- 所有 `Button` 事件都绑定到对应场景根节点
- 所有 `Label` 属性名都必须和 Controller 公共字段一致
- 节点命名优先使用施工单中的英文名，显示文本再写中文

## Current intent
- `creator-scene-workflow.md` 负责“在 Creator 里按什么顺序操作”
- `scene-construction-checklist.md` 负责“每个场景内部怎么搭”
- `scene-blueprints/*.json` 负责“最小结构长什么样”
- `src/cocos/*.ts` 负责“脚本期望绑定哪些节点和按钮”
