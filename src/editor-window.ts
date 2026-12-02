import { FitAddon } from "@xterm/addon-fit";
import { Unicode11Addon } from "@xterm/addon-unicode11";
import { Terminal } from "@xterm/xterm";
import type { PluginComposerApi, PluginRpcClient } from "@get-bb/plugin-sdk/app";
import { applyDraft, type ApplyResult } from "./apply.ts";
import { terminalFontFamily } from "./font.ts";
import { returnToComposer } from "./return-to-composer.ts";
import type { rpcContract } from "./server.ts";

export interface EditorRequest {
  pluginId: string;
  threadId: string | null;
  composer: Pick<PluginComposerApi, "draft" | "replace" | "focus" | "setInputLock">;
  rpc: Pick<PluginRpcClient<typeof rpcContract>, "call">;
  onClosed(): void;
}

const NOT_APPLIED: Record<Exclude<ApplyResult, "applied">, string> = {
  changed: "The composer changed while you were editing.",
  mentions: "The draft has mentions, which are not supported yet.",
  unavailable: "The composer is no longer available.",
};

export interface EditorHandle {
  focus(): void;
  /** `restoreFocus` is false when bb itself is going away. */
  dispose(restoreFocus?: boolean): void;
}

interface Surface {
  win: Window & typeof globalThis;
  root: HTMLElement;
  /** Shows the terminal, or only a small card while a GUI editor may be in use. */
  setCompact(card: HTMLElement | null): void;
  isGone(): boolean;
  remove(): void;
}

const POPUP_SIZE = { width: 960, height: 640 };
const CARD_SIZE = { width: 420, height: 160 };
const CARD_STYLE =
  "display:flex;align-items:center;gap:8px;padding:12px 14px;border-radius:8px;" +
  "background:#16161e;color:#ddd;font:13px system-ui;box-shadow:0 4px 24px #0008";

