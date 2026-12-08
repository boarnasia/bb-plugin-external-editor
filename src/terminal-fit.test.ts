import { describe, expect, it } from "vitest";
import { fitUntilStable } from "./terminal-fit.ts";

// The column count one fit proposes depends on the current one, as in xterm.js:
// 703 px available, cell width = round(cols * 8.68) / cols.
function fakeTerminal(cols: number, rows = 20) {
  const terminal = { cols, rows, fits: 0 };
  const fit = {
    fit() {
      terminal.fits++;
      const cell = Math.round(terminal.cols * 8.68) / terminal.cols;
      terminal.cols = Math.floor(703 / cell);
    },
  };
  return { terminal, fit };
}

describe("fitUntilStable", () => {
  it("does not stay one column short after growing from a small size", () => {
    const { terminal, fit } = fakeTerminal(67);
    fit.fit();
    expect(terminal.cols).toBe(80);
    fitUntilStable(terminal, fit);
    expect(terminal.cols).toBe(81);
  });

  it("stops after one fit when the size does not change", () => {
    const { terminal, fit } = fakeTerminal(81);
    fitUntilStable(terminal, fit);
    expect(terminal.fits).toBe(1);
  });

  it("gives up after the maximum number of tries", () => {
    const terminal = { cols: 10, rows: 10 };
    let fits = 0;
    fitUntilStable(terminal, { fit: () => ((terminal.cols = terminal.cols === 10 ? 11 : 10), fits++) });
    expect(fits).toBe(3);
  });
});
