# Scene Construction Checklist

这份文档是给 `Cocos Creator` 里实际搭场景用的施工单。  
建议先把设计分辨率统一成 `1080 x 1920`，竖屏，`Fit Width` 开启，`Fit Height` 关闭。

## Shared Rules

### Root convention
- 每个场景只保留 1 个 `Canvas`
- `Canvas` 下建议固定 4 层：
- `BackgroundLayer`
- `ContentLayer`
- `OverlayLayer`
- `DebugLayer`

### Naming convention
- 节点名使用英文，首字母大写
- 组件绑定字段严格按控制器里的属性名
- 按钮节点名和文案分开：节点名英文，按钮显示文本中文

### Event convention
- 所有 `Button` 的 `Click Events` 都指向当前场景根节点
- 事件组件是对应的 `*Controller`
- Handler 名称严格按脚本公开方法填写

### Recommended fonts
- 标题字号：`56-72`
- 一级信息字号：`36-44`
- 常规正文字号：`28-34`
- 次级说明字号：`22-26`

## 1. Boot

### Goal
- 完成微信登录
- 拉取云存档
- 成功后自动进入主界面
- 失败时显示错误信息

### Root script
- 挂载脚本：[BootSceneController](e:/unity/新建文件夹/wechatgame/client/src/cocos/BootSceneController.ts)

### Node tree
```text
Boot
└─ Canvas
   ├─ BackgroundLayer
   │  └─ Background
   ├─ ContentLayer
   │  ├─ LogoPanel
   │  │  ├─ TitleLabel
   │  │  └─ SubtitleLabel
   │  └─ StatusPanel
   │     ├─ StatusLabel
   │     └─ DetailLabel
   └─ OverlayLayer
```

### Required bindings
- `StatusLabel` -> `statusLabel`
- `DetailLabel` -> `detailLabel`

### Suggested display text
- `TitleLabel`: `亡灵地牢`
- `SubtitleLabel`: `塔防 + 肉鸽 + 卡牌`
- `StatusLabel` 初始占位：`正在初始化…`
- `DetailLabel` 初始占位：`请稍候`

### Layout notes
- `LogoPanel` 放在屏幕上半区中间
- `StatusPanel` 放在屏幕中部偏下
- `DetailLabel` 开启自动换行，宽度建议 `760-860`

### Done check
- 进入场景后能看到状态变化
- 成功时自动跳转 `MainMenu`
- 断开云开发或登录异常时能看到错误文案

## 2. MainMenu

### Goal
- 展示局外摘要
- 提供 `开始战斗 / 仓库 / 商城 / 人物` 四个入口
- 中央说明区可根据顶部按钮切换说明文字

### Root script
- 挂载脚本：[MainMenuController](e:/unity/新建文件夹/wechatgame/client/src/cocos/MainMenuController.ts)

### Node tree
```text
MainMenu
└─ Canvas
   ├─ BackgroundLayer
   │  └─ Background
   ├─ ContentLayer
   │  ├─ TopBar
   │  │  ├─ GoldLabel
   │  │  ├─ ChestLabel
   │  │  └─ RosterLabel
   │  ├─ EntryRow
   │  │  ├─ WarehouseButton
   │  │  │  └─ Label
   │  │  ├─ ShopButton
   │  │  │  └─ Label
   │  │  └─ CharactersButton
   │  │     └─ Label
   │  ├─ CenterPanel
   │  │  ├─ PanelTitleLabel
   │  │  ├─ PanelContentLabel
   │  │  └─ StartBattleButton
   │  │     └─ Label
   │  └─ FooterLabel
   └─ OverlayLayer
```

### Required bindings
- `GoldLabel` -> `goldLabel`
- `ChestLabel` -> `chestLabel`
- `RosterLabel` -> `rosterLabel`
- `PanelTitleLabel` -> `panelTitleLabel`
- `PanelContentLabel` -> `panelContentLabel`
- `FooterLabel` -> `footerLabel`

### Button naming and handlers
- `WarehouseButton` -> `onWarehouseClicked`
- `ShopButton` -> `onShopClicked`
- `CharactersButton` -> `onCharactersClicked`
- `StartBattleButton` -> `onStartBattleClicked`

### Suggested button text
- `WarehouseButton/Label`: `仓库`
- `ShopButton/Label`: `商城`
- `CharactersButton/Label`: `人物`
- `StartBattleButton/Label`: `开始战斗`

### Suggested panel default text
- `PanelTitleLabel`: `开始战斗`
- `PanelContentLabel`：
```text
首章主题：亡灵地牢
战斗为 12 波章节制
第 4/8 波是精英
第 12 波是 Boss
```

