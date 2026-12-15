import { mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Context } from "@deepseek-ai/cordis";
import type { ToolDefinition, ToolRunContext } from "@deepseek-ai/dsh-tools";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { resolvePluginAssets } from "../src/host/assets.ts";
import { runCli } from "../src/host/cli.ts";
import { compileDeckToPptx } from "../src/host/compiler.ts";
import { scanWorkspaceDecks } from "../src/host/decks.ts";
import { OilSlideService } from "../src/host/service.ts";
import { registerOilSlideTools } from "../src/host/tools.ts";
import { compileDeckPptxRequestSchema, deckHtmlPreviewRequestSchema } from "../src/shared/schemas.ts";

const assets = resolvePluginAssets();
const signal = new AbortController().signal;
const tools = new Map<string, ToolDefinition>();
let service: OilSlideService;
let dir: string;
let web: string;
let scriptsDir: string;
const exec = (name: string, args: object = {}) =>
  tools.get("oil_slide_"+name)!.execute(args, { signal } as ToolRunContext);

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "oil-action-"));
  web = join(dir, "web");
  scriptsDir = join(dir, "scripts");
  await mkdir(join(web, "slides"), { recursive: true });
  await mkdir(scriptsDir);
  await writeFile(join(web, "slides/s01.html"), '<!-- slide: {"bg":"#111111"} --><p>Cover</p>');
  await writeFile(join(web, "slides/s02.html"), '<div data-media-slot="16:9" data-slot-id="portrait"></div>');
  await writeFile(join(web, "theme.json"), '{"contract":2,"ratio":"9:16","chrome":{"page":{"x":80,"y":1760}}}');
  service = new OilSlideService(new Context(), { defaultWorkspaceRoot: dir }, { ...assets });
  registerOilSlideTools({ tools: { register: tool => {
    tools.set(tool.name, tool);
    return () => tools.delete(tool.name);
  } } }, service);
});

afterEach(async () => {
  tools.clear();
  await rm(dir, { recursive: true, force: true });
});

