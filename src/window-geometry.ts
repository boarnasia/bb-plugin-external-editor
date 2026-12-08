export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Edges {
  left?: boolean;
  right?: boolean;
  top?: boolean;
  bottom?: boolean;
}

export const TITLE_BAR_HEIGHT = 32;
export const MIN_SIZE: Size = { width: 320, height: 160 };

function finite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

export function defaultRect(viewport: Size): Rect {
  const x = Math.round(viewport.width * 0.04);
  const y = Math.round(viewport.height * 0.04);
  return fitInViewport({ x, y, width: viewport.width - 2 * x, height: viewport.height - 2 * y }, viewport);
}

// ウィンドウ全体を画面内に収め、見失わないようにする。画面が最小サイズより小さいときは画面に合わせる。
export function fitInViewport(rect: Rect, viewport: Size, min: Size = MIN_SIZE): Rect {
  const vw = Math.max(0, finite(viewport.width, 0));
  const vh = Math.max(0, finite(viewport.height, 0));
  const width = Math.min(Math.max(finite(rect.width, vw), min.width), vw);
  const height = Math.min(Math.max(finite(rect.height, vh), min.height), vh);
  return {
    x: clamp(finite(rect.x, 0), 0, vw - width),
    y: clamp(finite(rect.y, 0), 0, vh - height),
    width,
    height,
  };
}

export function moveRect(start: Rect, dx: number, dy: number, viewport: Size): Rect {
  return fitInViewport({ ...start, x: start.x + dx, y: start.y + dy }, viewport, {
    width: 0,
    height: 0,
  });
}

export function resizeRect(start: Rect, edges: Edges, dx: number, dy: number, viewport: Size, min: Size = MIN_SIZE): Rect {
  const minWidth = Math.min(min.width, viewport.width);
  const minHeight = Math.min(min.height, viewport.height);
  let left = start.x;
  let right = start.x + start.width;
  let top = start.y;
  let bottom = start.y + start.height;
  if (edges.left) left = clamp(left + dx, 0, right - minWidth);
  if (edges.right) right = clamp(right + dx, left + minWidth, viewport.width);
  if (edges.top) top = clamp(top + dy, 0, bottom - minHeight);
  if (edges.bottom) bottom = clamp(bottom + dy, top + minHeight, viewport.height);
  return fitInViewport({ x: left, y: top, width: right - left, height: bottom - top }, viewport, min);
}

export function collapsedRect(rect: Rect, viewport: Size): Rect {
  return fitInViewport({ ...rect, height: TITLE_BAR_HEIGHT }, viewport, {
    width: MIN_SIZE.width,
    height: TITLE_BAR_HEIGHT,
  });
}

// 保存するのは位置と大きさの数値だけ。壊れた値や別の形の値は読み捨てる。
export function parseStoredRect(raw: string | null): Rect | null {
  if (raw === null) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const keys = Object.keys(value);
  if (keys.length !== 4 || !["x", "y", "width", "height"].every((key) => keys.includes(key))) return null;
  const { x, y, width, height } = value as Record<string, unknown>;
  if (![x, y, width, height].every((n) => typeof n === "number" && Number.isFinite(n))) return null;
  const rect = { x, y, width, height } as Rect;
  if (rect.width <= 0 || rect.height <= 0) return null;
  return rect;
}

export function serializeRect({ x, y, width, height }: Rect): string {
  return JSON.stringify({
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(width),
    height: Math.round(height),
  });
}

/** Ctrl+Shift+G: xterm.js sends nothing to the editor for it, so it never takes a key from the editor. */
export function isWindowFocusKey(event: Pick<KeyboardEvent, "key" | "ctrlKey" | "shiftKey" | "altKey" | "metaKey">): boolean {
  return event.ctrlKey && event.shiftKey && !event.altKey && !event.metaKey && event.key.toLowerCase() === "g";
}

/** Ctrl+G, the default shortcut of "External Editor: Open Prompt". */
export function isDefaultOpenKey(event: Pick<KeyboardEvent, "key" | "ctrlKey" | "shiftKey" | "altKey" | "metaKey">): boolean {
  return event.ctrlKey && !event.shiftKey && !event.altKey && !event.metaKey && event.key.toLowerCase() === "g";
}
