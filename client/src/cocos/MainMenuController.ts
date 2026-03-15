import { _decorator, Component, Label } from "cc";
import type { AttackType } from "../core/types.js";
import { appContext } from "../services/app-context.js";

const { ccclass, property } = _decorator;

@ccclass("MainMenuController")
export class MainMenuController extends Component {
  @property(Label)
  goldLabel: Label | null = null;

  @property(Label)
  chestLabel: Label | null = null;

  @property(Label)
  rosterLabel: Label | null = null;

  @property(Label)
  panelTitleLabel: Label | null = null;

  @property(Label)
  panelContentLabel: Label | null = null;

  @property(Label)
  footerLabel: Label | null = null;

  onEnable(): void {
    const profile = appContext.profileService.getProfile();
    const unlocked = appContext.database.characters.filter((entry) =>
      profile.ownedCharacters.includes(entry.id)
    );

    if (this.goldLabel) {
      this.goldLabel.string = `金币 ${profile.gold}`;
    }
    if (this.chestLabel) {
      this.chestLabel.string =
        `宝箱 木箱 ${profile.ownedChests.wood} / 银箱 ${profile.ownedChests.silver} / 金箱 ${profile.ownedChests.gold}`;
    }
    if (this.rosterLabel) {
      this.rosterLabel.string = `已解锁角色 ${unlocked.length}/3：${unlocked.map((entry) => entry.name).join("、")}`;
    }
    if (this.footerLabel) {
      this.footerLabel.string = "首版只开放战斗核心包；仓库、商城、人物页先做展示入口。";
    }

    this.showOverviewPanel();
  }

  onStartBattleClicked(): void {
    appContext.sceneFlow.enterCharacterSelect();
  }

  onWarehouseClicked(): void {
    const profile = appContext.profileService.getProfile();
    this.setPanel(
      "仓库",
      [
        `当前仓库上限：${profile.inventoryCapacity} 格`,
        `木箱：${profile.ownedChests.wood}`,
        `银箱：${profile.ownedChests.silver}`,
        `金箱：${profile.ownedChests.gold}`,
        "首版仅记录宝箱与碎片，不开放开箱与合成功能。"
      ].join("\n")
    );
  }

  onShopClicked(): void {
    this.setPanel(
      "商城",
      [
        "首版商城为占位入口。",
        "后续会接入抽卡券、付费宝箱、经验卷与扩容位。",
        "当前版本不接支付，也不开放抽卡。"
      ].join("\n")
    );
  }

  onCharactersClicked(): void {
    const description = appContext.database.characters
      .map(
        (entry) =>
          `${entry.name}：${this.describeAttack(entry.attackType)}，攻击 ${entry.attackPower}，间隔 ${entry.attackInterval.toFixed(1)} 秒，射程 ${entry.attackRange}`
      )
      .join("\n");

    this.setPanel(
      "人物",
      [
        "3 名首发角色生命与防御完全一致。",
        "差异只来自攻击力、攻击类型、攻击间隔、攻击范围。",
        description
      ].join("\n")
    );
  }

  private showOverviewPanel(): void {
    this.setPanel(
      "开始战斗",
      [
        "首章主题：亡灵地牢",
        "战斗为 12 波章节制，第 4/8 波是精英，第 12 波是 Boss。",
        "掉牌留存、拖卡减速、Boss 后五选一永久能力都已经进入首版。"
      ].join("\n")
    );
  }

  private setPanel(title: string, content: string): void {
    if (this.panelTitleLabel) {
      this.panelTitleLabel.string = title;
    }
    if (this.panelContentLabel) {
      this.panelContentLabel.string = content;
    }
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
}