describe("DSH tool argument and process contracts", () => {
  it("rejects undeclared fields both via the registry schema and direct execution", async () => {
    for (const tool of tools.values()) {
      expect(tool.parameters).toMatchObject({ additionalProperties: false });
      await expect(tool.execute({ typo: 1 }, { signal } as ToolRunContext)).rejects.toThrow(/typo/);
    }
    expect(() => deckHtmlPreviewRequestSchema.parse({ deckRelPath: ".", unknown: true })).toThrow();
    expect(() => compileDeckPptxRequestSchema.parse({ deckRelPath: ".", outRelPath: "web/index.html" })).toThrow();
    await expect(exec("assemble", { deckRelPath: ".." })).resolves.toMatchObject({ ok: false, error: expect.stringMatching(/escapes/) });
    await expect(exec("media_slot", { action: "list", slide: 1 })).resolves.toMatchObject({ ok: false, error: expect.stringContaining("list") });
  });

  it("assembles, fills a real slot, reorders, and reads the resulting deck", async () => {
    await expect(exec("assemble")).resolves.toMatchObject({
      ok: true, exitCode: 0, canvas: { width: 1080, height: 1920 }, effective_tokens: { "--bg": "#111111" },
    });
    await expect(exec("media_slot", { action: "list" })).resolves.toMatchObject({
      ok: true, canvas_width: 1080, slots: [{ slide: 2, slot: 1 }],
    });
    await writeFile(join(dir, "photo.png"), Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2dIAAAAASUVORK5CYII=", "base64"));
    await expect(exec("media_slot", { action: "fill", slide: 2, slot: 1, imageRelPath: "photo.png", fit: "cover" }))
      .resolves.toMatchObject({ ok: true, slot: { status: "filled", fit: "cover" } });
    const request = { layer: "slides", action: "reorder" };
    await expect(exec("manage_slides", { ...request, order: [2, 1] })).resolves.toMatchObject({
      ok: true, page_numbers: { projected: 2, unbound: [] }, orphaned_rules: 0,
    });
    await expect(exec("media_slot", { action: "clear", slide: 1, slot: 1 }))
      .resolves.toMatchObject({ ok: true, slot: { status: "empty" } });
    const seq = service.previewSeq;
    await expect(exec("manage_slides", { ...request, order: [1, 1] }))
      .resolves.toMatchObject({ ok: false, code: "INVALID_SCOPE", exitCode: 1 });
    expect(service.previewSeq).toBe(seq);
    const preview = await service.getDeckHtmlPreview({ deckRelPath: "." });
    expect(preview.slideCount).toBe(2);
    expect(preview.html).toContain('data-oil-owned="chrome"');
  }, 20000);

  it("never previews or exports the old index on an assembly failure", async () => {
    const index = join(web, "index.html");
    await writeFile(index, "old index");
    await writeFile(join(web, "theme.json"), '{"contract":2,"chrome":{"logo":{"height":22}}}');
    const req = { deckRelPath: "." };
    const { utimes } = await import("node:fs/promises");
    await utimes(index, 1, 1);
    await expect(exec("assemble")).resolves.toMatchObject({ ok: false, code: "INVALID_THEME", path: "theme.chrome.logo.height" });
    await expect(exec("verify")).resolves.toMatchObject({ ok: false, verdict: "not_run", error: expect.stringContaining("theme.chrome.logo.height") });
    await expect(service.getDeckHtmlPreview(req)).resolves.toMatchObject({
      found: false, html: "", slideCount: 0, error: expect.stringContaining("theme.chrome.logo.height"),
    });
    await expect(service.getStandaloneDeckHtml(req)).resolves.toMatchObject({
      found: false, html: "", slideCount: 0, error: expect.stringContaining("theme.chrome.logo.height"),
    });
    await expect(service.compileDeckPptx(req)).resolves.toMatchObject({ ok: false, error: expect.stringContaining("theme.chrome.logo.height") });
    expect(await readFile(index, "utf8")).toBe("old index");
    expect(await readdir(web)).toEqual(expect.arrayContaining(["index.html", "theme.json", "slides"]));
    expect(service.previewSeq).toBe(0);
  }, 20000);

  it("preserves strict verifier failure, structural verdict and unexecuted checks", async () => {
    await exec("assemble");
    const report = {
      ok: false, verification_ok: false, verdict: "fail", structural_ok: false, delivery_ok: false,
      html: { issues: ["CHROME_DRIFT"], chrome_issues: [{ code: "CHROME_DRIFT" }] },
      skipped_checks: [{ check: "pptx_audit" }], degraded_checks: [], soft_issues: [],
      canvas: { width: 1080, height: 1920 }, slide_count: 2,
    };
    Object.assign(service.assets, { scriptsDir });
    const script = join(scriptsDir, "verify_deck.py");
    const fixture = async (data: object) => writeFile(script,
      `import sys\nassert '--skip-pptx' in sys.argv and '--json' in sys.argv\nprint('${JSON.stringify(data)}')\nsys.exit(1)`);
    await fixture(report);
    await expect(exec("verify")).resolves.toMatchObject({ ...report, exitCode: 1 });
    await fixture({ ...report, structural_ok: true, delivery_ok: true, verdict: "pass",
      html: { issues: [], chrome_issues: [] }, soft_issues: ["Compare background"] });
    await expect(exec("verify")).resolves.toMatchObject({ ok: false, verdict: "pass", exitCode: 1, delivery_ok: true });
    await fixture({ ok: true, verdict: "pass" });
    await expect(exec("verify")).resolves.toMatchObject({
    ok: false, verdict: "not_run", structural_ok: false, verification_ok: false, delivery_ok: false, exitCode: 1,
  });
  }, 15000);

  it("rejects truncation, timeout, cancellation and nonzero exits even with plausible JSON", async () => {
    const script = join(dir, "stub.mjs");
    const invoke = (limits = {}) => runCli(process.execPath, script, [], dir, limits);
    await writeFile(script, 'console.log(\'{"ok":true\')');
    await expect(invoke()).rejects.toThrow(/malformed JSON/);
    await writeFile(script, 'console.log(JSON.stringify({ ok: true, text: "x".repeat(4096) }))');
    await expect(invoke({ maxBuffer: 100 })).rejects.toThrow(/buffer/);
    await writeFile(script, 'console.log(JSON.stringify({ok:true})); process.exitCode = 7');
    await expect(invoke()).rejects.toMatchObject({ exitCode: 7 });
    await writeFile(script, 'setTimeout(() => {}, 5000)');
    await expect(invoke({ timeout: 50 })).rejects.toThrow(/timeout/);
    await expect(invoke({ signal: AbortSignal.abort(new Error("Cancelled")) })).rejects.toThrow(/Cancelled/);
  });

  it("publishes only a fresh complete audited PPTX", async () => {
    await exec("assemble");
    await mkdir(join(dir, "dist"));
    const out = join(dir, "dist/deck.pptx");
    await writeFile(out, "old");
    const script = join(scriptsDir, "html_to_pptx.py");
    const compile = () => compileDeckToPptx({ assets: { ...assets, scriptsDir }, deckRelPath: ".", workspaceRoot: dir });
    const receipt = { ok: true, audit: { ok: true, issues: [] }, slide_count: 2, bytes: 3 };
    const stub = async (values: object, write = true) => writeFile(script,
      `import sys,pathlib\nassert '--audit' in sys.argv and '--json' in sys.argv
if ${write ? "True" : "False"}: pathlib.Path(sys.argv[sys.argv.index('--out')+1]).write_bytes(b'new')
print('${JSON.stringify(values)}')`);
    await stub(receipt, false);
    await expect(compile()).resolves.toMatchObject({ ok: false });
    await stub({ ...receipt, bytes: 9999 });
    await expect(compile()).resolves.toMatchObject({ ok: false });
    await stub({ ...receipt, audit: { ok: false, issues: ["missing image"] } });
    await expect(compile()).resolves.toMatchObject({ ok: false });
    expect(await readFile(out, "utf8")).toBe("old");
    await stub(receipt);
    const published = await compile();
    expect(published).toMatchObject({ ok: true, exitCode: 0, pptxRelPath: "dist/deck.pptx" });
    expect(JSON.parse(published.stdout)).toMatchObject({ out: published.outPath, audit: { pptx_path: published.outPath } });
    expect(await readFile(out, "utf8")).toBe("new");
    expect(await readdir(join(dir, "dist"))).toEqual(["deck.pptx"]);
  }, 15000);

  it("rejects linked fragments and marks updated notes as stale", async () => {
    await mkdir(join(dir, "dist"));
    await writeFile(join(dir, "dist/deck.pptx"), "previous");
    await mkdir(join(dir, "notes"));
    const notes = join(dir, "notes/speaker-notes.md");
    await writeFile(notes, "## Slide 1\nEdited");
    const { utimes } = await import("node:fs/promises");
    await utimes(notes, new Date(), new Date(Date.now()+5000));
    expect((await scanWorkspaceDecks(dir))[0]?.pptxStale).toBe(true);
    await symlink(join(dir, "../outside.html"), join(web, "slides/s03.html"));
    await expect(exec("assemble")).resolves.toMatchObject({ ok: false, error: expect.stringMatching(/escapes/) });
  });
});

it("serializes preview and edits by deck, releases failures and skips cancelled waiters", async () => {
  const { withDeckAccess } = await import("../src/host/deckAccess.ts");
  const events: string[] = [];
  let unlock!: () => void;
  let ready!: () => void;
  const started = new Promise<void>(resolve => { ready = resolve; });
  const barrier = new Promise<void>(resolve => { unlock = resolve; });
  const first = withDeckAccess(dir, signal, async () => {
    events.push("preview");
    ready();
    await barrier;
    throw new Error("assembly failure");
  });
  await started;
  const abort = new AbortController();
  const cancelled = withDeckAccess(dir, abort.signal, async () => events.push("cancelled"));
  const next = withDeckAccess(dir, signal, async () => events.push("edit"));
  abort.abort(new Error("cancelled"));
  await expect(cancelled).rejects.toThrow("cancelled");
  await withDeckAccess(join(dir, "other"), signal, async () => events.push("other"));
  expect(events).toEqual(["preview", "other"]);
  unlock();
  await expect(first).rejects.toThrow("assembly failure");
  await next;
  expect(events).toEqual(["preview", "other", "edit"]);
});

it("refreshes late local images without rewriting the deck and ignores linked scan folders", async () => {
  const request = { deckRelPath: "." };
  const img = '<img src="late.png">';
  await writeFile(join(web, "slides/s01.html"), img);
  await exec("assemble");
  expect((await service.getDeckHtmlPreview(request)).html).not.toContain('src="data:image/png');
  await writeFile(join(web, "late.png"), Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2dIAAAAASUVORK5CYII=", "base64"));
  expect((await service.getDeckHtmlPreview(request)).html).toMatch(/src="data:image\/(png|webp)/);
  const alias = join(dir, "linked");
  await mkdir(alias);
  await symlink(web, join(alias, "web"));
  await symlink(web, join(alias, "reference"));
  expect((await scanWorkspaceDecks(dir)).map(deck => deck.relPath)).toEqual(["."]);
}, 15000);

it("invalidates a successful build on theme deletion, backdated source edits and failed retries", async () => {
  const { utimes } = await import("node:fs/promises");
  const req = { deckRelPath: "." };
  const theme = join(web, "theme.json");
  const index = join(web, "index.html");
  await writeFile(theme, '{"contract":2,"ratio":"3:4"}');
  await expect(exec("assemble")).resolves.toMatchObject({ ok: true, canvas: { height: 1440 } });
  await rm(theme);
  expect((await service.getDeckHtmlPreview(req)).html).toContain('data-canvas="1920x1080"');
  expect((await service.getStandaloneDeckHtml(req)).html).toContain('data-canvas="1920x1080"');
  const slide = join(web, "slides/s01.html");
  await utimes(slide, 100, 100);
  await exec("assemble");
  await writeFile(slide, (await readFile(slide, "utf8")).replace("Cover", "Title"));
  await utimes(slide, 100, 100);
  expect((await service.getDeckHtmlPreview(req)).html).toContain("<p>Title</p>");
  await writeFile(index, "unverified replacement");
  expect((await service.getStandaloneDeckHtml(req)).html).toContain("<p>Title</p>");
  const current = await readFile(index, "utf8");
  await writeFile(theme, '{"contract":2,"bad":1}');
  await utimes(theme, 100, 100);
  await expect(exec("assemble")).resolves.toMatchObject({ ok: false, path: "theme.bad", exitCode: 1 });
  await expect(service.getDeckHtmlPreview(req)).resolves.toMatchObject({
      found: false, html: "", slideCount: 0, error: expect.stringContaining("theme.bad"),
    });
  await expect(service.getStandaloneDeckHtml(req)).resolves.toMatchObject({
      found: false, html: "", slideCount: 0, error: expect.stringContaining("theme.bad"),
    });
  await expect(exec("verify")).resolves.toMatchObject({
    ok: false, verdict: "not_run", structural_ok: false, verification_ok: false, delivery_ok: false, exitCode: 1,
  });
  await expect(exec("compile_pptx")).resolves.toMatchObject({ ok: false, exitCode: 1, error: expect.stringContaining("theme.bad") });
  expect(await readFile(index, "utf8")).toEqual(current);
  expect(await readdir(dir)).not.toContain("dist");
  await rm(theme);
  await rm(join(web, "slides"), { recursive: true });
  await writeFile(index, '<section class="slide">Standalone</section>');
  expect((await service.getDeckHtmlPreview(req)).html).toContain("Standalone");
}, 20000);

it("drops a matching fingerprint after a failed forced rebuild", async () => {
  await exec("assemble");
  Object.assign(service.assets, { scriptsDir });
  await writeFile(join(scriptsDir, "deck_shell.py"), 'print(\'{"ok":false,"error":"failed rebuild"}\')\nraise SystemExit(1)');
  await expect(exec("assemble")).resolves.toMatchObject({ ok: false, exitCode: 1 });
  await expect(service.getDeckHtmlPreview({ deckRelPath:"." })).resolves.toMatchObject({
      found: false, html: "", slideCount: 0, error: expect.stringContaining("failed rebuild"),
    });
  await expect(exec("verify")).resolves.toMatchObject({ ok:false, verdict:"not_run", error:expect.stringContaining("failed rebuild") });
}, 15000);
