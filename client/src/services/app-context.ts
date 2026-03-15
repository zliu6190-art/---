import { createGameDatabase } from "../core/database.js";
import { AuthService } from "./auth-service.js";
import { BattleService } from "./battle-service.js";
import { CloudSyncService } from "./cloud-sync-service.js";
import { ProfileService } from "./profile-service.js";
import { SceneFlow } from "./scene-flow.js";
import { SceneStateService } from "./scene-state-service.js";

export class AppContext {
  readonly database = createGameDatabase();
  readonly authService = new AuthService();
  readonly cloudSyncService = new CloudSyncService();
  readonly profileService = new ProfileService(this.cloudSyncService);
  readonly battleService = new BattleService(this.profileService, this.database);
  readonly sceneState = new SceneStateService();
  readonly sceneFlow = new SceneFlow(this.sceneState);

  private bootstrapPromise: Promise<void> | null = null;
  private lifecycleBound = false;

  async bootstrap(): Promise<void> {
    if (!this.bootstrapPromise) {
      this.bootstrapPromise = this.doBootstrap().catch((error) => {
        this.bootstrapPromise = null;
        throw error;
      });
    }

    await this.bootstrapPromise;
  }

  private async doBootstrap(): Promise<void> {
    this.bindLifecycleHooks();
    await this.cloudSyncService.initIfAvailable();
    const auth = await this.authService.loginWithWeChat();
    await this.profileService.loadProfile(auth.openid);
  }

  private bindLifecycleHooks(): void {
    if (this.lifecycleBound) {
      return;
    }

    this.lifecycleBound = true;

    const platform = globalThis as typeof globalThis & {
      wx?: {
        onHide?: (callback: () => void) => void;
      };
    };

    platform.wx?.onHide?.(() => {
      void this.profileService.flushPendingDelta();
    });
  }
}

export const appContext = new AppContext();
