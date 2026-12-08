import {
  collapsedRect,
  defaultRect,
  fitInViewport,
  isWindowFocusKey,
  moveRect,
  parseStoredRect,
  resizeRect,
  serializeRect,
  TITLE_BAR_HEIGHT,
  type Edges,
  type Rect,
} from "./window-geometry.ts";

export interface FloatingWindowOptions {
  title: string;
  /** localStorage key for the position and size, kept between sessions. */
  storageKey?: string;
  onClose(): void;
  /** Called when the window is expanded, or when the user asks to go back to the content. */
  onFocusContent?(): void;
  /** Extra keys that, on the title bar or its buttons, go back to the content, as Escape does. */
  isFocusContentKey?(event: KeyboardEvent): boolean;
}

export interface FloatingWindow {
  root: HTMLElement;
  /** Holds the window's content; hidden while the window is collapsed. */
  body: HTMLElement;
  setCollapsed(collapsed: boolean): void;
  focusTitleBar(): void;
  dispose(): void;
}

const MOVE_STEP = 16;
const BIG_STEP = 64;
const HANDLE = 6;
const CORNER = 12;
// 角のハンドルは内側に 4px だけ入れる。それ以上入ると、タイトルバー右端の × ボタンに重なる。
const CORNER_OFFSET = -(CORNER - 4);

// bb のテーマ変数を使うので、light/dark の切り替えに追従する。値がない環境向けに dark の既定値を置く。
const CHROME = {
  background: "var(--card, #1f2028)",
  foreground: "var(--card-foreground, #e6e6e6)",
  muted: "var(--muted-foreground, #a0a0a8)",
  border: "var(--border, #3a3a44)",
  hover: "var(--accent, #2e2f3a)",
  ring: "var(--ring, #6b8afd)",
};

const HANDLES: { edges: Edges; cursor: string; css: string }[] = [
  { edges: { top: true }, cursor: "ns-resize", css: `top:${-HANDLE / 2}px;left:${HANDLE}px;right:${HANDLE}px;height:${HANDLE}px` },
  { edges: { bottom: true }, cursor: "ns-resize", css: `bottom:${-HANDLE / 2}px;left:${HANDLE}px;right:${HANDLE}px;height:${HANDLE}px` },
  { edges: { left: true }, cursor: "ew-resize", css: `left:${-HANDLE / 2}px;top:${HANDLE}px;bottom:${HANDLE}px;width:${HANDLE}px` },
  { edges: { right: true }, cursor: "ew-resize", css: `right:${-HANDLE / 2}px;top:${HANDLE}px;bottom:${HANDLE}px;width:${HANDLE}px` },
  { edges: { top: true, left: true }, cursor: "nwse-resize", css: `top:${CORNER_OFFSET}px;left:${CORNER_OFFSET}px;width:${CORNER}px;height:${CORNER}px` },
  { edges: { top: true, right: true }, cursor: "nesw-resize", css: `top:${CORNER_OFFSET}px;right:${CORNER_OFFSET}px;width:${CORNER}px;height:${CORNER}px` },
  { edges: { bottom: true, left: true }, cursor: "nesw-resize", css: `bottom:${CORNER_OFFSET}px;left:${CORNER_OFFSET}px;width:${CORNER}px;height:${CORNER}px` },
  { edges: { bottom: true, right: true }, cursor: "nwse-resize", css: `bottom:${CORNER_OFFSET}px;right:${CORNER_OFFSET}px;width:${CORNER}px;height:${CORNER}px` },
];

function arrowDelta(event: KeyboardEvent): [number, number] | null {
  const step = event.shiftKey ? BIG_STEP : MOVE_STEP;
  switch (event.key) {
    case "ArrowLeft":
      return [-step, 0];
    case "ArrowRight":
      return [step, 0];
    case "ArrowUp":
      return [0, -step];
    case "ArrowDown":
      return [0, step];
    default:
      return null;
  }
}

function chromeButton(doc: Document, text: string, label: string): HTMLButtonElement {
  const button = doc.createElement("button");
  button.type = "button";
  button.textContent = text;
  button.setAttribute("aria-label", label);
  button.title = label;
  button.style.cssText = `width:28px;height:24px;border:0;border-radius:4px;background:transparent;color:${CHROME.foreground};font:14px/1 system-ui;cursor:pointer;padding:0`;
  button.addEventListener("pointerenter", () => (button.style.background = CHROME.hover));
  button.addEventListener("pointerleave", () => (button.style.background = "transparent"));
  return button;
}

