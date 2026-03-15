import { _decorator, Component, Label } from "cc";
import type {
  AttackType,
  BattleSnapshot,
  CardDefinition,
  CardTargetType,
  ChestDrop
} from "../core/types.js";
import { appContext } from "../services/app-context.js";

const { ccclass, property } = _decorator;

@ccclass("BattleSceneController")
export class BattleSceneController extends Component {
  @property(Label)
  waveLabel: Label | null = null;

  @property(Label)
  statusLabel: Label | null = null;

  @property(Label)
  heroLabel: Label | null = null;

  @property(Label)
  rewardLabel: Label | null = null;

  @property(Label)
  handLabel: Label | null = null;

  @property(Label)
  pendingLabel: Label | null = null;

  @property(Label)
  laneLabel: Label | null = null;

  @property(Label)
  abilityLabel: Label | null = null;

  @property(Label)
  tipLabel: Label | null = null;

  private snapshot: BattleSnapshot | null = null;
  private autoAdvanceTimer = 0;
  private resultCommitted = false;

  start(): void {
    if (!appContext.battleService.hasActiveRun()) {
      appContext.battleService.startRun(appContext.sceneState.getSelectedCharacterId());
    }

    this.snapshot = appContext.battleService.getSnapshotOrNull();
    this.refreshView(this.snapshot);
  }

  update(deltaTime: number): void {
    if (this.resultCommitted) {
      return;
    }

    const currentSnapshot = appContext.battleService.getSnapshotOrNull();
    if (!currentSnapshot) {
      this.setTip("当前没有进行中的战斗。");
      return;
    }

    let nextSnapshot = currentSnapshot;
    if (currentSnapshot.status === "running") {
      this.autoAdvanceTimer = 0;
      nextSnapshot = appContext.battleService.advance(deltaTime);
    } else if (currentSnapshot.status === "awaiting_wave_finish") {
      this.autoAdvanceTimer += deltaTime;
      if (this.autoAdvanceTimer >= 0.6) {
        this.autoAdvanceTimer = 0;
        nextSnapshot = appContext.battleService.finishWave();
      }
    }

    this.snapshot = nextSnapshot;
    this.refreshView(nextSnapshot);

    if (nextSnapshot.status === "victory" || nextSnapshot.status === "defeat") {
      this.finishBattle(nextSnapshot);
    }
  }

  onAimStart(): void {
    appContext.battleService.setAimSlowdown(true);
  }

  onAimEnd(): void {
    appContext.battleService.setAimSlowdown(false);
  }

  playFirstSupportCard(): void {
    this.playFirstCard((card) => card.category === "support_skill");
  }

  playFirstAttackCardOnLeftLane(): void {
    this.playFirstAttackCard(0);
  }

  playFirstAttackCardOnCenterLane(): void {
    this.playFirstAttackCard(1);
  }

  playFirstAttackCardOnRightLane(): void {
    this.playFirstAttackCard(2);
  }

  chooseAbility1(): void {
    this.chooseAbilityAt(0);
  }

  chooseAbility2(): void {
    this.chooseAbilityAt(1);
  }

  chooseAbility3(): void {
    this.chooseAbilityAt(2);
  }

  chooseAbility4(): void {
    this.chooseAbilityAt(3);
  }

  chooseAbility5(): void {
    this.chooseAbilityAt(4);
  }

  backToMenu(): void {
    if (this.resultCommitted) {
      return;
    }

    this.resultCommitted = true;
    appContext.battleService.finishRun();
    void appContext.battleService.flushProfile().finally(() => {
      appContext.sceneFlow.enterMainMenu();
    });
  }

