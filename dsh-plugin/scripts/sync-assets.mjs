#!/usr/bin/env node
/**
 * Sync single-source assets from the Oil Slide repository into
 * `dsh-plugin/bundled-assets/` for `npm pack` / `pnpm pack` publishing.
 *
 * Source of truth for the committed distribution:
 * - ../oil-slide/                        -> bundled-assets/skill/
 * - ./assets/oil-slide-mark-512.png      -> bundled-assets/brand/oil-slide-mark-512.png
 * - ./assets/empty-deck-cobalt.webp      -> bundled-assets/brand/empty-deck-cobalt.webp
 */
import { cp, lstat, mkdir, mkdtemp, readdir, realpath, rename, rm } from "node:fs/promises";
import { basename, dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const IGNORED_NAMES = new Set([
  "__pycache__",
  ".DS_Store",
  ".git",
  ".pytest_cache",
  ".venv",
  "node_modules",
  "Thumbs.db",
  "Desktop.ini",
]);

const BRAND_FILES = [
  "oil-slide-mark-512.png",
  "empty-deck-cobalt.webp",
];

async function shouldCopy(srcPath) {
  const name = basename(srcPath);
  if (IGNORED_NAMES.has(name) || name.startsWith(".env") || name.endsWith(".pyc")) return false;
  if ((await lstat(srcPath)).isSymbolicLink()) throw new Error(`Refusing linked asset: ${srcPath}`);
  return true;
}

async function assertExists(targetPath, label) {
  try {
    if (!(await lstat(targetPath)).isFile()) throw new Error();
  } catch {
    throw new Error(`Missing required source (${label}): ${targetPath}`);
  }
}

export async function syncBundledAssets(options = {}) {
  const scriptDir = dirname(fileURLToPath(import.meta.url));
  const pluginRoot = resolve(options.pluginRoot ?? resolve(scriptDir, ".."));
  const repoRoot = resolve(options.repoRoot ?? resolve(pluginRoot, ".."));
  const outRoot = resolve(options.outRoot ?? join(pluginRoot, "bundled-assets"));

  const skillSrc = join(repoRoot, "oil-slide");
  const brandSrc = join(pluginRoot, "assets");

  for (const file of ["SKILL.md", "scripts/manage_slides.py", "scripts/_chrome_checks.py", "scripts/_slide_transaction.py"]) {
    await assertExists(join(skillSrc, file), `oil-slide/${file}`);
  }
  for (const file of BRAND_FILES) {
    await assertExists(join(brandSrc, file), `dsh-plugin/assets/${file}`);
  }

  // A mistyped --out must never clear the repository or a source directory.
  const existing = await lstat(outRoot).catch(err => {
    if (err.code !== "ENOENT") throw err;
    return null;
  });
  if (existing && (!existing.isDirectory() ||
      (await readdir(outRoot)).some(name => !["skill", "brand", ".DS_Store"].includes(name)))) {
    throw new Error("Refusing to replace a non-bundle destination");
  }
  const parent = dirname(outRoot);
  await mkdir(parent, { recursive: true });
  const target = join(await realpath(parent), basename(outRoot));
  for (const src of [skillSrc, brandSrc]) {
    const source = await realpath(src);
    if (target === source || target.startsWith(source + sep) || source.startsWith(target + sep)) {
      throw new Error("Bundle destination overlaps the source");
    }
  }
  // Copy and validate the whole tree before replacing the previous distribution.
  const temp = await mkdtemp(join(parent, ".sync-assets-"));
  const next = join(temp, "next");
  const prior = join(temp, "prior");
  let backedUp = false;
  try {
    await mkdir(join(next, "brand"), { recursive: true });
    await cp(skillSrc, join(next, "skill"), { recursive: true, filter: shouldCopy });
    for (const file of BRAND_FILES) {
      await cp(join(brandSrc, file), join(next, "brand", file));
    }
    if (existing) {
      await rename(outRoot, prior);
      backedUp = true;
    }
    await rename(next, outRoot);
    backedUp = false;
  } finally {
    if (backedUp) await rename(prior, outRoot);
    await rm(temp, { recursive: true, force: true });
  }

  return {
    outRoot,
    skillDir: join(outRoot, "skill"),
    brandDir: join(outRoot, "brand"),
  };
}

const isDirectRun =
  process.argv[1] !== undefined &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  const args = process.argv.slice(2);
  const options = {};
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === "--out" && args[i + 1]) {
      options.outRoot = args[i + 1];
      i += 1;
    } else if (args[i] === "--plugin-root" && args[i + 1]) {
      options.pluginRoot = args[i + 1];
      i += 1;
    } else if (args[i] === "--repo-root" && args[i + 1]) {
      options.repoRoot = args[i + 1];
      i += 1;
    } else {
      throw new Error(`Unknown or incomplete sync argument: ${args[i]}`);
    }
  }
  const result = await syncBundledAssets(options);
  console.log(`[sync-assets] synced single-source assets to ${result.outRoot}`);
}
