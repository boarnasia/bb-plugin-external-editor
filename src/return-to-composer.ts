import type { PluginComposerApi, PluginRpcClient } from "@get-bb/plugin-sdk/app";
import type { rpcContract } from "./server.ts";

const FOCUS_WAIT_MS = 10_000;
const SETTLE_MS = 50;
// 入力欄のロック解除が描画に反映されるまで focus が効かないことがあるので、少し後にもう一度試す。
const REFOCUS_MS = 150;

// vim plugin には依存しない。属性があるときだけ、Escape で Normal mode に戻す。
// Normal mode の Escape は bb 本体に届くので、他の mode のときだけ送る。
function enterVimNormalMode() {
  const element = document.activeElement;
  const mode = element?.getAttribute("data-input-vim");
  if (!element || !mode || mode === "NORMAL") return;
  element.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }),
  );
}

export function returnToComposer(
  composer: Pick<PluginComposerApi, "focus">,
  rpc: Pick<PluginRpcClient<typeof rpcContract>, "call">,
) {
  // 入力ソースとアプリの切り替えは server の Mac で起きるので、同じマシンから開いている場合に限る。
  if (["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)) {
    if (navigator.userAgent.includes("Electron") && !document.hasFocus()) {
      void rpc
        .call("activateApp", null)
        .catch((error: unknown) => console.warn("[external-editor] could not bring bb to the front", error));
    }
    void rpc
      .call("imeOff", null)
      .catch((error: unknown) => console.warn("[external-editor] could not turn IME off", error));
  }
  const focus = () => {
    try {
      composer.focus();
    } catch (error) {
      console.warn("[external-editor] could not focus the composer", error);
      return;
    }
    window.setTimeout(enterVimNormalMode, SETTLE_MS);
  };
  window.focus();
  focus();
  window.setTimeout(focus, REFOCUS_MS);
  // ブラウザがウィンドウを後から切り替える場合は、その時点でもう一度 focus する。
  if (!document.hasFocus()) {
    window.addEventListener("focus", focus, { once: true });
    window.setTimeout(() => window.removeEventListener("focus", focus), FOCUS_WAIT_MS);
  }
}
