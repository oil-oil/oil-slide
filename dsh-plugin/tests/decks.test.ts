import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, symlink, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, win32 } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { resolvePluginAssets } from "../src/host/assets.ts";
import { maybeRebuildIndexFromSlides } from "../src/host/compiler.ts";
import { resolveBestPython } from "../src/host/doctor.ts";
import {
  IMAGE_TOKEN_REFS,
  inspectImageTokenStatus,
  resolveOilSlideConfigPath,
} from "../src/host/credentials.ts";
import {
  readDeckHtmlPreview,
  readStandaloneDeckHtml,
  readWorkspaceImageDataUrl,
  resolveConfinedWorkspacePath,
  scanWorkspaceDecks,
} from "../src/host/decks.ts";
import { runEnvironmentDoctor } from "../src/host/doctor.ts";

// Minimal 1x1 PNG
const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2dIAAAAASUVORK5CYII=",
  "base64",
);

const tempDirs: string[] = [];

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir !== undefined) {
      await rm(dir, { recursive: true, force: true });
    }
  }
});

describe("workspace deck scanner, HTML preview inliner & doctor", () => {
  it("scans nested decks, sorts slides numerically, detects grid overviews and stale PPTX", async () => {
    const ws = await mkdtemp(join(tmpdir(), "dsh-oil-decks-ws-"));
    tempDirs.push(ws);

    const deckDir = join(ws, "decks", "q4-launch");
    await mkdir(join(deckDir, "assets", "reference"), { recursive: true });
    await mkdir(join(deckDir, "assets", "explore"), { recursive: true });
    await mkdir(join(deckDir, "assets", "plates"), { recursive: true });
    await mkdir(join(deckDir, "web"), { recursive: true });
    await mkdir(join(deckDir, "dist"), { recursive: true });
    await mkdir(join(deckDir, "verify"), { recursive: true });

    await writeFile(join(deckDir, "assets", "reference", "s10-close.png"), TINY_PNG);
    await writeFile(join(deckDir, "assets", "reference", "s2-metrics.png"), TINY_PNG);
    await writeFile(join(deckDir, "assets", "reference", "s1-cover.png"), TINY_PNG);
    await writeFile(join(deckDir, "assets", "reference", "deck-3x5.png"), TINY_PNG);
    await writeFile(join(deckDir, "assets", "reference", "deck-4x4.webp"), TINY_PNG);
    await writeFile(join(deckDir, "assets", "reference", "overview-2x2.png"), TINY_PNG);
    await writeFile(join(deckDir, "assets", "reference", "style-ref.webp"), TINY_PNG);
    await writeFile(join(deckDir, "assets", "reference", "style-swatch.png"), TINY_PNG);
    await writeFile(join(deckDir, "assets", "reference", "bg-plate.png"), TINY_PNG);
    await writeFile(join(deckDir, "assets", "reference", "bg-plate.json"), '{"source":"s1"}');
    await writeFile(join(deckDir, "assets", "explore", "opt-a.png"), TINY_PNG);
    await writeFile(join(deckDir, "assets", "explore", "bg-plate.png"), TINY_PNG);
    await writeFile(join(deckDir, "assets", "plates", "s1-clean.png"), TINY_PNG);
    await writeFile(join(deckDir, "verify", "compare-ref-vs-html.png"), TINY_PNG);

    const cssPath = join(deckDir, "web", "styles.css");
    const htmlPath = join(deckDir, "web", "index.html");
    const pptxPath = join(deckDir, "dist", "deck.pptx");
    await writeFile(cssPath, `.slide { background-image: url("../assets/plates/s1-clean.png"); }`);
    await writeFile(pptxPath, "fake-pptx");
    await writeFile(
      htmlPath,
      `<!DOCTYPE html><html><head><link rel="stylesheet" href="./styles.css" /></head><body>` +
        `<section class="slide is-active"><img src="../assets/plates/s1-clean.png" /></section>` +
        `<section class="slide"><p>Slide 2</p></section>` +
        `<script>window.__hack = 1;</script></body></html>`,
    );

    const older = new Date(Date.now() - 60_000);
    const newer = new Date(Date.now());
    await utimes(pptxPath, older, older);
    await utimes(htmlPath, newer, newer);

    const decks = await scanWorkspaceDecks(ws);
    expect(decks).toHaveLength(1);
    const deck = decks[0]!;
    expect(deck.relPath).toBe("decks/q4-launch");
    expect(deck.slides.map((s) => s.slideNumber)).toEqual([1, 2, 10]);
    expect(deck.slides.some((s) => s.name.includes("bg-plate"))).toBe(false);
    expect(deck.exploreSlides.map((s) => s.name)).toEqual(["opt-a.png"]);
    expect(deck.exploreSlides[0]?.kind).toBe("explore");
    expect(deck.overview?.name).toBe("deck-3x5.png");
    expect(deck.overview?.label).toBe("3×5 总览");
    expect(deck.verifyImages).toHaveLength(1);
    expect(deck.htmlRelPath).toBe("decks/q4-launch/web/index.html");
    expect(deck.pptxRelPath).toBe("decks/q4-launch/dist/deck.pptx");
    expect(deck.pptxStale).toBe(true);

    const img = await readWorkspaceImageDataUrl(ws, deck.slides[0]!.relPath);
    expect(img.found).toBe(true);
    expect(img.dataUrl.startsWith("data:image/png;base64,")).toBe(true);

    // HTML preview inliner should inline CSS, images, strip <script>, and count slides
    const preview = await readDeckHtmlPreview(ws, deck.relPath);
    expect(preview.found).toBe(true);
    expect(preview.slideCount).toBe(2);
    expect(preview.html).toContain("data:image/png;base64,");
    expect(preview.html).toContain('data-inlined-href="./styles.css"');
    expect(preview.html).not.toContain("__hack");

    // Standalone HTML export should inline CSS/images while preserving interactive <script> blocks
    const standalone = await readStandaloneDeckHtml(ws, deck.relPath);
    expect(standalone.found).toBe(true);
    expect(standalone.slideCount).toBe(2);
    expect(standalone.html).toContain("data:image/png;base64,");
    expect(standalone.html).toContain('data-inlined-href="./styles.css"');
    expect(standalone.html).toContain("window.__hack = 1;");
  });

  it("blocks path traversal and symlink escapes outside workspace", async () => {
    const ws = await mkdtemp(join(tmpdir(), "dsh-oil-safe-ws-"));
    const outside = await mkdtemp(join(tmpdir(), "dsh-oil-outside-"));
    tempDirs.push(ws, outside);

    const secretFile = join(outside, "leak.png");
    await writeFile(secretFile, TINY_PNG);
    await symlink(secretFile, join(ws, "escape.png"));

    await expect(resolveConfinedWorkspacePath(ws, "../secret.png")).rejects.toThrow(/escapes/i);
    await expect(resolveConfinedWorkspacePath(ws, "escape.png")).rejects.toThrow(/escapes/i);

    const blocked = await readWorkspaceImageDataUrl(ws, "escape.png");
    expect(blocked.found).toBe(false);
  });

  it("excludes bg-plate.png/bg-plate.json and assets/media/{research,derived}/** from slide listings", async () => {
    const ws = await mkdtemp(join(tmpdir(), "dsh-oil-gallery-filter-"));
    tempDirs.push(ws);

    // 1. A folder with only bg-plate.png + bg-plate.json should not register as a deck or slide
    const bgOnlyDir = join(ws, "bg-only");
    await mkdir(join(bgOnlyDir, "assets", "reference"), { recursive: true });
    await writeFile(join(bgOnlyDir, "assets", "reference", "bg-plate.png"), TINY_PNG);
    await writeFile(join(bgOnlyDir, "assets", "reference", "bg-plate.json"), '{"kind":"plate"}');

    // 2. A deck with real slides plus bg-plate and assets/media/{research,derived} artifacts
    const deckDir = join(ws, "real-deck");
    await mkdir(join(deckDir, "assets", "reference"), { recursive: true });
    await mkdir(join(deckDir, "assets", "media", "research", "reference"), { recursive: true });
    await mkdir(join(deckDir, "assets", "media", "derived", "reference"), { recursive: true });
    await writeFile(join(deckDir, "assets", "reference", "s1-cover.png"), TINY_PNG);
    await writeFile(join(deckDir, "assets", "reference", "bg-plate.png"), TINY_PNG);
    await writeFile(join(deckDir, "assets", "reference", "bg-plate.json"), '{"kind":"plate"}');
    await writeFile(join(deckDir, "assets", "reference", "s2-body.png"), TINY_PNG);
    await writeFile(join(deckDir, "assets", "media", "research", "s3-chart.png"), TINY_PNG);
    await writeFile(
      join(deckDir, "assets", "media", "research", "reference", "s4-leak.png"),
      TINY_PNG,
    );
    await writeFile(join(deckDir, "assets", "media", "derived", "s5-crop.png"), TINY_PNG);
    await writeFile(
      join(deckDir, "assets", "media", "derived", "reference", "s6-leak.png"),
      TINY_PNG,
    );

    const decks = await scanWorkspaceDecks(ws);
    expect(decks).toHaveLength(1);
    const deck = decks[0]!;
    expect(deck.relPath).toBe("real-deck");
    expect(deck.slides.map((s) => s.name)).toEqual(["s1-cover.png", "s2-body.png"]);
    expect(deck.slides.map((s) => s.slideNumber)).toEqual([1, 2]);
    expect(deck.overview).toBeNull();

    // Even scanning directly inside deckDir/assets must not surface media/research or media/derived
    const fromAssets = await scanWorkspaceDecks(join(deckDir, "assets"));
    expect(fromAssets).toHaveLength(1);
    expect(fromAssets[0]!.slides.map((s) => s.name)).toEqual(["s1-cover.png", "s2-body.png"]);

    // Even if workspaceRoot points at a folder whose assets/media/{research,derived} is scanned directly
    const mediaRoot = join(ws, "media-only");
    await mkdir(join(mediaRoot, "assets", "media", "research", "reference"), { recursive: true });
    await mkdir(join(mediaRoot, "assets", "media", "derived", "assets", "reference"), {
      recursive: true,
    });
    await writeFile(
      join(mediaRoot, "assets", "media", "research", "reference", "s1.png"),
      TINY_PNG,
    );
    await writeFile(
      join(mediaRoot, "assets", "media", "derived", "assets", "reference", "s2.png"),
      TINY_PNG,
    );
    expect(await scanWorkspaceDecks(mediaRoot)).toEqual([]);
  });

  it("checks Oil Slide image credentials in order, ignores ZENMUX_API_KEY & oil/config.json, and never leaks token values", async () => {
    expect([...IMAGE_TOKEN_REFS]).toEqual(["OIL_SLIDE_TOKEN", "OIL_TOKEN"]);

    const fakeHome = await mkdtemp(join(tmpdir(), "dsh-oil-home-"));
    tempDirs.push(fakeHome);

    const xdgDir = join(fakeHome, "xdg");
    const appData = win32.join("C:\\", "test", "AppData", "Roaming");
    const unrelatedKey = randomUUID();
    const slideToken = randomUUID();
    const oilToken = randomUUID();

    expect(
      resolveOilSlideConfigPath({
        env: { XDG_CONFIG_HOME: xdgDir },
        platform: "linux",
        homeDir: fakeHome,
      }),
    ).toBe(join(xdgDir, "oil-slide", "config.json"));
    expect(
      resolveOilSlideConfigPath({
        env: {},
        platform: "darwin",
        homeDir: fakeHome,
      }),
    ).toBe(join(fakeHome, ".config", "oil-slide", "config.json"));
    expect(
      resolveOilSlideConfigPath({
        env: { APPDATA: appData },
        platform: "win32",
        homeDir: "C:\\test",
      }),
    ).toBe(win32.join(appData, "oil-slide", "config.json"));

    // Legacy oil/config.json and ZENMUX_API_KEY must be ignored
    await mkdir(join(fakeHome, ".config", "oil"), { recursive: true });
    await writeFile(
      join(fakeHome, ".config", "oil", "config.json"),
      JSON.stringify({ token: randomUUID() }),
    );

    const emptyStatus = await inspectImageTokenStatus(undefined, {
      env: { ZENMUX_API_KEY: unrelatedKey },
      platform: "darwin",
      homeDir: fakeHome,
    });
    expect(emptyStatus).toEqual({
      configured: false,
      foundKeys: [],
      source: "none",
    });

    // Doctor warns with expected label and fixHint when unconfigured
    const assets = resolvePluginAssets();
    const warnReport = await runEnvironmentDoctor({
      assets,
      env: { ZENMUX_API_KEY: unrelatedKey },
      platform: "darwin",
      homeDir: fakeHome,
    });
    const warnToken = warnReport.checks.find((c) => c.id === "token");
    expect(warnToken?.label).toBe("Oil Slide 生图登录");
    expect(warnToken?.status).toBe("warn");
    expect(warnToken?.fixHint).toBe(
      "运行 node <skill>/scripts/oiloil-image.mjs login（或使用宿主自带的生图工具）",
    );
    expect(warnToken?.detail).toContain("宿主自带生图工具");
    expect(warnToken?.detail).not.toContain("ZENMUX");
    expect(warnToken?.detail).not.toContain(unrelatedKey);

    // The status check uses the config file without exposing its token.
    await mkdir(join(xdgDir, "oil-slide"), { recursive: true });
    await writeFile(
      join(xdgDir, "oil-slide", "config.json"),
      JSON.stringify({ token: randomUUID() }),
    );
    const configStatus = await inspectImageTokenStatus(undefined, {
      env: { XDG_CONFIG_HOME: xdgDir },
      platform: "linux",
      homeDir: fakeHome,
    });
    expect(configStatus).toEqual({
      configured: true,
      foundKeys: ["oil-slide/config.json"],
      source: "config-file",
    });

    // All three sources checked in order: OIL_SLIDE_TOKEN, OIL_TOKEN, oil-slide/config.json
    const allStatus = await inspectImageTokenStatus(undefined, {
      env: {
        OIL_SLIDE_TOKEN: slideToken,
        OIL_TOKEN: oilToken,
        XDG_CONFIG_HOME: xdgDir,
      },
      platform: "linux",
      homeDir: fakeHome,
    });
    expect(allStatus.configured).toBe(true);
    expect(allStatus.foundKeys).toEqual([
      "OIL_SLIDE_TOKEN",
      "OIL_TOKEN",
      "oil-slide/config.json",
    ]);

    const okReport = await runEnvironmentDoctor({
      assets,
      env: {
        OIL_SLIDE_TOKEN: slideToken,
        XDG_CONFIG_HOME: xdgDir,
      },
      platform: "linux",
      homeDir: fakeHome,
    });
    const okToken = okReport.checks.find((c) => c.id === "token");
    expect(okToken?.label).toBe("Oil Slide 生图登录");
    expect(okToken?.status).toBe("ok");
    expect(okToken?.detail).toContain("OIL_SLIDE_TOKEN");
    expect(okToken?.detail).toContain("oil-slide/config.json");
    expect(okToken?.detail).not.toContain(slideToken);
    expect(okToken?.detail).not.toContain("super-secret-config-token");
  });

  it("runs structured environment doctor checks", async () => {
    const assets = resolvePluginAssets();
    const report = await runEnvironmentDoctor({ assets });
    expect(report.skillDir).toBe(assets.skillDir);
    expect(report.checks.map((c) => c.id)).toEqual([
      "scripts",
      "python",
      "python-deps",
      "token",
    ]);
    expect(report.checks.find((c) => c.id === "scripts")?.status).toBe("ok");
    expect(report.checks.find((c) => c.id === "token")?.label).toBe("Oil Slide 生图登录");
  });

  it("auto-rebuilds web/index.html from web/slides/ when missing or stale", async () => {
    const assets = resolvePluginAssets();
    const py = await resolveBestPython(assets);
    expect(py).not.toBeNull();

    const deckDir = await mkdtemp(join(tmpdir(), "dsh-oil-rebuild-"));
    tempDirs.push(deckDir);

    const slidesDir = join(deckDir, "web", "slides");
    const themePath = join(deckDir, "web", "theme.json");
    const htmlAbs = join(deckDir, "web", "index.html");
    await mkdir(slidesDir, { recursive: true });
    await writeFile(
      themePath,
      JSON.stringify({ title: "Auto Rebuild", ratio: "16:9", bg: "#FFFFFF", ink: "#111111" }),
    );
    await writeFile(join(slidesDir, "s01.html"), "<h1>First Version</h1>");

    // 1. Missing web/index.html -> builds it automatically
    await maybeRebuildIndexFromSlides({
      pythonBin: py!.bin,
      scriptsDir: assets.scriptsDir,
      deckAbs: deckDir,
      htmlAbs,
    });
    const firstHtml = await readFile(htmlAbs, "utf8");
    expect(firstHtml).toContain("First Version");

    // 2. Updated slide fragment newer than web/index.html -> rebuilds automatically
    const older = new Date(Date.now() - 10_000);
    await utimes(htmlAbs, older, older);
    await writeFile(join(slidesDir, "slide-02.html"), "<h1>Second Slide</h1>");

    await maybeRebuildIndexFromSlides({
      pythonBin: py!.bin,
      scriptsDir: assets.scriptsDir,
      deckAbs: deckDir,
      htmlAbs,
    });
    const updatedHtml = await readFile(htmlAbs, "utf8");
    expect(updatedHtml).toContain("First Version");
    expect(updatedHtml).toContain("Second Slide");

    // 3. Deleting a slide fragment updates slidesDir mtime -> rebuilds automatically
    await utimes(htmlAbs, older, older);
    await rm(join(slidesDir, "slide-02.html"));
    await maybeRebuildIndexFromSlides({
      pythonBin: py!.bin,
      scriptsDir: assets.scriptsDir,
      deckAbs: deckDir,
      htmlAbs,
    });
    const afterDeleteHtml = await readFile(htmlAbs, "utf8");
    expect(afterDeleteHtml).toContain("First Version");
    expect(afterDeleteHtml).not.toContain("Second Slide");

    // 4. Symlinked workspaceRoot (like macOS /tmp -> /private/tmp) works with realpath'd htmlAbs
    const linkParent = await mkdtemp(join(tmpdir(), "dsh-oil-wslink-"));
    tempDirs.push(linkParent);
    const symlinkedWs = join(linkParent, "ws-link");
    await symlink(deckDir, symlinkedWs);
    const resolvedHtmlAbs = await resolveConfinedWorkspacePath(symlinkedWs, "web/index.html");
    await utimes(resolvedHtmlAbs, older, older);
    await writeFile(join(slidesDir, "s01.html"), "<h1>Symlink Workspace OK</h1>");
    await maybeRebuildIndexFromSlides({
      pythonBin: py!.bin,
      scriptsDir: assets.scriptsDir,
      deckAbs: symlinkedWs,
      htmlAbs: resolvedHtmlAbs,
      workspaceRoot: symlinkedWs,
    });
    expect(await readFile(resolvedHtmlAbs, "utf8")).toContain("Symlink Workspace OK");

    // 5. Direct & 2-hop chained dangling symlink web/index.html escaping workspace is rejected
    const outside = await mkdtemp(join(tmpdir(), "dsh-oil-outside-html-"));
    tempDirs.push(outside);
    await rm(htmlAbs);
    const hopPath = join(deckDir, "web", "hop.html");
    await symlink(join(outside, "escape.html"), hopPath);
    await symlink(hopPath, htmlAbs);
    await expect(
      maybeRebuildIndexFromSlides({
        pythonBin: py!.bin,
        scriptsDir: assets.scriptsDir,
        deckAbs: deckDir,
        htmlAbs,
        workspaceRoot: deckDir,
      }),
    ).rejects.toThrow(/escapes/i);
  });

  it("compresses large PNG previews and HTML-inlined images to WebP when assets are provided", async () => {
    const assets = resolvePluginAssets();
    const py = await resolveBestPython(assets);
    expect(py).not.toBeNull();

    const ws = await mkdtemp(join(tmpdir(), "dsh-oil-webp-opt-"));
    tempDirs.push(ws);

    const refDir = join(ws, "assets", "reference");
    const webDir = join(ws, "web");
    await mkdir(refDir, { recursive: true });
    await mkdir(webDir, { recursive: true });

    // Generate a 1200x675 gradient+noise PNG (>100KB) via Python/Pillow
    const { execFile } = await import("node:child_process");
    const { promisify } = await import("node:util");
    const execFileAsync = promisify(execFile);
    const pngAbs = join(refDir, "s1.png");
    await execFileAsync(py!.bin, [
      "-c",
      `from PIL import Image, ImageFilter
r = Image.effect_noise((1200, 675), 35).filter(ImageFilter.GaussianBlur(1.5))
g = Image.effect_noise((1200, 675), 35).filter(ImageFilter.GaussianBlur(2.0))
b = Image.effect_noise((1200, 675), 35).filter(ImageFilter.GaussianBlur(1.2))
im = Image.merge("RGB", (r, g, b))
im.save(${JSON.stringify(pngAbs)}, format="PNG")`,
    ]);
    await writeFile(
      join(webDir, "index.html"),
      '<!doctype html><html><body><section class="slide"><img src="../assets/reference/s1.png" /></section></body></html>',
    );

    // 1. 720w thumbnail WebP via readWorkspaceImageDataUrl
    const rawRes = await readWorkspaceImageDataUrl(ws, "assets/reference/s1.png");
    const thumbRes = await readWorkspaceImageDataUrl(ws, "assets/reference/s1.png", {
      maxWidth: 720,
      quality: 80,
      assets,
    });
    expect(thumbRes.found).toBe(true);
    expect(thumbRes.mime).toBe("image/webp");
    expect(thumbRes.dataUrl.startsWith("data:image/webp;base64,")).toBe(true);
    expect(thumbRes.dataUrl.length).toBeLessThan(rawRes.dataUrl.length);

    // 2. HTML preview inlining converts large PNG to WebP data URL and shrinks payload
    const rawHtml = await readDeckHtmlPreview(ws, ".");
    const webpHtml = await readDeckHtmlPreview(ws, ".", { assets });
    expect(webpHtml.found).toBe(true);
    expect(webpHtml.html).toContain("data:image/webp;base64,");
    expect(webpHtml.html.length).toBeLessThan(rawHtml.html.length);
  });
});

