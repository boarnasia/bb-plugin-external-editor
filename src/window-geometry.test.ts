import { describe, expect, it } from "vitest";
import {
  collapsedRect,
  defaultRect,
  fitInViewport,
  isWindowFocusKey,
  MIN_SIZE,
  moveRect,
  parseStoredRect,
  resizeRect,
  serializeRect,
  TITLE_BAR_HEIGHT,
  type Rect,
} from "./window-geometry.ts";

const viewport = { width: 1280, height: 800 };
const inside = (rect: Rect, vp = viewport) =>
  rect.x >= 0 && rect.y >= 0 && rect.x + rect.width <= vp.width && rect.y + rect.height <= vp.height;

describe("defaultRect", () => {
  it("keeps the 4vh / 4vw inset", () => {
    expect(defaultRect(viewport)).toEqual({ x: 51, y: 32, width: 1178, height: 736 });
  });
});

describe("moveRect", () => {
  const start = { x: 100, y: 100, width: 600, height: 400 };

  it("moves by the pointer delta", () => {
    expect(moveRect(start, 30, -20, viewport)).toEqual({ ...start, x: 130, y: 80 });
  });

  it.each([
    [-5000, 0],
    [5000, 0],
    [0, -5000],
    [0, 5000],
    [5000, 5000],
  ])("never leaves the viewport (dx %i, dy %i)", (dx, dy) => {
    const moved = moveRect(start, dx, dy, viewport);
    expect(inside(moved)).toBe(true);
    expect(moved.width).toBe(600);
    expect(moved.height).toBe(400);
  });
});

describe("resizeRect", () => {
  const start = { x: 100, y: 100, width: 600, height: 400 };

  it("moves only the dragged edges", () => {
    expect(resizeRect(start, { right: true, bottom: true }, 50, 40, viewport)).toEqual({
      x: 100,
      y: 100,
      width: 650,
      height: 440,
    });
    expect(resizeRect(start, { left: true, top: true }, 50, 40, viewport)).toEqual({
      x: 150,
      y: 140,
      width: 550,
      height: 360,
    });
  });

  it("stops at the minimum size without moving the opposite edge", () => {
    const shrunk = resizeRect(start, { left: true, top: true }, 5000, 5000, viewport);
    expect(shrunk.width).toBe(MIN_SIZE.width);
    expect(shrunk.height).toBe(MIN_SIZE.height);
    expect(shrunk.x + shrunk.width).toBe(700);
    expect(shrunk.y + shrunk.height).toBe(500);
  });

  it("stops at the viewport edges", () => {
    const grown = resizeRect(start, { left: true, top: true, right: true, bottom: true }, 5000, 5000, viewport);
    expect(inside(grown)).toBe(true);
    const pulled = resizeRect(start, { left: true, top: true }, -5000, -5000, viewport);
    expect(pulled).toEqual({ x: 0, y: 0, width: 700, height: 500 });
  });
});

describe("fitInViewport", () => {
  it("brings a window back after the viewport shrinks", () => {
    const rect = { x: 900, y: 600, width: 600, height: 400 };
    const small = { width: 1024, height: 640 };
    const fitted = fitInViewport(rect, small);
    expect(inside(fitted, small)).toBe(true);
    expect(fitted).toEqual({ x: 424, y: 240, width: 600, height: 400 });
  });

  it("shrinks a window larger than the viewport", () => {
    expect(fitInViewport({ x: 0, y: 0, width: 2000, height: 2000 }, viewport)).toEqual({
      x: 0,
      y: 0,
      width: 1280,
      height: 800,
    });
  });

  it("lets a viewport smaller than the minimum win", () => {
    const tiny = { width: 200, height: 100 };
    expect(fitInViewport({ x: 50, y: 50, width: 600, height: 400 }, tiny)).toEqual({
      x: 0,
      y: 0,
      width: 200,
      height: 100,
    });
  });

  it("replaces values that are not numbers", () => {
    const fitted = fitInViewport({ x: Number.NaN, y: Infinity, width: Number.NaN, height: -Infinity }, viewport);
    expect(inside(fitted)).toBe(true);
    expect(Object.values(fitted).every(Number.isFinite)).toBe(true);
  });
});

describe("collapsedRect", () => {
  it("keeps the position and width, with the title bar height", () => {
    expect(collapsedRect({ x: 100, y: 100, width: 600, height: 400 }, viewport)).toEqual({
      x: 100,
      y: 100,
      width: 600,
      height: TITLE_BAR_HEIGHT,
    });
  });

  it("can sit at the bottom edge without the expanded height", () => {
    const rect = collapsedRect({ x: 100, y: 790, width: 600, height: 400 }, viewport);
    expect(rect.y).toBe(800 - TITLE_BAR_HEIGHT);
  });

  it("restores the size before collapsing when expanded again", () => {
    const expanded = { x: 100, y: 700, width: 600, height: 400 };
    const collapsed = collapsedRect(expanded, viewport);
    const restored = fitInViewport({ ...expanded, x: collapsed.x, y: collapsed.y }, viewport);
    expect(restored.width).toBe(600);
    expect(restored.height).toBe(400);
    expect(inside(restored)).toBe(true);
  });
});

describe("stored position and size", () => {
  it("round-trips whole pixels only", () => {
    const raw = serializeRect({ x: 10.4, y: 20.6, width: 600, height: 400 });
    expect(JSON.parse(raw)).toEqual({ x: 10, y: 21, width: 600, height: 400 });
    expect(parseStoredRect(raw)).toEqual({ x: 10, y: 21, width: 600, height: 400 });
  });

  it.each([
    null,
    "",
    "not json",
    "null",
    "42",
    '"text"',
    "[1,2,3,4]",
    "{}",
    '{"x":"1","y":2,"width":300,"height":200}',
    '{"x":1,"y":2,"width":0,"height":200}',
    '{"x":1,"y":2,"width":300,"height":-5}',
    '{"x":1e999,"y":2,"width":300,"height":200}',
    '{"x":1,"y":2,"width":300}',
    '{"x":1,"y":2,"width":300,"height":200,"draft":"secret"}',
  ])("ignores a broken value: %s", (raw) => {
    expect(parseStoredRect(raw)).toBeNull();
  });

  it("fits a value saved on a larger screen", () => {
    const stored = parseStoredRect('{"x":2400,"y":1300,"width":1800,"height":1100}')!;
    expect(inside(fitInViewport(stored, viewport))).toBe(true);
  });
});

describe("isWindowFocusKey", () => {
  const key = (key: string, mods: Partial<Record<"ctrlKey" | "shiftKey" | "altKey" | "metaKey", boolean>>) => ({
    key,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    metaKey: false,
    ...mods,
  });

  it("is Ctrl+Shift+G only", () => {
    expect(isWindowFocusKey(key("G", { ctrlKey: true, shiftKey: true }))).toBe(true);
    expect(isWindowFocusKey(key("g", { ctrlKey: true }))).toBe(false);
    expect(isWindowFocusKey(key("G", { shiftKey: true }))).toBe(false);
    expect(isWindowFocusKey(key("G", { ctrlKey: true, shiftKey: true, altKey: true }))).toBe(false);
    expect(isWindowFocusKey(key("G", { ctrlKey: true, shiftKey: true, metaKey: true }))).toBe(false);
    expect(isWindowFocusKey(key("Escape", { ctrlKey: true, shiftKey: true }))).toBe(false);
  });
});