### Layout notes
- `TopBar` 靠上，横向排列，左右留边 `60`
- `EntryRow` 放在顶部按钮带，3 个按钮等宽
- `CenterPanel` 占中部主要视觉区
- `StartBattleButton` 放在 `CenterPanel` 底部中央
- `FooterLabel` 放在最底部安全区上方

### Done check
- 进入场景后能显示金币、宝箱和已解锁角色
- 点击顶部三个入口，中央说明区会切换
- 点击 `开始战斗` 能进入 `CharacterSelect`

## 3. CharacterSelect

### Goal
- 展示 3 个首发远程角色
- 明确看到三者差异只来自攻击相关属性
- 进入战斗前完成选角

### Root script
- 挂载脚本：[CharacterSelectController](e:/unity/新建文件夹/wechatgame/client/src/cocos/CharacterSelectController.ts)

### Node tree
```text
CharacterSelect
└─ Canvas
   ├─ BackgroundLayer
   │  └─ Background
   ├─ ContentLayer
   │  ├─ HeaderLabel
   │  ├─ CharacterCardRow
   │  │  ├─ RangerButton
   │  │  │  └─ Label
   │  │  ├─ RunemageButton
   │  │  │  └─ Label
   │  │  └─ DemolitionistButton
   │  │     └─ Label
   │  ├─ SelectedLabel
   │  ├─ SummaryPanel
   │  │  └─ SummaryLabel
   │  ├─ DetailPanel
   │  │  └─ DetailLabel
   │  ├─ OwnedLabel
   │  ├─ FooterLabel
   │  └─ BottomActions
   │     ├─ BackButton
   │     │  └─ Label
   │     └─ StartBattleButton
   │        └─ Label
   └─ OverlayLayer
```

### Required bindings
- `SelectedLabel` -> `selectedLabel`
- `SummaryLabel` -> `summaryLabel`
- `DetailLabel` -> `detailLabel`
- `OwnedLabel` -> `ownedLabel`
- `FooterLabel` -> `footerLabel`

### Button naming and handlers
- `RangerButton` -> `selectRanger`
- `RunemageButton` -> `selectRunemage`
- `DemolitionistButton` -> `selectDemolitionist`
- `BackButton` -> `backToMenu`
- `StartBattleButton` -> `startBattle`

### Suggested button text
- `RangerButton/Label`: `游侠`
- `RunemageButton/Label`: `符文师`
- `DemolitionistButton/Label`: `爆破师`
- `BackButton/Label`: `返回`
- `StartBattleButton/Label`: `开始战斗`

### Suggested static label text
- `HeaderLabel`: `选择出战角色`

### Layout notes
- `CharacterCardRow` 放在上半区，三张卡横排
- `SummaryPanel` 和 `DetailPanel` 采用上下堆叠
- `OwnedLabel` 放在底部操作按钮上方
- `FooterLabel` 用于显示提示，例如“第 8 波后可选 1 张永久能力牌”

### Done check
- 默认选中 `游侠`
- 切换三个角色时，摘要区文案同步变化
- 点击 `开始战斗` 后进入 `Battle`

## 4. Battle

### Goal
- 跑通 12 波战斗主流程
- 上方展示战况，中部展示角色和车道信息，下方展示手牌、待取牌、能力牌与操作按钮
- 在拖卡 UI 未做完前，先用按钮代替释放逻辑

### Root script
- 挂载脚本：[BattleSceneController](e:/unity/新建文件夹/wechatgame/client/src/cocos/BattleSceneController.ts)

### Node tree
```text
Battle
└─ Canvas
   ├─ BackgroundLayer
   │  └─ Background
   ├─ ContentLayer
   │  ├─ TopHUD
   │  │  ├─ WaveLabel
   │  │  └─ StatusLabel
   │  ├─ Battlefield
   │  │  ├─ LaneDividerLeft
   │  │  ├─ LaneDividerRight
   │  │  ├─ EnemySpawnTop
   │  │  ├─ HeroAnchor
   │  │  └─ EnemyContainer
   │  ├─ MidPanel
   │  │  ├─ HeroLabel
   │  │  ├─ RewardLabel
   │  │  └─ LaneLabel
   │  ├─ HandPanel
   │  │  ├─ HandLabel
   │  │  ├─ PendingLabel
   │  │  ├─ AbilityLabel
   │  │  └─ TipLabel
   │  ├─ ActionRow
   │  │  ├─ SupportCardButton
   │  │  │  └─ Label
   │  │  ├─ LeftLaneButton
   │  │  │  └─ Label
   │  │  ├─ CenterLaneButton
   │  │  │  └─ Label
   │  │  ├─ RightLaneButton
   │  │  │  └─ Label
   │  │  └─ BackToMenuButton
   │  │     └─ Label
   │  └─ AbilityRow
   │     ├─ AbilityButton1
   │     │  └─ Label
   │     ├─ AbilityButton2
   │     │  └─ Label
   │     ├─ AbilityButton3
   │     │  └─ Label
   │     ├─ AbilityButton4
   │     │  └─ Label
   │     └─ AbilityButton5
   │        └─ Label
   └─ OverlayLayer
```