it("inlines DOM image attributes and CSS only, preserving code text and retrying late resources", async () => {
  const root = await mkdtemp(join(tmpdir(), "oil-markup-"));
  tempDirs.push(root);
  const web = join(root, "web");
  await mkdir(join(web, "css"), { recursive: true });
  await writeFile(join(web, "index.html"), `<!doctype html>
    <link href = css/paper.css rel = stylesheet>
    <style>.banner{background:url(mark.png)}</style>
    <section class=slide>
      <code>src="mark.png" url(mark.png)</code>
      <script>window.example = 'src="mark.png" url(mark.png)'</script>
      <img src = "mark.png"><img src=mark.png><img src="mark.png">
      <div style="background:url(mark.png)" data-example='src="mark.png"'></div>
      <svg><image xlink:href = "mark.png" /></svg>
    </section>`);
  const missing = await readDeckHtmlPreview(root, ".");
  expect(missing.html).not.toContain("data:image/");
  expect(missing.html).toContain('<code>src="mark.png" url(mark.png)</code>');
  await writeFile(join(web, "mark.png"), TINY_PNG);
  await writeFile(join(web, "css/paper.css"), '.paper{background:url(texture.png)}');
  expect((await readDeckHtmlPreview(root, ".")).html.match(/data:image\/png/g)).toHaveLength(6);
  await writeFile(join(web, "css/texture.png"), TINY_PNG);
  for (const read of [readDeckHtmlPreview, readStandaloneDeckHtml]) {
    const { html } = await read(root, ".");
    expect(html.match(/<img src="data:image\/png;base64,/g)).toHaveLength(3);
    expect(html.match(/data:image\/png/g)).toHaveLength(7);
    expect(html).toContain('xlink:href="data:image/png;base64,');
    expect(html).toContain('<code>src="mark.png" url(mark.png)</code>');
    expect(html).toContain('data-example="src=&quot;mark.png&quot;"');
    expect(html.includes("window.example = 'src=\"mark.png\" url(mark.png)'")).toBe(read === readStandaloneDeckHtml);
  }
  await rm(join(web, "mark.png"));
  expect((await readDeckHtmlPreview(root, ".")).html.match(/data:image\/png/g)).toHaveLength(1);
});
