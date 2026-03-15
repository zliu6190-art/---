declare module "cc" {
  export class Component {}
  export class Node {
    active: boolean;
  }
  export class Label {
    string: string;
  }
  export class Button {}
  export class ProgressBar {
    progress: number;
  }
  export const director: {
    loadScene(sceneName: string): void;
  };
  export const game: {
    on(eventName: string, callback: () => void): void;
  };
  export namespace _decorator {
    function ccclass(name?: string): ClassDecorator;
    function property(type?: unknown): PropertyDecorator;
  }
}
