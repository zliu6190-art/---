export class AuthService {
  async loginWithWeChat(): Promise<{ openid: string; code?: string }> {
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
        login?: (options: {
          success?: (result: { code?: string }) => void;
          fail?: (error: unknown) => void;
        }) => void;
      };
    };

    if (platform.wx?.cloud?.callFunction) {
      const result = await new Promise<unknown>((resolve, reject) => {
        platform.wx?.cloud?.callFunction?.({
          name: "login",
          success: ({ result: payload }) => resolve(payload),
          fail: reject
        });
      });

      const openid = (result as { openid?: string } | undefined)?.openid;
      if (openid) {
        return { openid };
      }
    }

    if (!platform.wx?.login) {
      return {
        openid: "local-dev-openid"
      };
    }

    const code = await new Promise<string | undefined>((resolve, reject) => {
      platform.wx?.login?.({
        success: (result) => resolve(result.code),
        fail: reject
      });
    });

    return {
      openid: code ? `wx-${code}` : "wx-anonymous",
      code
    };
  }
}
