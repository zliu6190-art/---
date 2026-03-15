declare const wx:
  | undefined
  | {
      onHide?: (callback: () => void) => void;
      login?: (options: {
        success?: (result: { code?: string }) => void;
        fail?: (error: unknown) => void;
      }) => void;
      cloud?: {
        init?: (options?: { env?: string; traceUser?: boolean }) => void;
        callFunction?: (options: {
          name: string;
          data?: unknown;
          success?: (result: { result?: unknown }) => void;
          fail?: (error: unknown) => void;
        }) => void;
      };
      getStorageSync?: (key: string) => string | undefined;
      setStorageSync?: (key: string, value: string) => void;
    };
