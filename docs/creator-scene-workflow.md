# Creator Scene Workflow

这份文档不是结构说明，而是“你在 `Cocos Creator` 里实际要按什么顺序点”的施工流程。  
目标是让你从打开项目开始，一步一步把 `Boot -> MainMenu -> CharacterSelect -> Battle -> Result` 五个场景搭出来。

## 0. 开始前

### 先确认这些文件已经在项目里
- [client](e:/unity/新建文件夹/wechatgame/client)
- [scene-construction-checklist.md](e:/unity/新建文件夹/wechatgame/docs/scene-construction-checklist.md)
- [scene-bindings.md](e:/unity/新建文件夹/wechatgame/docs/scene-bindings.md)
- [scene-blueprints](e:/unity/新建文件夹/wechatgame/client/assets/resources/scene-blueprints)

### 先执行一次同步
在工作区根目录运行：

```powershell
npm.cmd --prefix client run sync:cocos
```

这一步是为了确保 `assets/scripts/runtime/` 和 `assets/resources/` 都是最新的。

## 1. 打开项目

### 操作顺序
1. 打开 `Cocos Creator`
2. 选择 `打开项目`
3. 指向 [client](e:/unity/新建文件夹/wechatgame/client)
4. 等 Creator 完成首次导入、生成 `.meta`

### 完成判定
- `Assets` 面板里能看到：
- `assets/scripts/runtime`
- `assets/resources/config`
- `assets/resources/scene-blueprints`

## 2. 建目录

### 建议在 `assets/` 下手动创建这些文件夹
1. `assets/scenes`
2. `assets/prefabs`
3. `assets/prefabs/ui`
4. `assets/prefabs/battle`
5. `assets/sprites`
6. `assets/sprites/ui`
7. `assets/materials`

### 这一阶段不要做的事
- 不要先做复杂 Prefab
- 不要先接动画
- 不要先做粒子

先把 5 个场景和绑定跑通。

## 3. 统一分辨率和场景命名

### 每个场景统一要求
- 设计分辨率：`1080 x 1920`
- 方向：竖屏
- 主 `Canvas` 只保留一个
- 场景名必须严格使用：
- `Boot`
- `MainMenu`
- `CharacterSelect`
- `Battle`
- `Result`

### 推荐创建顺序
1. `Boot`
2. `MainMenu`
3. `CharacterSelect`
4. `Battle`
5. `Result`

原因很简单：这正好对应启动流程，边搭边跑最省事。

## 4. 创建 Boot

### 操作顺序
1. 在 `assets/scenes` 新建场景，命名为 `Boot`
2. 打开 `Boot.scene`
3. 删除默认无用节点，只保留 1 个 `Canvas`
4. 在 `Canvas` 下创建：
- `BackgroundLayer`
- `ContentLayer`
- `OverlayLayer`
5. 在 `ContentLayer` 下创建：
- `LogoPanel`
- `StatusPanel`
6. 在 `LogoPanel` 下创建 2 个 `Label`
- `TitleLabel`
- `SubtitleLabel`
7. 在 `StatusPanel` 下创建 2 个 `Label`
- `StatusLabel`
- `DetailLabel`
8. 选中场景根节点或单独新建一个 `BootRoot`
9. 挂载 [BootSceneController.ts](e:/unity/新建文件夹/wechatgame/client/assets/scripts/runtime/cocos/BootSceneController.ts)
10. 把：
- `StatusLabel` 拖到 `statusLabel`
- `DetailLabel` 拖到 `detailLabel`
11. 填文案占位：
- `TitleLabel` = `亡灵地牢`
- `SubtitleLabel` = `塔防 + 肉鸽 + 卡牌`
- `StatusLabel` = `正在初始化…`
- `DetailLabel` = `请稍候`
12. 保存场景

### 完成后立即自测
1. 把 `Boot` 设为当前预览场景
2. 点击预览
3. 看是否会自动跳转到 `MainMenu`

### 当前阶段如果跳不过去
没关系，因为 `MainMenu` 还没建完。先继续下一步。

## 5. 创建 MainMenu

