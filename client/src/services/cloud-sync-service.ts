import type { CloudSavePayload, PlayerProfile } from "../core/types.js";

export class CloudSyncService {
  private initialized = false;

  async initIfAvailable(): Promise<void> {
    const platform = globalThis as typeof globalThis & {
      __WECHAT_CLOUD_ENV__?: string;
      wx?: {
        cloud?: {
          init?: (options?: { env?: string; traceUser?: boolean }) => void;
        };
      };
    };

    if (this.initialized || !platform.wx?.cloud?.init) {
      return;
    }

    platform.wx.cloud.init({
      env: platform.__WECHAT_CLOUD_ENV__,
      traceUser: true
    });
    this.initialized = true;
  }

  async getProfile(openid: string): Promise<PlayerProfile | null> {
    const platform = globalThis as typeof globalThis & {
      wx?: {
        cloud?: {
          callFunction?: (options: {
            name: string;
            data?: unknown;
            success?: (result: { result?: unknown }) => void;
            fail?: (error: unknown) => void;
          }) => void;
        };
      };
    };

    await this.initIfAvailable();

    if (!platform.wx?.cloud?.callFunction) {
      return null;
    }

    const result = await new Promise<unknown>((resolve, reject) => {
      platform.wx?.cloud?.callFunction?.({
        name: "getProfile",
        data: { openid },
        success: ({ result: payload }) => resolve(payload),
        fail: reject
      });
    });

    return (result as { profile?: PlayerProfile | null } | undefined)?.profile ?? null;
  }

  async saveProfileDelta(payload: CloudSavePayload): Promise<void> {
    const platform = globalThis as typeof globalThis & {
      wx?: {
        cloud?: {
          callFunction?: (options: {
            name: string;
            data?: unknown;
            success?: () => void;
            fail?: (error: unknown) => void;
          }) => void;
        };
      };
    };

    await this.initIfAvailable();

    if (!platform.wx?.cloud?.callFunction) {
      return;
    }

    await new Promise<void>((resolve, reject) => {
      platform.wx?.cloud?.callFunction?.({
        name: "saveProfileDelta",
        data: payload,
        success: () => resolve(),
        fail: reject
      });
    });
  }
}
