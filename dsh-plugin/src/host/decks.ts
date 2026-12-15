import { existsSync } from "node:fs";
import { lstat, readdir, readFile, readlink, realpath, stat } from "node:fs/promises";
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from "node:path";

import { inspectMarkup } from "./preview.ts";
import type { ResolvedPluginAssets } from "./assets.ts";
import {
  buildOptimizeKey,
  optimizeImagesBatch,
  optimizeSingleImage,
  type ImageOptimizeSpec,
  type OptimizedImageResult,
} from "./imageOptimizer.ts";
import type {
  DeckHtmlPreviewResult,
  DeckSlideInfo,
  DeckSummary,
  WorkspaceImageResult,
} from "../shared/types.ts";

const IGNORED_DIRS = new Set([
  ".git",
  ".next",
  ".venv",
  ".cache",
  ".oil-ppt",
  "node_modules",
  "__pycache__",
  "oil-slide",
  "dsh-plugin",
  "bundled-assets",
  "landing",
  "research",
  "evals",
  "tests",
  "docs",
  "scripts",
]);

const IMAGE_EXTENSIONS = new Set([".png", ".webp", ".jpg", ".jpeg", ".svg", ".gif"]);
const MIME_BY_EXT: Record<string, string> = {
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".gif": "image/gif",
};

const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const MAX_SCAN_DEPTH = 3;

function toPosix(p: string): string {
  return p.split(sep).join("/");
}

export function assertAbsoluteWorkspace(workspaceRoot: string): string {
  const trimmed = workspaceRoot.trim();
  if (trimmed === "" || !isAbsolute(trimmed)) {
    throw new Error(`Invalid workspaceRoot (must be an absolute path): "${workspaceRoot}"`);
  }
  if (trimmed.includes("\0")) {
    throw new Error("Invalid workspaceRoot containing NUL byte");
  }
  return resolve(trimmed);
}

/**
 * Resolve a workspace-relative path and guarantee containment inside `workspaceRoot`,
 * defending against `..` traversal and symlink escapes.
 */
export async function resolveConfinedWorkspacePath(
  workspaceRoot: string,
  relPath: string,
): Promise<string> {
  const normalizedRoot = assertAbsoluteWorkspace(workspaceRoot);
  const cleaned = relPath.replace(/\\/g, "/").trim();
  if (cleaned === "" || cleaned.includes("\0") || cleaned.startsWith("/")) {
    throw new Error(`Invalid workspace-relative path: "${relPath}"`);
  }
  const realRoot = await realpath(normalizedRoot);
  const candidate = resolve(realRoot, cleaned);
  if (candidate !== realRoot && !candidate.startsWith(`${realRoot}${sep}`)) {
    throw new Error(`Path escapes workspace: "${relPath}"`);
  }
  const isInside = (target: string) =>
    target === realRoot || target.startsWith(`${realRoot}${sep}`);

  const assertNearestExistingAncestorInside = async (target: string): Promise<void> => {
    let cur = dirname(target);
    while (true) {
      if (existsSync(cur)) {
        const realAnc = await realpath(cur);
        if (!isInside(realAnc)) {
          throw new Error(`Symlink escapes workspace: "${relPath}"`);
        }
        return;
      }
      const parent = dirname(cur);
      if (parent === cur) return;
      cur = parent;
    }
  };

  if (existsSync(candidate)) {
    const realTarget = await realpath(candidate);
    if (!isInside(realTarget)) {
      throw new Error(`Symlink escapes workspace: "${relPath}"`);
    }
    return realTarget;
  }

  // Handle dangling symlinks (including multi-hop chains) and symlinked parent directories
  let current = candidate;
  for (let hop = 0; hop < 16; hop += 1) {
    let lst;
    try {
      lst = await lstat(current);
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code === "ENOENT") {
        await assertNearestExistingAncestorInside(current);
        return current;
      }
      throw err;
    }
    if (!lst.isSymbolicLink()) {
      const realTarget = await realpath(current);
      if (!isInside(realTarget)) {
        throw new Error(`Symlink escapes workspace: "${relPath}"`);
      }
      return realTarget;
    }
    const linkTarget = await readlink(current);
    const resolvedLink = resolve(dirname(current), linkTarget);
    if (!isInside(resolvedLink)) {
      throw new Error(`Symlink escapes workspace: "${relPath}"`);
    }
    await assertNearestExistingAncestorInside(resolvedLink);
    current = resolvedLink;
  }
  throw new Error(`Symlink loop or excessive indirection: "${relPath}"`);
}

