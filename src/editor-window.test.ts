// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ terminal: null as any, socket: null as any, fit: vi.fn() }));
vi.mock("@xterm/xterm", () => ({ Terminal: class {
  cols = 80; rows = 24; unicode = { activeVersion: "" }; options = { fontFamily: "" };
  handler: ((event: KeyboardEvent) => boolean) | undefined;
  constructor() { mocks.terminal = this; }
  loadAddon() {} open(container: HTMLElement) { container.append(document.createElement("textarea")); }
  focus() { document.querySelector("textarea")?.focus(); } dispose() {}
  attachCustomKeyEventHandler(handler: (event: KeyboardEvent) => boolean) { this.handler = handler; }
  onData() {} onResize() {} write() {}
} }));
vi.mock("@xterm/addon-fit", () => ({ FitAddon: class { fit = mocks.fit; } }));
vi.mock("@xterm/addon-unicode11", () => ({ Unicode11Addon: class {} }));
vi.mock("./return-to-composer.ts", () => ({ returnToComposer: vi.fn() }));
import { openEditor } from "./editor-window.ts";

function setup(openResult: Promise<any> = Promise.resolve({ sessionId: "s", terminalId: "t", fontFamily: "" }), mentions: any[] = []) {
  const call = vi.fn((method: string) => method === "open" ? openResult : Promise.resolve(method === "cancel" ? { keptPath: null } : { exitCode: 1, text: null, keptPath: "/tmp/draft" }));
  const composer = { draft: { text: "draft", mentions, attachments: [] }, replace: vi.fn(), focus: vi.fn(), setInputLock: vi.fn() };
  const handle = openEditor({ pluginId: "test", threadId: null, composer, rpc: { call } as any, onClosed: vi.fn() });
  return { handle, call };
}
const tick = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };

beforeEach(() => {
  document.body.innerHTML = "";
  vi.spyOn(window, "open").mockReturnValue(null);
  vi.spyOn(window, "focus").mockImplementation(() => {});
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  vi.stubGlobal("WebSocket", class { static OPEN = 1; constructor() { mocks.socket = this; } readyState = 1; onmessage: any; onclose: any; send() {} close() {} });
});

describe("editor overlay", () => {
  it("expands with Ctrl+G from the collapsed title controls without reaching bb", async () => {
    const { handle } = setup(); await tick();
    const collapse = document.querySelector<HTMLButtonElement>('[aria-label="Collapse editor"]')!;
    collapse.click();
    const bb = vi.fn(); window.addEventListener("keydown", bb);
    collapse.dispatchEvent(new KeyboardEvent("keydown", { key: "g", ctrlKey: true, bubbles: true, cancelable: true }));
    expect(collapse.getAttribute("aria-label")).toBe("Collapse editor");
    expect(document.activeElement?.tagName).toBe("TEXTAREA");
    expect(bb).not.toHaveBeenCalled();
    window.removeEventListener("keydown", bb); handle.dispose();
  });
  it("does not mark the window focus shortcut as editor input, but preserves real input", async () => {
    for (const key of ["G", "a"]) {
      const { handle, call } = setup(); await tick();
      const input = document.querySelector("textarea")!;
      if (key === "G") {
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "Control", ctrlKey: true, bubbles: true }));
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "Shift", ctrlKey: true, shiftKey: true, bubbles: true }));
      }
      input.dispatchEvent(new KeyboardEvent("keydown", { key, ctrlKey: key === "G", shiftKey: key === "G", bubbles: true }));
      handle.dispose();
      expect(call).toHaveBeenCalledWith("cancel", { sessionId: "s", typed: key === "a" });
    }
  });
  it("reveals an error after the window was collapsed", async () => {
    let reject!: (error: Error) => void;
    const pending = new Promise((_, r) => { reject = r; });
    const { handle } = setup(pending);
    const collapse = document.querySelector<HTMLButtonElement>('[aria-label="Collapse editor"]')!;
    collapse.click(); reject(new Error("failed")); await tick();
    expect(collapse.getAttribute("aria-label")).toBe("Collapse editor");
    expect(document.body.textContent).toContain("Could not start editor: failed");
    handle.dispose();
  });
  it("shows the retained file path when the editor exits while collapsed", async () => {
    const { handle } = setup(); await tick();
    const collapse = document.querySelector<HTMLButtonElement>('[aria-label="Collapse editor"]')!;
    collapse.click();
    mocks.socket.onmessage({ data: JSON.stringify({ type: "exited" }) });
    await tick();
    expect(collapse.getAttribute("aria-label")).toBe("Collapse editor");
    expect(document.body.textContent).toContain("File kept at: /tmp/draft");
    handle.dispose();
  });
  it("intercepts Ctrl+Shift+G before it reaches the terminal", async () => {
    const { handle } = setup(); await tick();
    const event = new KeyboardEvent("keydown", { key: "G", ctrlKey: true, shiftKey: true, cancelable: true });
    expect(mocks.terminal.handler(event)).toBe(false);
    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement?.getAttribute("aria-label")).toContain("arrow keys move");
    handle.dispose();
  });

  it("logs the retained path if closed while finish is pending", async () => {
    const { handle, call } = setup(); await tick();
    let resolve!: (value: any) => void;
    call.mockImplementationOnce(() => new Promise((r) => { resolve = r; }));
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    mocks.socket.onmessage({ data: JSON.stringify({ type: "exited" }) });
    handle.dispose();
    resolve({ exitCode: 1, text: null, keptPath: "/tmp/draft" }); await tick();
    expect(log).toHaveBeenCalledWith("[external-editor] kept /tmp/draft");
    log.mockRestore();
  });

});