### 操作顺序
1. 新建场景 `MainMenu`
2. 保留 1 个 `Canvas`
3. 在 `Canvas` 下创建：
- `BackgroundLayer`
- `ContentLayer`
- `OverlayLayer`
4. 在 `ContentLayer` 下创建：
- `TopBar`
- `EntryRow`
- `CenterPanel`
- `FooterLabel`
5. 在 `TopBar` 下创建：
- `GoldLabel`
- `ChestLabel`
- `RosterLabel`
6. 在 `EntryRow` 下创建 3 个按钮：
- `WarehouseButton`
- `ShopButton`
- `CharactersButton`
7. 在 `CenterPanel` 下创建：
- `PanelTitleLabel`
- `PanelContentLabel`
- `StartBattleButton`
8. 给按钮的 `Label` 子节点填字：
- `WarehouseButton` = `仓库`
- `ShopButton` = `商城`
- `CharactersButton` = `人物`
- `StartBattleButton` = `开始战斗`
9. 挂载 [MainMenuController.ts](e:/unity/新建文件夹/wechatgame/client/assets/scripts/runtime/cocos/MainMenuController.ts)
10. 绑定 `Label`
- `GoldLabel` -> `goldLabel`
- `ChestLabel` -> `chestLabel`
- `RosterLabel` -> `rosterLabel`
- `PanelTitleLabel` -> `panelTitleLabel`
- `PanelContentLabel` -> `panelContentLabel`
- `FooterLabel` -> `footerLabel`
11. 绑定按钮点击事件
- `WarehouseButton` -> `onWarehouseClicked`
- `ShopButton` -> `onShopClicked`
- `CharactersButton` -> `onCharactersClicked`
- `StartBattleButton` -> `onStartBattleClicked`
12. 保存场景

### 完成后自测
1. 直接打开 `MainMenu.scene`
2. 预览
3. 点击 `仓库 / 商城 / 人物`
4. 看中央说明区是否切换

## 6. 创建 CharacterSelect

### 操作顺序
1. 新建场景 `CharacterSelect`
2. 保留 1 个 `Canvas`
3. 在 `Canvas` 下创建：
- `BackgroundLayer`
- `ContentLayer`
- `OverlayLayer`
4. 在 `ContentLayer` 下创建：
- `HeaderLabel`
- `CharacterCardRow`
- `SelectedLabel`
- `SummaryPanel`
- `DetailPanel`
- `OwnedLabel`
- `FooterLabel`
- `BottomActions`
5. 在 `CharacterCardRow` 下创建 3 个按钮：
- `RangerButton`
- `RunemageButton`
- `DemolitionistButton`
6. 给 3 个按钮填字：
- `RangerButton` = `游侠`
- `RunemageButton` = `符文师`
- `DemolitionistButton` = `爆破师`
7. 在 `SummaryPanel` 下创建 `SummaryLabel`
8. 在 `DetailPanel` 下创建 `DetailLabel`
9. 在 `BottomActions` 下创建：
- `BackButton`
- `StartBattleButton`
10. 按钮文字：
- `BackButton` = `返回`
- `StartBattleButton` = `开始战斗`
11. `HeaderLabel` 文案：`选择出战角色`
12. 挂载 [CharacterSelectController.ts](e:/unity/新建文件夹/wechatgame/client/assets/scripts/runtime/cocos/CharacterSelectController.ts)
13. 绑定 `Label`
- `SelectedLabel` -> `selectedLabel`
- `SummaryLabel` -> `summaryLabel`
- `DetailLabel` -> `detailLabel`
- `OwnedLabel` -> `ownedLabel`
- `FooterLabel` -> `footerLabel`
14. 绑定按钮事件
- `RangerButton` -> `selectRanger`
- `RunemageButton` -> `selectRunemage`
- `DemolitionistButton` -> `selectDemolitionist`
- `BackButton` -> `backToMenu`
- `StartBattleButton` -> `startBattle`
15. 保存场景

### 完成后自测
1. 预览 `CharacterSelect`
2. 点 3 个角色按钮
3. 看角色摘要和详情是否切换
4. 点 `开始战斗` 是否能跳去 `Battle`

## 7. 创建 Battle

### 这是最复杂的场景，按顺序做

### 第一步：先搭静态骨架
1. 新建场景 `Battle`
2. 保留 1 个 `Canvas`
3. 在 `Canvas` 下创建：
- `BackgroundLayer`
- `ContentLayer`
- `OverlayLayer`
4. 在 `ContentLayer` 下创建：
- `TopHUD`
- `Battlefield`
- `MidPanel`
- `HandPanel`
- `ActionRow`
- `AbilityRow`

### 第二步：搭 TopHUD
在 `TopHUD` 下创建：
- `WaveLabel`
- `StatusLabel`

### 第三步：搭 Battlefield
在 `Battlefield` 下创建：
- `LaneDividerLeft`
- `LaneDividerRight`
- `EnemySpawnTop`
- `HeroAnchor`
- `EnemyContainer`

当前阶段这些节点都可以只是空节点或纯色占位。

### 第四步：搭 MidPanel
在 `MidPanel` 下创建：
- `HeroLabel`
- `RewardLabel`
- `LaneLabel`

### 第五步：搭 HandPanel
在 `HandPanel` 下创建：
- `HandLabel`
- `PendingLabel`
- `AbilityLabel`
- `TipLabel`