function parseSlideNumber(filename: string): number | null {
  const match = filename.match(/(?:^|[_-])(?:s|slide)[_-]?0*(\d+)/i);
  if (match?.[1] !== undefined) {
    const parsed = Number.parseInt(match[1], 10);
    return Number.isFinite(parsed) ? parsed : null;
  }
  const leading = filename.match(/^0*(\d+)[_.-]/);
  if (leading?.[1] !== undefined) {
    const parsed = Number.parseInt(leading[1], 10);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

const OVERVIEW_GRID = /(?:^|[._-])(\d+)[x×](\d+)(?=$|[._-])/i;

function isOverviewFilename(filename: string): boolean {
  const lower = filename.toLowerCase();
  return (
    OVERVIEW_GRID.test(lower) ||
    lower.includes("overview") ||
    lower.includes("contact-sheet") ||
    lower.includes("grid")
  );
}

function isIgnoredAuxImage(filename: string): boolean {
  const stem = filename.slice(0, -extname(filename).length).toLowerCase();
  return /(?:^|[._-])(?:brand|swatch|compare|preview|full|bg-plate|style-ref)(?=$|[._-])|[._-]ref$/.test(stem);
}

function isIgnoredSlideRelPath(relPath: string): boolean {
  const normalized = relPath.replace(/\\/g, "/").toLowerCase();
  return /(?:^|\/)assets\/media\/(?:research|derived)(?:\/|$)/.test(normalized);
}

function labelForSlide(
  filename: string,
  slideNumber: number | null,
  kind: "slide" | "overview" | "verify" | "explore",
): string {
  if (kind === "overview") {
    const grid = filename.match(OVERVIEW_GRID);
    return grid ? `${grid[1]}×${grid[2]} 总览` : "总览";
  }
  if (kind === "verify" || kind === "explore") return filename.replace(/\.[^.]+$/, "");
  if (slideNumber !== null) {
    return `第 ${slideNumber} 页`;
  }
  return filename.replace(/\.[^.]+$/, "");
}

// The recursive walk ignores symlink entries. Apply the same rule to fixed
// child paths (assets/reference, web/index.html, dist, notes) before reading.
async function localInfo(base: string, file: string) {
  let current = base;
  let info;
  for (const part of relative(base, file).split(sep)) {
    current = join(current, part);
    info = await lstat(current).catch(() => null);
    if (!info || info.isSymbolicLink()) return null;
  }
  return info ?? null;
}

async function listImagesInDir(
  workspaceRoot: string,
  dirPath: string,
  forceKind?: "verify" | "explore",
): Promise<DeckSlideInfo[]> {
  if (!(await localInfo(workspaceRoot, dirPath))?.isDirectory()) return [];
  const entries = await readdir(dirPath, { withFileTypes: true }).catch(() => []);
  const items: DeckSlideInfo[] = [];

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const ext = extname(entry.name).toLowerCase();
    if (!IMAGE_EXTENSIONS.has(ext) || ext === ".svg") continue;
    if (forceKind !== "verify" && isIgnoredAuxImage(entry.name)) continue;

    const abs = join(dirPath, entry.name);
    const relPath = toPosix(relative(workspaceRoot, abs));
    if (isIgnoredSlideRelPath(relPath)) continue;
    const info = await stat(abs).catch(() => null);
    if (info === null) continue;

    const kind: "slide" | "overview" | "verify" | "explore" =
      forceKind === "verify"
        ? "verify"
        : forceKind === "explore"
          ? "explore"
          : isOverviewFilename(entry.name)
            ? "overview"
            : "slide";
    const slideNumber = kind === "slide" ? parseSlideNumber(entry.name) : null;

    items.push({
      name: entry.name,
      relPath,
      label: labelForSlide(entry.name, slideNumber, kind),
      slideNumber,
      kind,
      sizeBytes: info.size,
      mtimeMs: info.mtimeMs,
    });
  }

  items.sort((a, b) => {
    if (a.slideNumber !== null && b.slideNumber !== null && a.slideNumber !== b.slideNumber) {
      return a.slideNumber - b.slideNumber;
    }
    if (a.slideNumber !== null && b.slideNumber === null) return -1;
    if (a.slideNumber === null && b.slideNumber !== null) return 1;
    return a.name.localeCompare(b.name, undefined, { numeric: true });
  });

  return items;
}

async function findPptxInDist(
  workspaceRoot: string,
  deckDir: string,
): Promise<{ relPath: string; mtimeMs: number } | null> {
  const distDir = join(deckDir, "dist");
  if (!(await localInfo(deckDir, distDir))?.isDirectory()) return null;
  const entries = await readdir(distDir, { withFileTypes: true }).catch(() => []);
  const pptxFiles: Array<{ relPath: string; mtimeMs: number; preferred: boolean }> = [];
  for (const entry of entries) {
    if (!entry.isFile() || extname(entry.name).toLowerCase() !== ".pptx") continue;
    if (entry.name.startsWith("~$") || entry.name.startsWith(".")) continue;
    const abs = join(distDir, entry.name);
    const info = await stat(abs).catch(() => null);
    if (info === null) continue;
    pptxFiles.push({
      relPath: toPosix(relative(workspaceRoot, abs)),
      mtimeMs: info.mtimeMs,
      preferred: entry.name === "deck.pptx",
    });
  }
  if (pptxFiles.length === 0) return null;
  pptxFiles.sort((a, b) => {
    if (a.mtimeMs !== b.mtimeMs) return b.mtimeMs - a.mtimeMs;
    if (a.preferred !== b.preferred) return a.preferred ? -1 : 1;
    return a.relPath.localeCompare(b.relPath);
  });
  const top = pptxFiles[0];
  return top !== undefined ? { relPath: top.relPath, mtimeMs: top.mtimeMs } : null;
}

async function inspectDeckDir(
  workspaceRoot: string,
  deckDir: string,
): Promise<DeckSummary | null> {
  const refDirs = [join(deckDir, "assets", "reference"), join(deckDir, "reference")];
  let rawRefImages: DeckSlideInfo[] = [];
  for (const refDir of refDirs) {
    const found = await listImagesInDir(workspaceRoot, refDir);
    if (found.length > 0) {
      rawRefImages = found;
      break;
    }
  }

  const exploreSlides = await listImagesInDir(
    workspaceRoot,
    join(deckDir, "assets", "explore"),
    "explore",
  );

  const htmlAbs = join(deckDir, "web", "index.html");
  const entry = await localInfo(deckDir, htmlAbs);
  const htmlInfo = entry?.isFile() ? entry : null;
  const pptx = await findPptxInDist(workspaceRoot, deckDir);

  if (
    rawRefImages.length === 0 &&
    exploreSlides.length === 0 &&
    htmlInfo === null &&
    pptx === null
  ) {
    return null;
  }

  const overview = rawRefImages.find((img) => img.kind === "overview") ?? null;
  const slides = rawRefImages.filter((img) => img.kind === "slide");
  const verifyImages = await listImagesInDir(workspaceRoot, join(deckDir, "verify"), "verify");

  const rel = toPosix(relative(workspaceRoot, deckDir));
  const relPath = rel === "" ? "." : rel;
  const name = relPath === "." ? basename(workspaceRoot) : basename(deckDir);

  const mtimes: number[] = [];
  for (const img of rawRefImages) mtimes.push(img.mtimeMs);
  for (const img of exploreSlides) mtimes.push(img.mtimeMs);
  for (const img of verifyImages) mtimes.push(img.mtimeMs);
  if (htmlInfo !== null) mtimes.push(htmlInfo.mtimeMs);
  if (pptx !== null) mtimes.push(pptx.mtimeMs);
  const latestMs = mtimes.length > 0 ? Math.max(...mtimes) : Date.now();

  const htmlRelPath = htmlInfo !== null ? toPosix(relative(workspaceRoot, htmlAbs)) : null;
  const pptxRelPath = pptx?.relPath ?? null;
  const notes = await localInfo(deckDir, join(deckDir, "notes", "speaker-notes.md"));
  const theme = await localInfo(deckDir, join(deckDir, "web", "theme.json"));
  const folder = join(deckDir, "web", "slides");
  const fragments = await localInfo(deckDir, folder);
  let sourceMs = Math.max(theme?.mtimeMs ?? 0, htmlInfo?.mtimeMs ?? 0);
  if (fragments?.isDirectory()) {
    sourceMs = Math.max(sourceMs, fragments.mtimeMs);
    for (const entry of await readdir(folder, { withFileTypes: true }).catch(() => [])) {
      if (!entry.isFile() || !/\.(?:html?|json)$/i.test(entry.name)) continue;
      const fragment = await stat(join(folder, entry.name)).catch(() => null);
      sourceMs = Math.max(sourceMs, fragment?.mtimeMs ?? 0);
    }
  }
  const pptxStale = pptx !== null && Math.max(sourceMs, notes?.mtimeMs ?? 0) > pptx.mtimeMs;

  return {
    id: relPath,
    name,
    relPath,
    absPath: deckDir,
    slides,
    exploreSlides,
    overview,
    verifyImages,
    htmlRelPath,
    pptxRelPath,
    htmlUpdatedAt: htmlInfo !== null ? new Date(sourceMs).toISOString() : null,
    pptxUpdatedAt: pptx !== null ? new Date(pptx.mtimeMs).toISOString() : null,
    pptxStale,
    updatedAt: new Date(latestMs).toISOString(),
  };
}

/**
 * Scan workspace root and nested folders (up to depth 3) for Oil Slide decks.
 */
export async function scanWorkspaceDecks(workspaceRoot: string): Promise<DeckSummary[]> {
  const root = assertAbsoluteWorkspace(workspaceRoot);
  if (!existsSync(root)) return [];

  const found: DeckSummary[] = [];
  const visited = new Set<string>();

  async function walk(dir: string, depth: number): Promise<void> {
    if (visited.has(dir)) return;
    visited.add(dir);

    const deck = await inspectDeckDir(root, dir);
    if (deck !== null) {
      found.push(deck);
      if (dir !== root) return;
    }

    if (depth >= MAX_SCAN_DEPTH) return;
    const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      if (entry.name.startsWith(".") || IGNORED_DIRS.has(entry.name)) continue;
      if (
        entry.name === "assets" ||
        entry.name === "reference" ||
        entry.name === "media" ||
        entry.name === "derived" ||
        entry.name === "web" ||
        entry.name === "dist" ||
        entry.name === "verify" ||
        entry.name === "brand" ||
        entry.name === "plates" ||
        entry.name === "spec"
      ) {
        continue;
      }
      await walk(join(dir, entry.name), depth + 1);
    }
  }

  await walk(root, 0);

  found.sort((a, b) => {
    const tDiff = Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
    if (tDiff !== 0) return tDiff;
    return a.relPath.localeCompare(b.relPath);
  });

  return found;
}

