import type { ChestDrop } from "../core/types.js";
import { cloneValue } from "../lib/clone.js";

export interface BattleResultPayload {
  victory: boolean;
  gold: number;
  waveIndex: number;
  chests: ChestDrop[];
}

export class SceneStateService {
  private selectedCharacterId = "ranger";
  private battleResult: BattleResultPayload | null = null;

  getSelectedCharacterId(): string {
    return this.selectedCharacterId;
  }

  setSelectedCharacterId(characterId: string): void {
    this.selectedCharacterId = characterId;
  }

  setBattleResult(payload: BattleResultPayload): void {
    this.battleResult = cloneValue(payload);
  }

  peekBattleResult(): BattleResultPayload | null {
    return this.battleResult ? cloneValue(this.battleResult) : null;
  }

  consumeBattleResult(): BattleResultPayload | null {
    const payload = this.peekBattleResult();
    this.battleResult = null;
    return payload;
  }
}