// 端末型の editor は代替画面に切り替えるので、これを見て端末を表示する。GUI editor は出さない。
const ALTERNATE_SCREEN = /\x1b\[\?(?:1049|1047|47)h/;

function popupSurface(): Surface | null {
  const popup = window.open("", "", `popup,width=${CARD_SIZE.width},height=${CARD_SIZE.height}`) as
    | (Window & typeof globalThis)
    | null;
  if (!popup) return null;
  const doc = popup.document;
  doc.title = "External Editor";
  // xterm の CSS は親ページの stylesheet に含まれるので、丸ごと複製する。
  for (const node of document.querySelectorAll('style, link[rel="stylesheet"]')) {
    const copy = doc.importNode(node, true) as HTMLElement;
    if (copy instanceof popup.HTMLLinkElement) copy.href = (node as HTMLLinkElement).href;
    doc.head.append(copy);
  }
  doc.body.style.cssText = "margin:0;height:100vh;overflow:hidden;background:#16161e";
  const content = doc.createElement("div");
  content.style.cssText = "width:100%;height:100%";
  doc.body.append(content);
  let shownCard: HTMLElement | null = null;
  const resize = ({ width, height }: { width: number; height: number }) => {
    try {
      popup.resizeTo(width, height);
    } catch {
      // サイズを変えられないブラウザでは、そのままにする。
    }
  };
  return {
    win: popup,
    root: content,
    setCompact(card) {
      shownCard?.remove();
      shownCard = card;
      // visibility なら xterm の文字幅の計測が続けられる。
      content.style.visibility = card ? "hidden" : "";
      content.style.position = card ? "absolute" : "";
      if (card) {
        card.style.cssText = `${CARD_STYLE};position:fixed;inset:16px`;
        doc.body.append(card);
      }
      resize(card ? CARD_SIZE : POPUP_SIZE);
    },
    isGone: () => popup.closed,
    remove: () => popup.close(),
  };
}

// ポップアップを開けない環境向けの代案。
function modalSurface(onDismiss: () => void): Surface {
  const root = document.createElement("div");
  root.style.cssText = "position:fixed;inset:4vh 4vw;z-index:2147483647;box-shadow:0 8px 48px #000a";
  const button = document.createElement("button");
  button.textContent = "×";
  button.setAttribute("aria-label", "Close editor");
  button.style.cssText = "position:absolute;top:-14px;right:-14px;width:28px;height:28px;border-radius:14px;background:#444;color:#fff;z-index:1";
  button.onclick = onDismiss;
  // overlay は bb のページ内にあるので、端末で打ったキーが bb のショートカットや入力欄に届かないようにする。
  for (const type of ["keydown", "keypress", "keyup"]) {
    root.addEventListener(type, (event) => event.stopPropagation());
  }
  document.body.append(root);
  root.append(button);
  let shownCard: HTMLElement | null = null;
  return {
    win: window,
    root,
    setCompact(card) {
      shownCard?.remove();
      shownCard = card;
      root.style.visibility = card ? "hidden" : "";
      if (card) {
        card.style.cssText = `${CARD_STYLE};position:fixed;right:24px;bottom:24px;z-index:2147483647`;
        document.body.append(card);
      }
    },
    isGone: () => !root.isConnected,
    remove: () => {
      shownCard?.remove();
      root.remove();
    },
  };
}

/** Must be called synchronously from the key event so the popup is not blocked. */
export function openEditor(request: EditorRequest): EditorHandle {
  let disposed = false;
  let sessionId: string | null = null;
  let socket: WebSocket | null = null;
  let typed = false;
  const { text: baseline, mentions } = request.composer.draft;
  const warning = mentions.length > 0 ? `${NOT_APPLIED.mentions} Edits will not be applied.` : "";
  // 編集中に入力欄が変わると反映できなくなるので、終わるまで入力欄への入力を止める。
  const setLock = (locked: boolean) => {
    try {
      request.composer.setInputLock(locked);
    } catch (error) {
      console.warn("[external-editor] could not lock the composer", error);
    }
  };
  setLock(true);

  const surface = popupSurface() ?? modalSurface(() => dispose());
  const { win, root } = surface;
  const doc = root.ownerDocument;

  const frame = doc.createElement("div");
  // plugin の CSS は plugin root の内側にだけ適用される。
  frame.dataset.bbPluginRoot = "";
  frame.dataset.bbPlugin = request.pluginId;
  frame.style.cssText = "display:flex;flex-direction:column;width:100%;height:100%;background:#16161e";
  const status = doc.createElement("div");
  status.style.cssText = "padding:4px 8px;font:12px system-ui;color:#ccc;white-space:pre-wrap";
  const container = doc.createElement("div");
  container.style.cssText = "flex:1;min-height:0";
  frame.append(status, container);
  root.append(frame);

  const hostMono = getComputedStyle(document.documentElement).getPropertyValue("--font-mono");
  const terminal = new Terminal({
    allowProposedApi: true,
    cursorBlink: true,
    fontFamily: terminalFontFamily("", hostMono),
    fontSize: 14,
    theme: { background: "#16161e" },
  });
  const fit = new FitAddon();
  terminal.loadAddon(fit);
  terminal.loadAddon(new Unicode11Addon());
  terminal.unicode.activeVersion = "11";
  terminal.open(container);
  fit.fit();
  win.focus();

  const card = doc.createElement("div");
  card.dataset.bbPluginRoot = "";
  card.dataset.bbPlugin = request.pluginId;
  const cardText = doc.createElement("span");
  cardText.style.cssText = "flex:1";
  cardText.textContent = "Starting editor…";
  const cardButton = (label: string, onClick: () => void) => {
    const button = doc.createElement("button");
    button.textContent = label;
    button.style.cssText = "padding:4px 10px;border-radius:6px;background:#333;color:#eee;border:1px solid #555";
    button.onclick = onClick;
    return button;
  };
  card.append(
    cardText,
    cardButton("Show terminal", () => reveal()),
    cardButton("Cancel", () => dispose()),
  );
  let compact = true;
  // GUI の editor は代替画面を使わないので、検出を止めてカードのままにする。
  let watchAlternateScreen = true;
  surface.setCompact(card);

  function reveal() {
    if (!compact || disposed) return;
    compact = false;
    surface.setCompact(null);
    win.requestAnimationFrame(() => {
      if (disposed) return;
      fit.fit();
      win.focus();
      terminal.focus();
    });
  }
  let screenTail = "";

  const say = (text: string) => {
    status.textContent = text;
    // 待機中の表示を空にしないよう、空文字は端末の上の欄だけに反映する。
    if (text !== "") cardText.textContent = text;
  };
  const send = (message: object) => {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  };

  for (const type of ["keydown", "paste", "drop", "compositionend"]) {
    container.addEventListener(type, () => (typed = true), { capture: true });
  }

  terminal.onData((data) => {
    const bytes = new TextEncoder().encode(data);
    // bb の端末 API は 1 回の入力を 64 KiB までに制限する。
    for (let offset = 0; offset < bytes.length; offset += 32_768) {
      let binary = "";
      for (const byte of bytes.subarray(offset, offset + 32_768)) binary += String.fromCharCode(byte);
      send({ type: "input", dataBase64: btoa(binary) });
    }
  });
  terminal.onResize(({ cols, rows }) => send({ type: "resize", cols, rows }));
  // 親ウィンドウは裏に回ると間引かれるので、描画先の window で監視する。
  const observer = new win.ResizeObserver(() => {
    win.requestAnimationFrame(() => {
      if (!disposed) fit.fit();
    });
  });
  observer.observe(container);

  const closedPoll = window.setInterval(() => {
    if (surface.isGone()) dispose();
  }, 500);
  const onParentUnload = () => dispose(false);
  window.addEventListener("pagehide", onParentUnload);

  function dispose(restoreFocus = true) {
    if (disposed) return;
    disposed = true;
    setLock(false);
    window.clearInterval(closedPoll);
    window.removeEventListener("pagehide", onParentUnload);
    observer.disconnect();
    socket?.close();
    terminal.dispose();
    surface.remove();
    if (sessionId !== null) {
      const id = sessionId;
      sessionId = null;
      void request.rpc
        .call("cancel", { sessionId: id, typed })
        .then(({ keptPath }) => {
          if (keptPath !== null) console.info(`[external-editor] kept ${keptPath}`);
        })
        .catch((error: unknown) => console.warn("[external-editor] cancel failed", error));
    }
    request.onClosed();
    if (restoreFocus) returnToComposer(request.composer, request.rpc);
  }

  async function finish() {
    const id = sessionId;
    if (id === null || disposed) return;
    sessionId = null;
    try {
      const { exitCode, text, keptPath } = await request.rpc.call("finish", { sessionId: id });
      // finish の待ち時間にウィンドウを閉じた場合は、反映しない。
      if (disposed) return;
      setLock(false);
      let reason = `Editor exited with code ${exitCode}.`;
      if (text !== null) {
        const result = applyDraft(request.composer, baseline, text);
        if (result === "applied") {
          void request.rpc
            .call("discard", { sessionId: id })
            .catch((error: unknown) => console.warn("[external-editor] discard failed", error));
          return dispose();
        }
        reason = NOT_APPLIED[result];
      } else if (keptPath === null && (exitCode === 0 || exitCode === 1)) {
        return dispose();
      }
      status.hidden = false;
      reveal();
      say(
        [reason, keptPath && `The draft was not changed. File kept at: ${keptPath}`]
          .filter(Boolean)
          .join("\n"),
      );
    } catch (error) {
      sessionId = id;
      reveal();
      say(`Could not finish: ${error instanceof Error ? error.message : error}`);
    }
  }

  function attach(terminalId: string) {
    const scheme = location.protocol === "https:" ? "wss:" : "ws:";
    // bb 本体の端末パネルが使う socket。SDK 外なので bb の更新で変わりうる。
    const ws = new WebSocket(
      `${scheme}//${location.host}/ws/terminals/${encodeURIComponent(terminalId)}?sinceSeq=0`,
    );
    socket = ws;
    ws.onmessage = (event) => {
      if (disposed) return;
      const message = JSON.parse(String(event.data));
      if (message.type === "attached") {
        say(warning);
        status.hidden = warning === "";
        if (compact) cardText.textContent = warning || "Editing in the external editor…";
        send({ type: "resize", cols: terminal.cols, rows: terminal.rows });
        if (message.session?.status === "exited") void finish();
      } else if (message.type === "output") {
        const bytes = Uint8Array.from(atob(message.chunk.dataBase64), (c) => c.charCodeAt(0));
        terminal.write(bytes);
        if (compact && watchAlternateScreen) {
          // 切り替えの信号がチャンクをまたいでも見つかるよう、末尾を残して連結する。
          const text = screenTail + new TextDecoder().decode(bytes);
          if (ALTERNATE_SCREEN.test(text)) reveal();
          screenTail = text.slice(-16);
        }
      } else if (
        message.type === "exited" ||
        // 終了直後の入力やリサイズには、exited より先に terminal_not_running が返ることがある。
        (message.type === "error" &&
          (message.code === "terminal_exited" || message.code === "terminal_not_running"))
      ) {
        status.hidden = false;
        void finish();
      } else if (message.type === "error") {
        status.hidden = false;
        reveal();
        say(`Terminal error: ${message.message}`);
      }
    };
    ws.onclose = () => {
      if (disposed || sessionId === null) return;
      status.hidden = false;
      reveal();
      say("Terminal connection lost. Close this window.");
    };
  }

  say("Starting editor…");
  request.rpc
    .call("open", {
      threadId: request.threadId,
      draft: baseline,
      cols: terminal.cols,
      rows: terminal.rows,
    })
    .then((opened) => {
      if (disposed) {
        return request.rpc.call("cancel", { sessionId: opened.sessionId, typed: false }).then(() => undefined);
      }
      sessionId = opened.sessionId;
      if (opened.fontFamily.trim() !== "") {
        terminal.options.fontFamily = terminalFontFamily(opened.fontFamily, hostMono);
        fit.fit();
      }
      if (opened.mode === "cli") reveal();
      if (opened.mode === "gui") watchAlternateScreen = false;
      attach(opened.terminalId);
    })
    .catch((error: unknown) => {
      if (disposed) return;
      reveal();
      say(`Could not start editor: ${error instanceof Error ? error.message : error}`);
    });

  return {
    focus: () => {
      win.focus();
      if (!compact) terminal.focus();
    },
    dispose,
  };
}
