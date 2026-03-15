import { _decorator, Component, Label } from "cc";
import type { ChestDrop } from "../core/types.js";
import { appContext } from "../services/app-context.js";

const { ccclass, property } = _decorator;

@ccclass("ResultSceneController")
export class ResultSceneController extends Component {
  @property(Label)
  resultLabel: Label | null = null;

  @property(Label)
  goldLabel: Label | null = null;

  @property(Label)
  waveLabel: Label | null = null;

  @property(Label)
  chestLabel: Label | null = null;

  @property(Label)
  tipLabel: Label | null = null;

  start(): void {
    const result = appContext.sceneState.consumeBattleResult();
    this.showResult(
      result?.victory ?? false,
      result?.gold ?? 0,
      result?.waveIndex ?? 0,
      result?.chests ?? []
    );
  }

  showResult(victory: boolean, gold: number, waveIndex = 0, chests: ChestDrop[] = []): void {
    if (this.resultLabel) {
      this.resultLabel.string = victory ? "战斗胜利" : "战斗失败";
    }
    if (this.goldLabel) {
      this.goldLabel.string = `本局金币 ${gold}`;
    }
    if (this.waveLabel) {
      this.waveLabel.string = `结束波次 ${waveIndex}`;
    }
    if (this.chestLabel) {
      const summary = {
        wood: 0,
        silver: 0,
        gold: 0
      };
      for (const chest of chests) {
        summary[chest.rarity] += chest.count;
      }
      this.chestLabel.string = `本局宝箱 木箱 ${summary.wood} / 银箱 ${summary.silver} / 金箱 ${summary.gold}`;
    }
    if (this.tipLabel) {
      const profile = appContext.profileService.getProfile();
      this.tipLabel.string = `当前总金币 ${profile.gold}。已结算奖励会在返回主界面后保留在局外存档中。`;
    }
  }

  backToMenu(): void {
    appContext.sceneFlow.enterMainMenu();
  }
}
