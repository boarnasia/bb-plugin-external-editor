// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { createFloatingWindow } from "./floating-window.ts";

const originalWidth = window.innerWidth;
const originalHeight = window.innerHeight;
const resizeViewport = (width: number, height: number) => {
  Object.defineProperty(window, "innerWidth", { configurable: true, value: width });
  Object.defineProperty(window, "innerHeight", { configurable: true, value: height });
  window.dispatchEvent(new Event("resize"));
};

afterEach(() => {
  document.body.innerHTML = "";
  resizeViewport(originalWidth, originalHeight);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("floating window movement", () => {
  it.each(["keyboard", "pointer"])("preserves chosen dimensions after %s movement on a smaller screen", (method) => {
    resizeViewport(1000, 800);
    const saved = new Map<string, string>([["geometry", JSON.stringify({ x: 20, y: 20, width: 900, height: 600 })]]);
    vi.stubGlobal("localStorage", { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => saved.set(key, value) });
    const floating = createFloatingWindow(document, { title: "Editor", storageKey: "geometry", onClose() {} });
    const title = floating.root.firstElementChild as HTMLElement;
    resizeViewport(500, 700);
    if (method === "keyboard") {
      title.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
    } else {
      title.setPointerCapture = () => {};
      title.hasPointerCapture = () => false;
      title.dispatchEvent(new PointerEvent("pointerdown", { button: 0, pointerId: 1, clientY: 20, bubbles: true }));
      title.dispatchEvent(new PointerEvent("pointermove", { pointerId: 1, clientY: 36, bubbles: true }));
      title.dispatchEvent(new PointerEvent("pointerup", { pointerId: 1, clientY: 36, bubbles: true }));
    }
    expect(floating.root.style.width).toBe("500px");
    expect(JSON.parse(saved.get("geometry")!)).toMatchObject({ width: 900, height: 600, y: 36 });
    resizeViewport(1000, 800);
    expect(floating.root.style.width).toBe("900px");
    expect(floating.root.style.height).toBe("600px");
    expect(floating.root.style.top).toBe("36px");
    floating.dispose();
  });
});

describe("floating window resizing", () => {
  it.each([
    ["keyboard", "vertical"], ["pointer", "vertical"],
    ["keyboard", "horizontal"], ["pointer", "horizontal"],
  ])("preserves the other dimension after %s %s resize on a smaller screen", (method, axis) => {
    resizeViewport(1000, 800);
    const saved = new Map<string, string>([["geometry", JSON.stringify({ x: 20, y: 20, width: 900, height: 600 })]]);
    vi.stubGlobal("localStorage", { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => saved.set(key, value) });
    const floating = createFloatingWindow(document, { title: "Editor", storageKey: "geometry", onClose() {} });
    const vertical = axis === "vertical";
    resizeViewport(vertical ? 500 : 1000, vertical ? 800 : 400);
    if (method === "keyboard") {
      const title = floating.root.firstElementChild as HTMLElement;
      title.dispatchEvent(new KeyboardEvent("keydown", { key: vertical ? "ArrowDown" : "ArrowRight", altKey: true, bubbles: true, cancelable: true }));
    } else {
      const handle = floating.root.querySelector<HTMLElement>(`[data-edges="${vertical ? "bottom" : "right"}"]`)!;
      handle.setPointerCapture = () => {};
      handle.hasPointerCapture = () => false;
      handle.dispatchEvent(new PointerEvent("pointerdown", { button: 0, pointerId: 1, bubbles: true }));
      handle.dispatchEvent(new PointerEvent("pointermove", { pointerId: 1, clientX: vertical ? 0 : 16, clientY: vertical ? 16 : 0, bubbles: true }));
      handle.dispatchEvent(new PointerEvent("pointerup", { pointerId: 1, bubbles: true }));
    }
    const expected = { width: vertical ? 900 : 916, height: vertical ? 616 : 600 };
    expect(JSON.parse(saved.get("geometry")!)).toMatchObject(expected);
    resizeViewport(1000, 800);
    expect(floating.root.style.width).toBe(`${expected.width}px`);
    expect(floating.root.style.height).toBe(`${expected.height}px`);
    floating.dispose();
  });
});

describe("resize at viewport boundaries", () => {
  it.each([
    { method: "keyboard", axis: "horizontal" }, { method: "pointer", axis: "horizontal" },
    { method: "keyboard", axis: "vertical" }, { method: "pointer", axis: "vertical" },
    { method: "corner", axis: "horizontal" }, { method: "corner", axis: "vertical" },
    { method: "corner", axis: "both" },
  ])("keeps dimensions on blocked axes: $method, $axis", ({ method, axis }) => {
    resizeViewport(1000, 800);
    const saved = new Map<string, string>([["geometry", JSON.stringify({ x: 20, y: 20, width: 900, height: 600 })]]);
    vi.stubGlobal("localStorage", { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => saved.set(key, value) });
    const floating = createFloatingWindow(document, { title: "Editor", storageKey: "geometry", onClose() {} });
    resizeViewport(axis === "vertical" ? 1000 : 500, axis === "horizontal" ? 800 : 400);
    if (method === "keyboard") {
      const title = floating.root.firstElementChild as HTMLElement;
      title.dispatchEvent(new KeyboardEvent("keydown", { key: axis === "horizontal" ? "ArrowRight" : "ArrowDown", altKey: true, bubbles: true, cancelable: true }));
    } else {
      const edge = method === "corner" ? "bottom right" : axis === "horizontal" ? "right" : "bottom";
      const handle = floating.root.querySelector<HTMLElement>(`[data-edges="${edge}"]`)!;
      handle.setPointerCapture = () => {};
      handle.hasPointerCapture = () => false;
      handle.dispatchEvent(new PointerEvent("pointerdown", { button: 0, pointerId: 1, bubbles: true }));
      handle.dispatchEvent(new PointerEvent("pointermove", { pointerId: 1, clientX: axis === "vertical" && method !== "corner" ? 0 : 16, clientY: axis === "horizontal" && method !== "corner" ? 0 : 16, bubbles: true }));
      handle.dispatchEvent(new PointerEvent("pointerup", { pointerId: 1, bubbles: true }));
    }
    const expected = {
      x: 20,
      y: 20,
      width: method === "corner" && axis === "vertical" ? 916 : 900,
      height: method === "corner" && axis === "horizontal" ? 616 : 600,
    };
    expect(JSON.parse(saved.get("geometry")!)).toMatchObject(expected);
    resizeViewport(1000, 800);
    expect(floating.root.style.width).toBe(`${expected.width}px`);
    expect(floating.root.style.height).toBe(`${expected.height}px`);
    expect(floating.root.style.left).toBe("20px");
    expect(floating.root.style.top).toBe("20px");
    floating.dispose();
  });
});

describe("position and size under viewport constraints", () => {
  it.each([
    { method: "keyboard", constrained: "x", blocked: false, collapsed: false },
    { method: "pointer", constrained: "x", blocked: false, collapsed: false },
    { method: "keyboard", constrained: "y", blocked: false, collapsed: false },
    { method: "pointer", constrained: "y", blocked: false, collapsed: false },
    { method: "keyboard", constrained: "x", blocked: true, collapsed: false },
    { method: "pointer", constrained: "x", blocked: true, collapsed: false },
    { method: "keyboard", constrained: "y", blocked: true, collapsed: false },
    { method: "pointer", constrained: "y", blocked: true, collapsed: false },
    { method: "keyboard", constrained: "x", blocked: false, collapsed: true },
    { method: "pointer", constrained: "x", blocked: false, collapsed: true },
    { method: "keyboard", constrained: "x", blocked: true, collapsed: true },
    { method: "pointer", constrained: "x", blocked: true, collapsed: true },
  ])("preserves unchanged axes after $method move, constrained $constrained, blocked=$blocked, collapsed=$collapsed", ({ method, constrained, blocked, collapsed }) => {
    resizeViewport(1000, 800);
    const original = { x: 20, y: 20, width: 900, height: 600 };
    const saved = new Map([["geometry", JSON.stringify(original)]]);
    vi.stubGlobal("localStorage", { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => saved.set(key, value) });
    const floating = createFloatingWindow(document, { title: "Editor", storageKey: "geometry", onClose() {} });
    if (collapsed) floating.setCollapsed(true);
    resizeViewport(constrained === "x" ? 500 : 1000, constrained === "y" ? 400 : 700);
    const axis = blocked ? constrained : constrained === "x" ? "y" : "x";
    const title = floating.root.firstElementChild as HTMLElement;
    if (method === "keyboard") {
      title.dispatchEvent(new KeyboardEvent("keydown", { key: axis === "x" ? "ArrowRight" : "ArrowDown", bubbles: true, cancelable: true }));
    } else {
      title.setPointerCapture = () => {};
      title.hasPointerCapture = () => false;
      title.dispatchEvent(new PointerEvent("pointerdown", { button: 0, pointerId: 1, bubbles: true }));
      title.dispatchEvent(new PointerEvent("pointermove", { pointerId: 1, clientX: axis === "x" ? 16 : 0, clientY: axis === "y" ? 16 : 0, bubbles: true }));
      title.dispatchEvent(new PointerEvent("pointerup", { pointerId: 1, bubbles: true }));
    }
    const expected = { ...original, ...(blocked ? {} : { [axis]: 36 }) };
    expect(JSON.parse(saved.get("geometry")!)).toEqual(expected);
    if (collapsed) floating.setCollapsed(false);
    resizeViewport(1000, 800);
    expect([floating.root.style.left, floating.root.style.top, floating.root.style.width, floating.root.style.height]).toEqual(
      [`${expected.x}px`, `${expected.y}px`, `${expected.width}px`, `${expected.height}px`],
    );
    floating.dispose();
  });

  it.each(["x", "y"])("keeps the constrained %s axis during a diagonal drag", (constrained) => {
    resizeViewport(1000, 800);
    const original = { x: 20, y: 20, width: 900, height: 600 };
    const saved = new Map([["geometry", JSON.stringify(original)]]);
    vi.stubGlobal("localStorage", { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => saved.set(key, value) });
    const floating = createFloatingWindow(document, { title: "Editor", storageKey: "geometry", onClose() {} });
    resizeViewport(constrained === "x" ? 500 : 1000, constrained === "y" ? 400 : 700);
    const title = floating.root.firstElementChild as HTMLElement;
    title.setPointerCapture = () => {};
    title.hasPointerCapture = () => false;
    title.dispatchEvent(new PointerEvent("pointerdown", { button: 0, pointerId: 1, bubbles: true }));
    title.dispatchEvent(new PointerEvent("pointermove", { pointerId: 1, clientX: 16, clientY: 16, bubbles: true }));
    title.dispatchEvent(new PointerEvent("pointerup", { pointerId: 1, bubbles: true }));
    const expected = { ...original, ...(constrained === "x" ? { y: 36 } : { x: 36 }) };
    expect(JSON.parse(saved.get("geometry")!)).toEqual(expected);
    resizeViewport(1000, 800);
    expect(floating.root.style.left).toBe(`${expected.x}px`);
    expect(floating.root.style.top).toBe(`${expected.y}px`);
    floating.dispose();
  });

  it.each([
    { edge: "left", dx: 16, dy: 0, viewport: [1000, 400], expected: { x: 36, y: 20, width: 884, height: 600 } },
    { edge: "top", dx: 0, dy: 16, viewport: [500, 800], expected: { x: 20, y: 36, width: 900, height: 584 } },
    { edge: "top left", dx: -16, dy: -16, viewport: [500, 400], expected: { x: 20, y: 20, width: 900, height: 600 } },
    { edge: "top left", dx: -16, dy: 16, viewport: [500, 800], expected: { x: 20, y: 36, width: 900, height: 584 } },
  ])("updates only changed axes for $edge resizing", ({ edge, dx, dy, viewport, expected }) => {
    resizeViewport(1000, 800);
    const saved = new Map([["geometry", JSON.stringify({ x: 20, y: 20, width: 900, height: 600 })]]);
    vi.stubGlobal("localStorage", { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => saved.set(key, value) });
    const floating = createFloatingWindow(document, { title: "Editor", storageKey: "geometry", onClose() {} });
    resizeViewport(viewport[0], viewport[1]);
    const handle = floating.root.querySelector<HTMLElement>(`[data-edges="${edge}"]`)!;
    handle.setPointerCapture = () => {};
    handle.hasPointerCapture = () => false;
    handle.dispatchEvent(new PointerEvent("pointerdown", { button: 0, pointerId: 1, bubbles: true }));
    handle.dispatchEvent(new PointerEvent("pointermove", { pointerId: 1, clientX: dx, clientY: dy, bubbles: true }));
    handle.dispatchEvent(new PointerEvent("pointerup", { pointerId: 1, bubbles: true }));
    expect(JSON.parse(saved.get("geometry")!)).toEqual(expected);
    resizeViewport(1000, 800);
    expect([floating.root.style.left, floating.root.style.top, floating.root.style.width, floating.root.style.height]).toEqual(
      [`${expected.x}px`, `${expected.y}px`, `${expected.width}px`, `${expected.height}px`],
    );
    floating.dispose();
  });
});