### Required bindings
- `WaveLabel` -> `waveLabel`
- `StatusLabel` -> `statusLabel`
- `HeroLabel` -> `heroLabel`
- `RewardLabel` -> `rewardLabel`
- `HandLabel` -> `handLabel`
- `PendingLabel` -> `pendingLabel`
- `LaneLabel` -> `laneLabel`
- `AbilityLabel` -> `abilityLabel`
- `TipLabel` -> `tipLabel`

### Button naming and handlers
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

### Suggested button text
- `SupportCardButton/Label`: `辅助牌`
- `LeftLaneButton/Label`: `左车道攻击牌`
- `CenterLaneButton/Label`: `中车道攻击牌`
- `RightLaneButton/Label`: `右车道攻击牌`
- `AbilityButton1~5/Label`: 默认先写 `能力1` 到 `能力5`
- `BackToMenuButton/Label`: `返回主界面`

### Layout notes
- `TopHUD` 固定顶部
- `Battlefield` 占上半区约 `48%-55%` 高度
- `HeroAnchor` 放在 `Battlefield` 底边中央
- `MidPanel` 放在战场和手牌区之间
- `HandPanel` 放在下半区，建议左宽右窄分栏
- `ActionRow` 在 `HandPanel` 下方
- `AbilityRow` 放在最底部或 `ActionRow` 上方，默认可隐藏；只有第 8 波后显示

### Temporary interaction rule
- 真正拖卡 UI 完成前，用 `ActionRow` 的 4 个按钮代替出牌
- 真正五选一 UI 完成前，用 `AbilityButton1~5` 代替能力牌选择

### Done check
- 进入战斗后能持续刷新波次、状态、角色信息、手牌信息
- 清完一波后能自动进入下一波
- 第 8 波后会显示五选一提示
- 战斗胜负后自动进入 `Result`

## 5. Result

### Goal
- 展示战斗结算
- 告知本局金币和宝箱结果
- 返回主界面

### Root script
- 挂载脚本：[ResultSceneController](e:/unity/新建文件夹/wechatgame/client/src/cocos/ResultSceneController.ts)

### Node tree
```text
Result
└─ Canvas
   ├─ BackgroundLayer
   │  └─ Background
   ├─ ContentLayer
   │  ├─ ResultPanel
   │  │  ├─ ResultLabel
   │  │  ├─ WaveLabel
   │  │  ├─ GoldLabel
   │  │  ├─ ChestLabel
   │  │  └─ TipLabel
   │  └─ BackButton
   │     └─ Label
   └─ OverlayLayer
```

### Required bindings
- `ResultLabel` -> `resultLabel`
- `GoldLabel` -> `goldLabel`
- `WaveLabel` -> `waveLabel`
- `ChestLabel` -> `chestLabel`
- `TipLabel` -> `tipLabel`

### Button naming and handlers
- `BackButton` -> `backToMenu`

### Suggested button text
- `BackButton/Label`: `返回主界面`

### Suggested static style
- 胜利时 `ResultLabel` 使用偏亮色
- 失败时 `ResultLabel` 使用偏灰红色
- `ResultPanel` 放屏幕中央，采用卡片式布局

### Done check
- 能正确显示胜负
- 能正确显示本局金币
- 能正确显示木箱/银箱/金箱数量
- 点击按钮后回到 `MainMenu`

## Recommended Build Order
1. 先建 5 个空场景和 `Canvas`
2. 给每个场景根节点挂对应 `Controller`
3. 先把所有 `Label` 绑定完成
4. 再把所有 `Button` 事件绑定完成
5. 最后再处理背景图、按钮皮肤、Prefab、美术资源

## Minimum Acceptance
- 5 个场景都能进入
- 主界面和选人界面文案刷新正常
- 战斗界面信息会动态更新
- Result 能拿到战斗结果
- 全流程能在 Creator 预览里从 `Boot -> MainMenu -> CharacterSelect -> Battle -> Result`