### 第六步：搭 ActionRow
在 `ActionRow` 下创建按钮：
- `SupportCardButton`
- `LeftLaneButton`
- `CenterLaneButton`
- `RightLaneButton`
- `BackToMenuButton`

按钮文字：
- `SupportCardButton` = `辅助牌`
- `LeftLaneButton` = `左车道攻击牌`
- `CenterLaneButton` = `中车道攻击牌`
- `RightLaneButton` = `右车道攻击牌`
- `BackToMenuButton` = `返回主界面`

### 第七步：搭 AbilityRow
在 `AbilityRow` 下创建按钮：
- `AbilityButton1`
- `AbilityButton2`
- `AbilityButton3`
- `AbilityButton4`
- `AbilityButton5`

按钮文字先写：
- `能力1`
- `能力2`
- `能力3`
- `能力4`
- `能力5`

### 第八步：挂脚本
挂载 [BattleSceneController.ts](e:/unity/新建文件夹/wechatgame/client/assets/scripts/runtime/cocos/BattleSceneController.ts)

### 第九步：绑定 Label
- `WaveLabel` -> `waveLabel`
- `StatusLabel` -> `statusLabel`
- `HeroLabel` -> `heroLabel`
- `RewardLabel` -> `rewardLabel`
- `HandLabel` -> `handLabel`
- `PendingLabel` -> `pendingLabel`
- `LaneLabel` -> `laneLabel`
- `AbilityLabel` -> `abilityLabel`
- `TipLabel` -> `tipLabel`

### 第十步：绑定按钮事件
- `SupportCardButton` -> `playFirstSupportCard`
- `LeftLaneButton` -> `playFirstAttackCardOnLeftLane`
- `CenterLaneButton` -> `playFirstAttackCardOnCenterLane`
- `RightLaneButton` -> `playFirstAttackCardOnRightLane`
- `AbilityButton1` -> `chooseAbility1`
- `AbilityButton2` -> `chooseAbility2`
- `AbilityButton3` -> `chooseAbility3`
- `AbilityButton4` -> `chooseAbility4`
- `AbilityButton5` -> `chooseAbility5`
- `BackToMenuButton` -> `backToMenu`

### 第十一步：初始显示建议
- `AbilityRow` 初始可见
- 但视觉上可以先放在最底部
- `Battlefield` 占屏幕上半区
- `HandPanel + ActionRow + AbilityRow` 占下半区

### 完成后自测
1. 从 `CharacterSelect` 进入 `Battle`
2. 看 `WaveLabel`、`StatusLabel`、`HeroLabel` 是否会变化
3. 点 `辅助牌` 和 3 个车道攻击按钮，看文字是否刷新
4. 清波后是否推进
5. 第 8 波后是否出现能力说明

## 8. 创建 Result

### 操作顺序
1. 新建场景 `Result`
2. 保留 1 个 `Canvas`
3. 在 `Canvas` 下创建：
- `BackgroundLayer`
- `ContentLayer`
- `OverlayLayer`
4. 在 `ContentLayer` 下创建：
- `ResultPanel`
- `BackButton`
5. 在 `ResultPanel` 下创建：
- `ResultLabel`
- `WaveLabel`
- `GoldLabel`
- `ChestLabel`
- `TipLabel`
6. `BackButton` 文案：`返回主界面`
7. 挂载 [ResultSceneController.ts](e:/unity/新建文件夹/wechatgame/client/assets/scripts/runtime/cocos/ResultSceneController.ts)
8. 绑定 `Label`
- `ResultLabel` -> `resultLabel`
- `GoldLabel` -> `goldLabel`
- `WaveLabel` -> `waveLabel`
- `ChestLabel` -> `chestLabel`
- `TipLabel` -> `tipLabel`
9. 绑定按钮
- `BackButton` -> `backToMenu`
10. 保存场景

### 完成后自测
1. 打一局进入结算
2. 看胜负、金币、宝箱是否显示
3. 点返回是否回主界面

## 9. 把五个场景串起来测

### 实际测试顺序
1. 从 `Boot` 开始预览
2. 自动进入 `MainMenu`
3. 手动点 `开始战斗`
4. 进入 `CharacterSelect`
5. 选择任意角色
6. 进入 `Battle`
7. 打到结束
8. 进入 `Result`
9. 返回 `MainMenu`

### 通过标准
- 场景切换不报错
- 所有脚本引用节点都不为空
- 所有按钮事件都能触发
- 战斗能跑完一个完整闭环

## 10. 最后再补美术

场景流程跑通前，不要先做这几件事：
- 不要先切特效
- 不要先切复杂动画
- 不要先做卡牌拖拽视觉
- 不要先做怪物 Prefab

先把 5 个场景跑通。  
跑通后，再开始替换：
- 背景图
- 按钮皮肤
- 人物立绘
- 怪物占位图
- 卡牌 UI
