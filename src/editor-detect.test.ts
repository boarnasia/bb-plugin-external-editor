import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { lookupPosix } from "./editor-detect.ts";

describe.skipIf(process.platform === "win32")("lookupPosix", () => {
  it("reports the editors found even when the last one is missing", async () => {
    const dir = mkdtempSync(join(tmpdir(), "lookup test "));
    try {
      const bin = join(dir, "bin");
      mkdirSync(bin);
      writeFileSync(join(bin, "nvim"), "#!/bin/sh\n", { mode: 0o755 });
      // macOS のログインシェルは PATH を並べ替えるので、設定を読まない shell を使う。
      const shell = join(bin, "plain-shell");
      writeFileSync(shell, '#!/bin/sh\nshift; exec /bin/sh -c "$@"\n', { mode: 0o755 });
      const saved = process.env.PATH;
      process.env.PATH = bin;
      try {
        const paths = await lookupPosix(["nvim", "no-such-editor"], shell);
        expect([...paths]).toEqual([["nvim", join(bin, "nvim")]]);
      } finally {
        process.env.PATH = saved;
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