/** A window inside the page: move it by its title bar, resize it from its edges, collapse it to the title bar. */
export function createFloatingWindow(doc: Document, options: FloatingWindowOptions): FloatingWindow {
  const win = doc.defaultView!;
  const viewport = () => ({ width: win.innerWidth, height: win.innerHeight });
  // localStorage が使えない環境（設定で無効、容量超過）でも、記憶しないだけで動かす。
  const storage = {
    load(): Rect | null {
      if (!options.storageKey) return null;
      try {
        return parseStoredRect(win.localStorage.getItem(options.storageKey));
      } catch {
        return null;
      }
    },
    save(rect: Rect) {
      if (!options.storageKey) return;
      try {
        win.localStorage.setItem(options.storageKey, serializeRect(rect));
      } catch {
        // 記憶できなくても編集は続けられる。
      }
    },
  };
  // 折りたたみ中も展開時の大きさを持ち続け、開いたときに戻す。
  let expanded = storage.load() ?? defaultRect(viewport());
  let collapsed = false;

  const root = doc.createElement("div");
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-label", options.title);
  root.style.cssText = `position:fixed;z-index:2147483647;display:flex;flex-direction:column;box-sizing:border-box;border:1px solid ${CHROME.border};border-radius:8px;background:${CHROME.background};color:${CHROME.foreground};box-shadow:0 8px 48px #0008`;

  // タイトルバーの高さは、折りたたみ時の外枠 TITLE_BAR_HEIGHT から上下の枠線 1px ずつを引いた値にする。
  const titleBar = doc.createElement("div");
  titleBar.tabIndex = 0;
  titleBar.setAttribute(
    "aria-label",
    `${options.title}: arrow keys move, Alt+arrow keys resize, Escape or Ctrl+Shift+G returns to the editor`,
  );
  titleBar.style.cssText = `flex:none;display:flex;align-items:center;gap:4px;height:${TITLE_BAR_HEIGHT - 2}px;padding:0 4px 0 10px;box-sizing:border-box;cursor:move;user-select:none;touch-action:none;font:12px system-ui;border-radius:8px 8px 0 0;outline-offset:-2px`;
  const title = doc.createElement("span");
  title.textContent = options.title;
  title.style.cssText = `flex:1;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;color:${CHROME.muted}`;
  const collapseButton = chromeButton(doc, "", "");
  const closeButton = chromeButton(doc, "×", "Close editor");
  closeButton.style.fontSize = "18px";
  closeButton.style.marginRight = "4px";
  titleBar.append(title, collapseButton, closeButton);

  const body = doc.createElement("div");
  body.style.cssText = "flex:1;min-height:0;overflow:hidden;border-radius:0 0 7px 7px";

  const handles = HANDLES.map(({ edges, cursor, css }) => {
    const handle = doc.createElement("div");
    handle.style.cssText = `position:absolute;${css};cursor:${cursor};touch-action:none;z-index:1`;
    handle.dataset.edges = Object.keys(edges).join(" ");
    return { handle, edges };
  });
  root.append(titleBar, body, ...handles.map(({ handle }) => handle));

  // expanded は利用者が決めた位置と大きさのまま持つ。画面が一時的に狭くなっても、戻れば元の大きさで出す。
  // 折りたたみ中は展開時の高さで収めない。収めるとタイトルバーを画面下端に置けなくなる。
  const shownRect = () => (collapsed ? collapsedRect(expanded, viewport()) : fitInViewport(expanded, viewport()));
  const place = () => {
    const shown = shownRect();
    Object.assign(root.style, {
      left: `${shown.x}px`,
      top: `${shown.y}px`,
      width: `${shown.width}px`,
      height: `${shown.height}px`,
    });
  };

  const syncCollapsed = () => {
    body.style.display = collapsed ? "none" : "";
    for (const { handle } of handles) handle.style.display = collapsed ? "none" : "";
    const label = collapsed ? "Expand editor" : "Collapse editor";
    collapseButton.textContent = collapsed ? "▢" : "–";
    collapseButton.setAttribute("aria-label", label);
    collapseButton.title = label;
    collapseButton.setAttribute("aria-expanded", String(!collapsed));
  };

  const setCollapsed = (value: boolean) => {
    if (value === collapsed) return;
    // 端末にフォーカスが残ったまま隠れると、キー入力の行き先が見えなくなる。
    const hadFocus = body.contains(doc.activeElement);
    collapsed = value;
    syncCollapsed();
    place();
    if (collapsed && hadFocus) collapseButton.focus();
    if (!collapsed) options.onFocusContent?.();
  };

  const startDrag = (event: PointerEvent, target: HTMLElement, update: (dx: number, dy: number, start: Rect) => Rect) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const start = { ...expanded };
    const originX = event.clientX;
    const originY = event.clientY;
    let moved = false;
    target.setPointerCapture(event.pointerId);
    const move = (e: PointerEvent) => {
      moved ||= e.clientX !== originX || e.clientY !== originY;
      expanded = update(e.clientX - originX, e.clientY - originY, start);
      place();
    };
    const end = () => {
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", end);
      target.removeEventListener("pointercancel", end);
      if (target.hasPointerCapture(event.pointerId)) target.releasePointerCapture(event.pointerId);
      // ドラッグ後は端末で入力を続けられるよう、フォーカスを動かさない。クリックだけならキー操作用にタイトルバーへ移す。
      if (!moved && target === titleBar) titleBar.focus({ preventScroll: true });
      if (moved) storage.save(expanded);
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", end);
    target.addEventListener("pointercancel", end);
  };

  const moveBy = (dx: number, dy: number, start: Rect) => {
    const shown = collapsed ? collapsedRect(start, viewport()) : fitInViewport(start, viewport());
    const moved = moveRect(shown, dx, dy, viewport());
    return {
      ...start,
      x: moved.x !== shown.x ? moved.x : start.x,
      y: moved.y !== shown.y ? moved.y : start.y,
    };
  };

  const resizeBy = (edges: Edges, dx: number, dy: number, start: Rect): Rect => {
    const shown = fitInViewport(start, viewport());
    const resized = resizeRect(shown, edges, dx, dy, viewport());
    // 画面端や最小サイズで止まった軸は、表示寸法を記憶寸法に上書きしない。
    const horizontal = resized.width !== shown.width;
    const vertical = resized.height !== shown.height;
    return {
      x: horizontal ? resized.x : start.x,
      y: vertical ? resized.y : start.y,
      width: horizontal ? resized.width : start.width,
      height: vertical ? resized.height : start.height,
    };
  };

  titleBar.addEventListener("pointerdown", (event) => {
    if ((event.target as Element).closest("button")) return;
    startDrag(event, titleBar, moveBy);
  });
  for (const { handle, edges } of handles) {
    handle.addEventListener("pointerdown", (event) =>
      startDrag(event, handle, (dx, dy, start) => resizeBy(edges, dx, dy, start)),
    );
  }

  titleBar.addEventListener("keydown", (event) => {
    if (event.target !== titleBar) return;
    const delta = arrowDelta(event);
    if (delta) {
      event.preventDefault();
      // 折りたたみ中は大きさを変えられないので、Alt+矢印では何もしない。
      if (event.altKey && collapsed) return;
      expanded = event.altKey
        ? resizeBy({ right: true, bottom: true }, delta[0], delta[1], expanded)
        : moveBy(delta[0], delta[1], expanded);
      place();
      storage.save(expanded);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setCollapsed(!collapsed);
    }
  });
  // タイトルバーとボタンから、キーボードだけで端末に戻れるようにする。
  for (const element of [titleBar, collapseButton, closeButton] as HTMLElement[]) {
    element.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" && !isWindowFocusKey(event) && !options.isFocusContentKey?.(event)) return;
      event.preventDefault();
      if (collapsed) setCollapsed(false);
      else options.onFocusContent?.();
    });
  }
  collapseButton.addEventListener("click", () => setCollapsed(!collapsed));
  closeButton.addEventListener("click", () => options.onClose());

  for (const element of [titleBar, collapseButton, closeButton]) {
    element.addEventListener("focus", () => (element.style.outline = `2px solid ${CHROME.ring}`));
    element.addEventListener("blur", () => (element.style.outline = ""));
  }

  // 中身で打ったキーは、ページのショートカットや入力欄に届かないよう止める。
  for (const type of ["keydown", "keypress", "keyup"]) {
    root.addEventListener(type, (event) => {
      event.stopPropagation();
    });
  }

  const onViewportResize = () => place();
  win.addEventListener("resize", onViewportResize);

  syncCollapsed();
  place();
  doc.body.append(root);

  return {
    root,
    body,
    setCollapsed,
    focusTitleBar: () => titleBar.focus({ preventScroll: true }),
    dispose() {
      win.removeEventListener("resize", onViewportResize);
      root.remove();
    },
  };
}
