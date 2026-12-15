import { mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { setTimeout as delay } from "node:timers/promises";
import { afterEach, beforeEach, expect, it } from "vitest";

import { resolvePluginAssets } from "../src/host/assets.ts";
import { runCli } from "../src/host/cli.ts";
import { withDeckAccess } from "../src/host/deckAccess.ts";

const { scriptsDir } = resolvePluginAssets();
let deck: string;
const file = (path: string) => join(deck, path);
const read = (path: string) => readFile(file(path), "utf8");
const scratch = async () => (await readdir(deck)).filter(s => s.startsWith(".order-"));

beforeEach(async () => {
  deck = await realpath(await mkdtemp(join(tmpdir(), "order-cancel-")));
  await mkdir(file("web/slides"), { recursive: true });
  await mkdir(file("notes"));
  await writeFile(file("notes/speaker-notes.md"), "## Slide 1\nalpha\n## Slide 2\nbeta\n");
  await writeFile(file("web/slides/s01.html"), "<p>alpha</p>");
  await writeFile(file("web/slides/s02.html"), "<p>beta</p>");
  await runCli("python3", join(scriptsDir, "deck_shell.py"),
    ["--slides-dir", file("web/slides"), "--out", file("web/index.html")], deck);
});

afterEach(async () => rm(deck, { recursive: true, force: true }));

it.each(["cancel", "timeout", "forced timeout", "kill"])("recovers on %s after a real publication rename", async mode => {
  const before = await Promise.all(["web/slides/s01.html", "web/slides/s02.html", "notes/speaker-notes.md",
    "web/index.html"].map(read));
  const wrapper = file("pause.py");
  const marker = mode === "kill" ? "notes/speaker-notes.md" : "web/slides/s01.html";
  await writeFile(wrapper, `from pathlib import Path
import sys, time, os, signal
sys.path.insert(0, ${JSON.stringify(scriptsDir)})
import manage_slides
original = Path.replace
def pause(src, dst):
    value = original(src, dst)
    if Path(dst) == Path(${JSON.stringify(file(marker))}):
        Path("published").touch()
        if "${mode}" == "kill":
            os.kill(os.getpid(), signal.SIGKILL)
        if "${mode}" == "forced timeout":
            signal.signal(signal.SIGTERM, signal.SIG_IGN)
        time.sleep(20)
    return value
Path.replace = pause
sys.exit(manage_slides.main())
`);
  const controller = new AbortController();
  const signal = controller.signal;
  const run = () => runCli("python3", wrapper,
    ["--deck", deck, "--layer", "slides", "--action", "reorder", "--order", "2,1"], deck,
    { timeout: mode.includes("timeout") ? 1500 : 10000, signal });
  // A dead host cannot run its finally block. Simulate it by bypassing the
  // queue only for this case. The next host must detect the journal itself.
  const result = (mode === "kill" ? run() : withDeckAccess(deck, signal, run)).catch(err => err.message);
  for (let i = 0; i < 250 && !(await readdir(deck)).includes("published"); i++) await delay(20);
  expect(await readdir(deck)).toContain("published");
  if (mode === "cancel") controller.abort(new Error("cancelled mid-rename"));
  const error = await result;
  expect(typeof error).toBe("string");
  if (mode !== "kill") expect(error).toContain(mode === "cancel" ? "cancelled" : "timeout");
  expect(await scratch()).toHaveLength(mode === "kill" ? 1 : 0);
  for (let i = 0; i < 2; i++) {
    await withDeckAccess(deck, undefined, async () => {
      expect(await Promise.all(["web/slides/s01.html", "web/slides/s02.html", "notes/speaker-notes.md",
        "web/index.html"].map(read))).toEqual(before);
      expect(await scratch()).toEqual([]);
    });
  }
}, 20000);
