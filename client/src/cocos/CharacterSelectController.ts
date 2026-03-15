import { _decorator, Component, Label } from "cc";
import type { AttackType } from "../core/types.js";
import { appContext } from "../services/app-context.js";

const { ccclass, property } = _decorator;

@ccclass("CharacterSelectController")
export class CharacterSelectController extends Component {
  @property(Label)
  selectedLabel: Label | null = null;

  @property(Label)
  summaryLabel: Label | null = null;

  @property(Label)
  detailLabel: Label | null = null;

  @property(Label)
  ownedLabel: Label | null = null;

  @property(Label)
  footerLabel: Label | null = null;

  private selectedCharacterId = "ranger";

  start(): void {
    this.selectedCharacterId = appContext.sceneState.getSelectedCharacterId();
    this.refreshLabel();
  }

  selectCharacter(characterId: string): void {
    const profile = appContext.profileService.getProfile();
    if (!profile.ownedCharacters.includes(characterId)) {
      this.setFooter("该角色尚未解锁。");
      return;
    }

    this.selectedCharacterId = characterId;
    appContext.sceneState.setSelectedCharacterId(characterId);
    this.refreshLabel();
  }

  selectRanger(): void {
    this.selectCharacter("ranger");
  }

  selectRunemage(): void {
    this.selectCharacter("runemage");
  }

  selectDemolitionist(): void {
    this.selectCharacter("demolitionist");
  }

  startBattle(): void {
    appContext.sceneState.setSelectedCharacterId(this.selectedCharacterId);
    appContext.battleService.startRun(this.selectedCharacterId);
    appContext.sceneFlow.enterBattle(this.selectedCharacterId);
  }

  backToMenu(): void {
    appContext.sceneFlow.enterMainMenu();
  }

  private refreshLabel(): void {
    const definition = appContext.database.characters.find(
      (entry) => entry.id === this.selectedCharacterId
    );
    const profile = appContext.profileService.getProfile();
    if (!definition) {
      return;
    }

    if (this.selectedLabel) {
      this.selectedLabel.string = `当前角色：${definition.name}`;
    }

    if (this.summaryLabel) {
      this.summaryLabel.string =
        `攻击类型：${this.describeAttack(definition.attackType)}\n` +
        `攻击力：${definition.attackPower}\n` +
        `攻击间隔：${definition.attackInterval.toFixed(1)} 秒\n` +
        `攻击范围：${definition.attackRange}`;
    }

    if (this.detailLabel) {
      this.detailLabel.string =
        `统一生命：${definition.baseHp}\n` +
        `统一防御：${definition.baseDefense}\n` +
        `基础暴击率：${Math.round(definition.baseCritChance * 100)}%`;
    }

    if (this.ownedLabel) {
      this.ownedLabel.string = `已拥有角色：${profile.ownedCharacters
        .map((characterId) => {
          const character = appContext.database.characters.find((entry) => entry.id === characterId);
          return character?.name ?? characterId;
        })
        .join("、")}`;
    }

    this.setFooter(`选择 ${definition.name} 后进入 12 波战斗；第 8 波后可选 1 张永久能力牌。`);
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

  private setFooter(message: string): void {
    if (this.footerLabel) {
      this.footerLabel.string = message;
    }
  }
}
