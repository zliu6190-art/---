import type { CloudSavePayload, MetaRewardDelta, PlayerProfile } from "../core/types.js";
import { cloneValue } from "../lib/clone.js";
import { cloneRewardDelta, createEmptyRewardDelta, mergeRewardDelta } from "../lib/rewards.js";
import { CloudSyncService } from "./cloud-sync-service.js";

const STORAGE_KEY = "wechatgame.player_profile";

export class ProfileService {
  private profile: PlayerProfile | null = null;
  private pendingDelta: MetaRewardDelta = createEmptyRewardDelta();

  constructor(private readonly cloudSyncService: CloudSyncService) {}

  async loadProfile(openid: string): Promise<PlayerProfile> {
    const cloudProfile = await this.cloudSyncService.getProfile(openid);
    const localProfile = this.readLocalProfile();
    this.profile = cloudProfile ?? localProfile ?? this.createDefaultProfile(openid);
    this.persistLocal();
    return cloneValue(this.profile);
  }

  getProfile(): PlayerProfile {
    if (!this.profile) {
      throw new Error("Profile has not been loaded yet.");
    }
    return cloneValue(this.profile);
  }

  applyMetaReward(delta: MetaRewardDelta): PlayerProfile {
    if (!this.profile) {
      throw new Error("Profile has not been loaded yet.");
    }

    this.profile.gold += delta.gold;
    for (const chest of delta.chests) {
      this.profile.ownedChests[chest.rarity] += chest.count;
    }

    for (const fragment of delta.fragments) {
      this.profile.ownedFragments[fragment.id] =
        (this.profile.ownedFragments[fragment.id] ?? 0) + fragment.count;
    }

    mergeRewardDelta(this.pendingDelta, delta);
    this.persistLocal();
    return cloneValue(this.profile);
  }

  async flushPendingDelta(): Promise<void> {
    if (!this.profile) {
      throw new Error("Profile has not been loaded yet.");
    }

    if (
      this.pendingDelta.gold === 0 &&
      this.pendingDelta.chests.length === 0 &&
      this.pendingDelta.fragments.length === 0
    ) {
      return;
    }

    const payload: CloudSavePayload = {
      openid: this.profile.openid,
      delta: cloneRewardDelta(this.pendingDelta),
      handCapacityBonus: this.profile.handCapacityBonus,
      inventoryCapacity: this.profile.inventoryCapacity
    };

    await this.cloudSyncService.saveProfileDelta(payload);
    this.pendingDelta = createEmptyRewardDelta();
  }

  private createDefaultProfile(openid: string): PlayerProfile {
    return {
      openid,
      version: 1,
      gold: 0,
      ownedCharacters: ["ranger", "runemage", "demolitionist"],
      ownedFragments: {},
      ownedChests: {
        wood: 0,
        silver: 0,
        gold: 0
      },
      inventoryCapacity: 40,
      handCapacityBonus: 0,
      settings: {
        hasSeenTutorial: false
      }
    };
  }

  private readLocalProfile(): PlayerProfile | null {
    const platform = globalThis as typeof globalThis & {
      wx?: {
        getStorageSync?: (key: string) => string | undefined;
      };
      localStorage?: {
        getItem: (key: string) => string | null;
      };
    };

    const raw =
      platform.wx?.getStorageSync?.(STORAGE_KEY) ?? platform.localStorage?.getItem(STORAGE_KEY) ?? null;

    if (!raw) {
      return null;
    }

    try {
      return JSON.parse(raw) as PlayerProfile;
    } catch {
      return null;
    }
  }

  private persistLocal(): void {
    if (!this.profile) {
      return;
    }

    const payload = JSON.stringify(this.profile);
    const platform = globalThis as typeof globalThis & {
      wx?: {
        setStorageSync?: (key: string, value: string) => void;
      };
      localStorage?: {
        setItem: (key: string, value: string) => void;
      };
    };

    platform.wx?.setStorageSync?.(STORAGE_KEY, payload);
    platform.localStorage?.setItem(STORAGE_KEY, payload);
  }
}