  private refreshView(snapshot: BattleSnapshot | null): void {
    if (!snapshot) {
      return;
    }

    const wave = appContext.database.waves.find((entry) => entry.index === snapshot.runState.currentWaveIndex);
    if (this.waveLabel) {
      this.waveLabel.string = `第 ${snapshot.runState.currentWaveIndex} / ${appContext.database.waves.length} 波 · ${this.describeWaveKind(wave?.kind ?? "normal")}`;
    }

    if (this.statusLabel) {
      this.statusLabel.string = this.describeStatus(snapshot);
    }

    if (this.heroLabel) {
      const definition = snapshot.character.definition;
      this.heroLabel.string = [
        `${definition.name} · ${this.describeAttack(definition.attackType)}`,
        `生命 ${Math.ceil(snapshot.character.hp)} / ${Math.ceil(snapshot.character.maxHp)}`,
        `攻击 ${definition.attackPower} · 间隔 ${definition.attackInterval.toFixed(1)} 秒 · 射程 ${definition.attackRange}`,
        `当前增益 ${snapshot.character.buffs.length} 层`
      ].join("\n");
    }

    if (this.rewardLabel) {
      const reward = snapshot.runState.rewards;
      this.rewardLabel.string =
        `本局金币 ${reward.gold}\n` +
        `本局宝箱 ${this.describeChestDrops(reward.chests)}`;
    }

    if (this.handLabel) {
      this.handLabel.string = [
        `手牌 ${snapshot.runState.hand.length}/${8 + appContext.profileService.getProfile().handCapacityBonus}`,
        ...snapshot.runState.hand.map(
          (entry, index) => `${index + 1}. ${this.getCardDefinition(entry.definitionId)?.name ?? entry.definitionId}`
        )
      ].join("\n");
    }

    if (this.pendingLabel) {
      const lines = snapshot.runState.pendingQueue.map(
        (entry, index) => `${index + 1}. ${this.getCardDefinition(entry.definitionId)?.name ?? entry.definitionId}`
      );
      this.pendingLabel.string = lines.length > 0 ? `待取队列 ${lines.length}\n${lines.join("\n")}` : "待取队列 0";
    }

    if (this.laneLabel) {
      this.laneLabel.string = [0, 1, 2]
        .map((lane) => this.describeLane(snapshot, lane as 0 | 1 | 2))
        .join("\n");
    }

    if (this.abilityLabel) {
      if (snapshot.runState.pendingAbilityChoice) {
        this.abilityLabel.string = [
          "第 8 波奖励：5 选 1",
          ...snapshot.runState.pendingAbilityChoice.choices.map(
            (entry, index) => `${index + 1}. ${entry.name} - ${entry.description}`
          )
        ].join("\n");
      } else {
        const abilityNames = snapshot.runState.activeAbilityIds
          .map((id) => this.getCardDefinition(id)?.name ?? id)
          .join("、");
        this.abilityLabel.string = `已选永久能力：${abilityNames || "暂无"}`;
      }
    }

    if (snapshot.status === "awaiting_ability_choice") {
      this.setTip("把按钮绑定到 chooseAbility1 ~ chooseAbility5，即可在 Creator 里完成五选一。");
    } else {
      this.setTip("拖卡 UI 完成前，可先把按钮绑定到 playFirstSupportCard 和 3 个车道攻击方法。");
    }
  }

  private finishBattle(snapshot: BattleSnapshot): void {
    if (this.resultCommitted) {
      return;
    }

    this.resultCommitted = true;
    const finalSnapshot = appContext.battleService.finishRun();
    const payload = {
      victory: snapshot.status === "victory",
      gold: finalSnapshot.runState.rewards.gold,
      waveIndex: finalSnapshot.runState.currentWaveIndex,
      chests: finalSnapshot.runState.rewards.chests
    };

    void appContext.battleService.flushProfile().finally(() => {
      appContext.sceneFlow.enterResult(payload);
    });
  }

  private playFirstCard(predicate: (card: CardDefinition) => boolean): void {
    const snapshot = this.snapshot ?? appContext.battleService.getSnapshotOrNull();
    if (!snapshot) {
      return;
    }

    const instance = snapshot.runState.hand.find((entry) => {
      const definition = this.getCardDefinition(entry.definitionId);
      return definition ? predicate(definition) : false;
    });

    if (!instance) {
      this.setTip("当前手牌里没有符合条件的卡牌。");
      return;
    }

    this.snapshot = appContext.battleService.playCard(instance.instanceId);
    this.refreshView(this.snapshot);
  }

