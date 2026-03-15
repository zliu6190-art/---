import { _decorator, Component, Label } from "cc";
import { appContext } from "../services/app-context.js";

const { ccclass, property } = _decorator;

@ccclass("BootSceneController")
export class BootSceneController extends Component {
  @property(Label)
  statusLabel: Label | null = null;

  @property(Label)
  detailLabel: Label | null = null;

  async start(): Promise<void> {
    this.setStatus("正在连接微信与云存档…");
    this.setDetail("首次进入会自动建档，后续进入会优先拉取云端进度。");

    try {
      await appContext.bootstrap();
      this.setStatus("准备进入主界面");
      this.setDetail("登录成功，已完成基础数据加载。");
      appContext.sceneFlow.enterMainMenu();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.setStatus("启动失败");
      this.setDetail(`无法完成登录或拉取存档：${message}`);
    }
  }

  private setStatus(message: string): void {
    if (this.statusLabel) {
      this.statusLabel.string = message;
    }
  }

  private setDetail(message: string): void {
    if (this.detailLabel) {
      this.detailLabel.string = message;
    }
  }
}
