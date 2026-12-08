export interface FitTarget {
  readonly cols: number;
  readonly rows: number;
}

/**
 * Fits until the size stops changing, at most `maxTries` times.
 * xterm.js derives the CSS cell width from the rounded canvas width divided by the current
 * column count, so one fit can land one column off depending on the previous size.
 */
export function fitUntilStable(terminal: FitTarget, fit: { fit(): void }, maxTries = 3): void {
  for (let i = 0; i < maxTries; i++) {
    const cols = terminal.cols;
    const rows = terminal.rows;
    fit.fit();
    if (terminal.cols === cols && terminal.rows === rows) return;
  }
}