export async function readWorkspaceImageDataUrl(
  workspaceRoot: string,
  relPath: string,
  options?: {
    maxWidth?: number;
    quality?: number;
    assets?: ResolvedPluginAssets;
    signal?: AbortSignal;
  },
): Promise<WorkspaceImageResult> {
  try {
    const absPath = await resolveConfinedWorkspacePath(workspaceRoot, relPath);
    if (!existsSync(absPath)) {
      return { found: false, relPath, mime: "", dataUrl: "", error: "File not found" };
    }
    const ext = extname(absPath).toLowerCase();
    const mime = MIME_BY_EXT[ext];
    if (mime === undefined) {
      return { found: false, relPath, mime: "", dataUrl: "", error: "Unsupported image extension" };
    }
    const info = await stat(absPath);
    if (!info.isFile() || info.size > MAX_IMAGE_BYTES) {
      return { found: false, relPath, mime: "", dataUrl: "", error: "File is not a readable image under 15MB" };
    }
    if (options?.assets !== undefined) {
      const optimized = await optimizeSingleImage(
        {
          realPath: absPath,
          mtimeMs: info.mtimeMs,
          size: info.size,
          maxWidth: options.maxWidth,
          quality: options.quality ?? 85,
        },
        options.assets,
        options.signal,
      );
      if (optimized !== null) {
        return {
          found: true,
          relPath,
          mime: optimized.mime,
          dataUrl: `data:${optimized.mime};base64,${optimized.bytes.toString("base64")}`,
        };
      }
    }
    const bytes = await readFile(absPath);
    return {
      found: true,
      relPath,
      mime,
      dataUrl: `data:${mime};base64,${bytes.toString("base64")}`,
    };
  } catch (error) {
    return {
      found: false,
      relPath,
      mime: "",
      dataUrl: "",
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

function isExternalOrSpecialUrl(raw: string): boolean {
  const s = raw.trim();
  return (
    s === "" ||
    s.startsWith("#") ||
    s.startsWith("data:") ||
    s.startsWith("blob:") ||
    s.startsWith("http://") ||
    s.startsWith("https://") ||
    s.startsWith("//")
  );
}

async function resolveConfinedDeckAsset(
  deckRealRoot: string,
  baseDir: string,
  rawRef: string,
): Promise<string | null> {
  const cleaned = rawRef.split(/[?#]/)[0]?.trim() ?? "";
  if (cleaned === "" || cleaned.includes("\0") || isExternalOrSpecialUrl(cleaned)) {
    return null;
  }
  const candidate = resolve(baseDir, cleaned);
  if (candidate !== deckRealRoot && !candidate.startsWith(`${deckRealRoot}${sep}`)) {
    return null;
  }
  if (!existsSync(candidate)) return null;
  const realTarget = await realpath(candidate).catch(() => null);
  if (realTarget === null) return null;
  if (realTarget !== deckRealRoot && !realTarget.startsWith(`${deckRealRoot}${sep}`)) {
    return null;
  }
  return realTarget;
}

interface InlinedHtmlCacheEntry {
  deps: Array<{ path: string; mtimeMs: number; size: number }>;
  result: DeckHtmlPreviewResult;
}

const MAX_INLINED_HTML_CACHE = 6;
const inlinedHtmlCache = new Map<string, InlinedHtmlCacheEntry>();

async function isCacheEntryFresh(entry: InlinedHtmlCacheEntry): Promise<boolean> {
  for (const dep of entry.deps) {
    const info = await stat(dep.path).catch(() => null);
    if (info === null || !info.isFile() || info.mtimeMs !== dep.mtimeMs || info.size !== dep.size) {
      return false;
    }
  }
  return true;
}

function setInlinedHtmlCache(key: string, entry: InlinedHtmlCacheEntry): void {
  inlinedHtmlCache.delete(key);
  inlinedHtmlCache.set(key, entry);
  while (inlinedHtmlCache.size > MAX_INLINED_HTML_CACHE) {
    const oldest = inlinedHtmlCache.keys().next().value;
    if (oldest === undefined) break;
    inlinedHtmlCache.delete(oldest);
  }
}

const INLINE_WEBP_QUALITY = 86;

async function inlineAssetUrl(
  deckRealRoot: string,
  baseDir: string,
  rawRef: string,
  cache: Map<string, string>,
  depMap: Map<string, { mtimeMs: number; size: number }>,
  preOptimized?: Map<string, OptimizedImageResult>,
): Promise<string | null> {
  const realTarget = await resolveConfinedDeckAsset(deckRealRoot, baseDir, rawRef);
  if (realTarget === null) return null;
  const cached = cache.get(realTarget);
  if (cached !== undefined) return cached;

  const ext = extname(realTarget).toLowerCase();
  const mime = MIME_BY_EXT[ext];
  if (mime === undefined) return null;
  const info = await stat(realTarget).catch(() => null);
  if (info === null || !info.isFile() || info.size > MAX_IMAGE_BYTES) return null;

  depMap.set(realTarget, { mtimeMs: info.mtimeMs, size: info.size });
  if (preOptimized !== undefined) {
    const optKey = buildOptimizeKey({
      realPath: realTarget,
      mtimeMs: info.mtimeMs,
      size: info.size,
      quality: INLINE_WEBP_QUALITY,
    });
    const hit = preOptimized.get(optKey);
    if (hit !== undefined) {
      const dataUrl = `data:${hit.mime};base64,${hit.bytes.toString("base64")}`;
      cache.set(realTarget, dataUrl);
      return dataUrl;
    }
  }
  const bytes = await readFile(realTarget);
  const dataUrl = `data:${mime};base64,${bytes.toString("base64")}`;
  cache.set(realTarget, dataUrl);
  return dataUrl;
}

async function collectCssAssetSpecs(
  cssText: string,
  deckRealRoot: string,
  cssDir: string,
  specsByPath: Map<string, ImageOptimizeSpec>,
): Promise<void> {
  const matches = [...cssText.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi)];
  for (const m of matches) {
    const rawUrl = m[2] ?? "";
    const realTarget = await resolveConfinedDeckAsset(deckRealRoot, cssDir, rawUrl);
    if (realTarget === null || specsByPath.has(realTarget)) continue;
    const ext = extname(realTarget).toLowerCase();
    if (MIME_BY_EXT[ext] === undefined) continue;
    const info = await stat(realTarget).catch(() => null);
    if (info === null || !info.isFile() || info.size > MAX_IMAGE_BYTES) continue;
    specsByPath.set(realTarget, {
      realPath: realTarget,
      mtimeMs: info.mtimeMs,
      size: info.size,
      quality: INLINE_WEBP_QUALITY,
    });
  }
}

async function rewriteCssAssetUrls(
  cssText: string,
  deckRealRoot: string,
  cssDir: string,
  cache: Map<string, string>,
  depMap: Map<string, { mtimeMs: number; size: number }>,
  onMissing: () => void,
  preOptimized?: Map<string, OptimizedImageResult>,
): Promise<string> {
  const matches = [...cssText.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi)];
  if (matches.length === 0) return cssText;

  let out = "";
  let cursor = 0;
  for (const m of matches) {
    const start = m.index ?? 0;
    const full = m[0];
    const quote = m[1] || '"';
    const rawUrl = m[2] ?? "";
    out += cssText.slice(cursor, start);
    const inlined = await inlineAssetUrl(deckRealRoot, cssDir, rawUrl, cache, depMap, preOptimized);
    if (inlined === null && !isExternalOrSpecialUrl(rawUrl)) onMissing();
    out += inlined !== null ? `url(${quote}${inlined}${quote})` : full;
    cursor = start + full.length;
  }
  out += cssText.slice(cursor);
  return out;
}

async function buildInlinedDeckHtml(
  workspaceRoot: string,
  deckRelPath: string,
  options: {
    stripScripts: boolean;
    assets?: ResolvedPluginAssets;
    signal?: AbortSignal;
  },
): Promise<DeckHtmlPreviewResult> {
  const normalizedDeck = deckRelPath.trim() === "" ? "." : deckRelPath.trim();
  const root = assertAbsoluteWorkspace(workspaceRoot);
  const deckAbs =
    normalizedDeck === "."
      ? root
      : await resolveConfinedWorkspacePath(root, normalizedDeck);
  const deckRealRoot = await realpath(deckAbs);
  const htmlAbs = await resolveConfinedWorkspacePath(deckRealRoot, "web/index.html");
  const htmlRelPath = toPosix(relative(root, htmlAbs));

  const htmlStat = await stat(htmlAbs).catch(() => null);
  if (htmlStat === null || !htmlStat.isFile()) {
    return {
      found: false,
      deckRelPath: normalizedDeck,
      htmlRelPath,
      slideCount: 0,
      html: "",
      error: `Missing HTML deck entry: ${htmlRelPath}`,
    };
  }

  const optMode = options.assets !== undefined ? "webp" : "raw";
  const cacheKey = `${htmlAbs}:${options.stripScripts ? "preview" : "standalone"}:${optMode}`;
  const existing = inlinedHtmlCache.get(cacheKey);
  if (existing !== undefined && (await isCacheEntryFresh(existing))) {
    // Refresh LRU order
    setInlinedHtmlCache(cacheKey, existing);
    return { ...existing.result, deckRelPath: normalizedDeck, htmlRelPath };
  }

  const htmlDir = dirname(htmlAbs);
  const assetCache = new Map<string, string>();
  const depMap = new Map<string, { mtimeMs: number; size: number }>([
    [htmlAbs, { mtimeMs: htmlStat.mtimeMs, size: htmlStat.size }],
  ]);
  let html = await readFile(htmlAbs, "utf8");
  // Draft assets may arrive after the HTML. A missing dependency has no mtime
  // to invalidate a cache entry, so retry it on the next preview request.
  let cacheable = true;
  const onMissing = () => { cacheable = false; };

  // 1. Collect linked stylesheets & pre-scan all local images so WebP conversion runs in ONE batch
  const linkMatches = [...html.matchAll(/<link\b[^>]*rel=["']stylesheet["'][^>]*>/gi)];
  const resolvedLinks: Array<{ tag: string; href: string; cssAbs: string; cssRaw: string }> = [];
  for (const m of linkMatches) {
    const tag = m[0];
    const hrefMatch = tag.match(/\bhref=(["'])([^"']+)\1/i);
    const href = hrefMatch?.[2];
    if (href === undefined || isExternalOrSpecialUrl(href)) continue;
    const cssAbs = await resolveConfinedDeckAsset(deckRealRoot, htmlDir, href);
    if (cssAbs === null || extname(cssAbs).toLowerCase() !== ".css") { onMissing(); continue; }
    const cssInfo = await stat(cssAbs).catch(() => null);
    if (cssInfo === null || !cssInfo.isFile()) { onMissing(); continue; }
    const cssRaw = await readFile(cssAbs, "utf8").catch(() => null);
    if (cssRaw === null) { onMissing(); continue; }
    depMap.set(cssAbs, { mtimeMs: cssInfo.mtimeMs, size: cssInfo.size });
    resolvedLinks.push({ tag, href, cssAbs, cssRaw });
  }

  let preOptimized: Map<string, OptimizedImageResult> | undefined;
  if (options.assets !== undefined) {
    const specsByPath = new Map<string, ImageOptimizeSpec>();
    for (const link of resolvedLinks) {
      await collectCssAssetSpecs(link.cssRaw, deckRealRoot, dirname(link.cssAbs), specsByPath);
    }
    await collectCssAssetSpecs(html, deckRealRoot, htmlDir, specsByPath);
    const attrScan = [...html.matchAll(/\b(src|poster|xlink:href|href)=(["'])([^"']+)\2/gi)];
    for (const m of attrScan) {
      const rawUrl = m[3] ?? "";
      const ext = extname((rawUrl.split(/[?#]/)[0] ?? "").trim()).toLowerCase();
      if (!IMAGE_EXTENSIONS.has(ext) || isExternalOrSpecialUrl(rawUrl)) continue;
      const realTarget = await resolveConfinedDeckAsset(deckRealRoot, htmlDir, rawUrl);
      if (realTarget === null || specsByPath.has(realTarget)) continue;
      const info = await stat(realTarget).catch(() => null);
      if (info === null || !info.isFile() || info.size > MAX_IMAGE_BYTES) continue;
      specsByPath.set(realTarget, {
        realPath: realTarget,
        mtimeMs: info.mtimeMs,
        size: info.size,
        quality: INLINE_WEBP_QUALITY,
      });
    }
    if (specsByPath.size > 0) {
      preOptimized = await optimizeImagesBatch([...specsByPath.values()], options.assets, options.signal);
    }
  }

  for (const link of resolvedLinks) {
    const cssRewritten = await rewriteCssAssetUrls(
      link.cssRaw,
      deckRealRoot,
      dirname(link.cssAbs),
      assetCache,
      depMap,
      onMissing,
      preOptimized,
    );
    html = html.replace(link.tag, `<style data-inlined-href="${link.href}">${cssRewritten}</style>`);
  }

  // 2. Rewrite url(...) inside inline <style> blocks and style="..." attributes
  html = await rewriteCssAssetUrls(html, deckRealRoot, htmlDir, assetCache, depMap, onMissing, preOptimized);

  // 3. Inline relative src="..." / xlink:href="..." / href="..." for image assets
  const attrMatches = [...html.matchAll(/\b(src|poster|xlink:href|href)=(["'])([^"']+)\2/gi)];
  if (attrMatches.length > 0) {
    let rebuilt = "";
    let cursor = 0;
    for (const m of attrMatches) {
      const start = m.index ?? 0;
      const full = m[0];
      const attrName = m[1] ?? "src";
      const quote = m[2] ?? '"';
      const rawUrl = m[3] ?? "";
      rebuilt += html.slice(cursor, start);
      const ext = extname((rawUrl.split(/[?#]/)[0] ?? "").trim()).toLowerCase();
      if (IMAGE_EXTENSIONS.has(ext) && !isExternalOrSpecialUrl(rawUrl)) {
        const inlined = await inlineAssetUrl(deckRealRoot, htmlDir, rawUrl, assetCache, depMap, preOptimized);
        if (inlined === null) onMissing();
        rebuilt += inlined !== null ? `${attrName}=${quote}${inlined}${quote}` : full;
      } else {
        rebuilt += full;
      }
      cursor = start + full.length;
    }
    rebuilt += html.slice(cursor);
    html = rebuilt;
  }

  options.signal?.throwIfAborted();
  const parsed = inspectMarkup(html, options.stripScripts);
  const result: DeckHtmlPreviewResult = {
    found: true,
    deckRelPath: normalizedDeck,
    htmlRelPath,
    ...parsed,
  };
  if (cacheable) setInlinedHtmlCache(cacheKey, {
    deps: [...depMap.entries()].map(([path, meta]) => ({ path, ...meta })),
    result,
  });
  return result;
}

/**
 * Read a deck's `web/index.html` and inline all local stylesheets and images
 * (confined strictly within the deck directory) into self-contained `data:` URIs
 * so live HTML slides render identically in both `dsh web` and `DSH Desktop`.
 */
export async function readDeckHtmlPreview(
  workspaceRoot: string,
  deckRelPath: string,
  options?: { assets?: ResolvedPluginAssets; signal?: AbortSignal },
): Promise<DeckHtmlPreviewResult> {
  return buildInlinedDeckHtml(workspaceRoot, deckRelPath, {
    stripScripts: true,
    assets: options?.assets,
    signal: options?.signal,
  });
}

/**
 * Build a standalone, offline-ready single-file HTML deck with all local stylesheets
 * and images inlined as `data:` URIs while preserving interactive keyboard/navigation scripts.
 */
export async function readStandaloneDeckHtml(
  workspaceRoot: string,
  deckRelPath: string,
  options?: { assets?: ResolvedPluginAssets; signal?: AbortSignal },
): Promise<DeckHtmlPreviewResult> {
  return buildInlinedDeckHtml(workspaceRoot, deckRelPath, {
    stripScripts: false,
    assets: options?.assets,
    signal: options?.signal,
  });
}
