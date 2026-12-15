import { mkdir, readdir, realpath, rename, rm, stat } from "node:fs/promises";
import { dirname, join, relative, sep } from "node:path";
import { randomUUID } from "node:crypto";
import { z } from "zod";

import type { ResolvedPluginAssets } from "./assets.ts";
import { CliFailure, runCli } from "./cli.ts";
import { assertAbsoluteWorkspace, resolveConfinedWorkspacePath } from "./decks.ts";
import { resolveBestPython } from "./doctor.ts";
import type { CompileDeckPptxResult } from "../shared/types.ts";

async function statIfPresent(path: string) {
  try {
    return await stat(path);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw err;
  }
}

const assembly = z.looseObject({
  ok: z.literal(true), slide_count: z.int().positive(), bytes: z.int().positive(),
  effective_tokens: z.record(z.string(), z.string()),
  canvas: z.object({ width: z.int().positive(), height: z.int().positive(), ratio: z.string() }),
});

export async function maybeRebuildIndexFromSlides(options: {
  pythonBin: string | (() => Promise<string | null>);
  scriptsDir: string;
  deckAbs: string;
  htmlAbs: string;
  workspaceRoot?: string;
  signal?: AbortSignal;
  force?: boolean;
}) {
  options.signal?.throwIfAborted();
  const root = await realpath(options.workspaceRoot ?? options.deckAbs);
  const deck = await realpath(options.deckAbs);
  if (deck !== root && !deck.startsWith(`${root}${sep}`)) throw new Error("Deck path escapes workspace");
  const html = await resolveConfinedWorkspacePath(deck, "web/index.html");
  const slides = await resolveConfinedWorkspacePath(deck, "web/slides");
  const theme = await resolveConfinedWorkspacePath(deck, "web/theme.json");
  const dir = await statIfPresent(slides);
  if (!dir) {
    if (options.force) throw new Error("Missing web/slides directory");
    return null; // Standalone HTML deck.
  }
  const names = (await readdir(slides)).filter((name) =>
    !name.startsWith(".") && name.toLowerCase() !== "index.html" && /\.(html?|json)$/i.test(name));
  if (!names.length) throw new Error("web/slides contains no fragments. Refusing to use an old index.");
  const themeInfo = await statIfPresent(theme);
  let newest = Math.max(dir.mtimeMs, themeInfo?.mtimeMs ?? 0);
  for (const name of names) {
    const file = await resolveConfinedWorkspacePath(deck, join("web", "slides", name));
    newest = Math.max(newest, (await stat(file)).mtimeMs);
  }
  const index = await statIfPresent(html);
  if (!options.force && index?.size && newest <= index.mtimeMs) return null;
  const bin = typeof options.pythonBin === "function" ? await options.pythonBin() : options.pythonBin;
  if (!bin) throw new Error("Python 3.10+ required to rebuild web/index.html");
  const candidate = join(dirname(html), `.deck-${randomUUID()}.html`);
  try {
    const args = ["--slides-dir", slides, "--out", candidate];
    if (themeInfo) args.push("--theme", theme);
    const { result, exitCode } = await runCli(bin, join(options.scriptsDir, "deck_shell.py"), args, deck,
      { signal: options.signal });
    const data = assembly.parse(result);
    if (data.bytes !== (await stat(candidate)).size) throw new Error("Incomplete HTML candidate");
    options.signal?.throwIfAborted();
    await rename(candidate, html);
    return { ...data, exitCode, out: html };
  } finally {
    await rm(candidate, { force: true });
  }
}

export async function compileDeckToPptx(options: {
  assets: ResolvedPluginAssets;
  workspaceRoot: string;
  deckRelPath: string;
  outRelPath?: string;
  signal?: AbortSignal;
}): Promise<CompileDeckPptxResult> {
  const started = Date.now();
  const root = await realpath(assertAbsoluteWorkspace(options.workspaceRoot));
  const deckRelPath = options.deckRelPath.trim() || ".";
  const deckAbs = await resolveConfinedWorkspacePath(root, deckRelPath);
  const htmlPath = await resolveConfinedWorkspacePath(deckAbs, "web/index.html");
  const outPath = await resolveConfinedWorkspacePath(root, options.outRelPath ?? join(deckRelPath, "dist/deck.pptx"));
  if (!/\.pptx$/i.test(outPath)) throw new Error("outRelPath must end in .pptx");
  const pptxRelPath = relative(root, outPath).split(sep).join("/");
  const common = { deckRelPath, htmlPath, outPath, pptxRelPath };
  const candidate = join(dirname(outPath), `.compile-${randomUUID()}.pptx`);
  try {
    const py = await resolveBestPython(options.assets, options.signal);
    if (!py) throw new Error("Python 3.10+ required. Run oil_slide_doctor.");
    await maybeRebuildIndexFromSlides({
      pythonBin: py.bin, scriptsDir: options.assets.scriptsDir, deckAbs, htmlAbs: htmlPath,
      workspaceRoot: root, signal: options.signal,
    });
    if (!(await statIfPresent(htmlPath))?.isFile()) throw new Error(`Missing HTML deck entry: ${htmlPath}`);
    await resolveConfinedWorkspacePath(deckAbs, "notes/speaker-notes.md");
    await mkdir(dirname(outPath), { recursive: true });
    const { result, stderr, exitCode } = await runCli(py.bin, join(options.assets.scriptsDir, "html_to_pptx.py"),
      ["--html", htmlPath, "--out", candidate, "--audit"], deckAbs, { signal: options.signal, timeout: 300_000 });
    const data = z.looseObject({
      audit: z.looseObject({ ok: z.literal(true), issues: z.array(z.string()).length(0) }),
      bytes: z.int().positive(), slide_count: z.int().positive(),
    }).parse(result);
    if ((await stat(candidate)).size !== data.bytes) throw new Error("Incomplete PPTX candidate");
    options.signal?.throwIfAborted();
    await rename(candidate, outPath);
    return { ...common, ok: true, exitCode, durationMs: Date.now()-started,
      stdout: JSON.stringify({ ...data, out: outPath, audit: { ...data.audit, pptx_path: outPath } }), stderr };
  } catch (err) {
    options.signal?.throwIfAborted();
    return { ...common, ok: false, durationMs: Date.now()-started,
      exitCode: err instanceof CliFailure ? err.exitCode : null,
      stdout: err instanceof CliFailure ? JSON.stringify(err.receipt) : "",
      stderr: err instanceof CliFailure ? err.stderr : "",
      error: err instanceof Error ? err.message : String(err) };
  } finally {
    await rm(candidate, { force: true });
  }
}
