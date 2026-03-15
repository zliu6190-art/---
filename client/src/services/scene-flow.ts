import { director } from "cc";
import type { BattleResultPayload } from "./scene-state-service.js";
import { SceneStateService } from "./scene-state-service.js";

export class SceneFlow {
  currentScene = "Boot";

  constructor(private readonly sceneState: SceneStateService) {}

  enterMainMenu(): void {
    this.loadScene("MainMenu");
  }

  enterCharacterSelect(): void {
    this.loadScene("CharacterSelect");
  }

  enterBattle(_characterId: string): void {
    this.loadScene("Battle");
  }

  enterResult(resultPayload: BattleResultPayload): void {
    this.sceneState.setBattleResult(resultPayload);
    this.loadScene("Result");
  }

  private loadScene(sceneName: string): void {
    this.currentScene = sceneName;
    director.loadScene(sceneName);
  }
}