  private playFirstAttackCard(lane: 0 | 1 | 2): void {
    const snapshot = this.snapshot ?? appContext.battleService.getSnapshotOrNull();
    if (!snapshot) {
      return;
    }

    const instance = snapshot.runState.hand.find((entry) => {
      const definition = this.getCardDefinition(entry.definitionId);
      return definition?.category === "attack_skill";
    });

    if (!instance) {
      this.setTip("当前没有攻击牌。");
      return;
    }

    const definition = this.getCardDefinition(instance.definitionId);
    if (!definition) {
      return;
    }

    const target = this.resolveCardTarget(snapshot, definition.targetType, lane);
    if (definition.targetType === "enemy" && !target.enemyId) {
      this.setTip(`第 ${lane + 1} 车道当前没有可指定的敌人。`);
      return;
    }

    this.snapshot = appContext.battleService.playCard(instance.instanceId, target);
    this.refreshView(this.snapshot);
  }

  private chooseAbilityAt(index: number): void {
    const snapshot = this.snapshot ?? appContext.battleService.getSnapshotOrNull();
    const card = snapshot?.runState.pendingAbilityChoice?.choices[index];
    if (!card) {
      this.setTip("当前没有可选的能力牌。");
      return;
    }

    this.snapshot = appContext.battleService.chooseAbility(card.id);
    this.refreshView(this.snapshot);
  }

  private resolveCardTarget(
    snapshot: BattleSnapshot,
    targetType: CardTargetType,
    lane: 0 | 1 | 2
  ): { enemyId?: string; lane?: 0 | 1 | 2 } {
    if (targetType === "lane") {
      return { lane };
    }

    if (targetType === "enemy") {
      const enemy = snapshot.enemies
        .filter((entry) => !entry.isDead && entry.lane === lane)
        .sort((left, right) => left.y - right.y)[0];
      return enemy ? { enemyId: enemy.runtimeId, lane } : {};
    }

    return {};
  }

  private describeWaveKind(kind: string): string {
    if (kind === "elite") {
      return "精英";
    }
    if (kind === "boss") {
      return "Boss";
    }
    return "普通";
  }

  private describeStatus(snapshot: BattleSnapshot): string {
    if (snapshot.status === "running") {
      return snapshot.runState.timeScale < 1 ? "瞄准减速中" : "战斗中";
    }
    if (snapshot.status === "awaiting_wave_finish") {
      return "本波清空，准备进入下一波…";
    }
    if (snapshot.status === "awaiting_ability_choice") {
      return "请选择 1 张永久能力牌";
    }
    if (snapshot.status === "victory") {
      return "战斗胜利";
    }
    if (snapshot.status === "defeat") {
      return "战斗失败";
    }
    return "空闲";
  }

  private describeLane(snapshot: BattleSnapshot, lane: 0 | 1 | 2): string {
    const laneEnemies = snapshot.enemies
      .filter((entry) => !entry.isDead && entry.lane === lane)
      .sort((left, right) => left.y - right.y);
    const front = laneEnemies[0];

    return `车道 ${lane + 1}：${laneEnemies.length} 个敌人${front ? `，最近目标 ${front.definition.name}（y=${front.y.toFixed(1)}）` : ""}`;
  }

  private describeChestDrops(chests: ChestDrop[]): string {
    const counts = {
      wood: 0,
      silver: 0,
      gold: 0
    };

    for (const chest of chests) {
      counts[chest.rarity] += chest.count;
    }

    return `木箱 ${counts.wood} / 银箱 ${counts.silver} / 金箱 ${counts.gold}`;
  }

  private describeAttack(attackType: AttackType): string {
    if (attackType === "single") {
      return "单体连射";
    }
    if (attackType === "pierce") {
      return "直线穿透";
    }
    return "范围爆炸";
  }

  private getCardDefinition(cardId: string): CardDefinition | undefined {
    return [
      ...appContext.database.supportCards,
      ...appContext.database.attackCards,
      ...appContext.database.abilityCards
    ].find((entry) => entry.id === cardId);
  }

  private setTip(message: string): void {
    if (this.tipLabel) {
      this.tipLabel.string = message;
    }
  }
}
