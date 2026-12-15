import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { cp, mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

import { afterEach, describe, expect, it } from "vitest";

import { loadBrandAssets, resolvePluginAssets } from "../src/host/assets.ts";

const execFileAsync = promisify(execFile);
const tempDirs: string[] = [];

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir !== undefined) {
      await rm(dir, { recursive: true, force: true });
    }
  }
});

describe("single-source asset resolution & sync-assets.mjs", () => {
  it("resolves monorepo skill and brand assets in dev mode", async () => {
    const assets = resolvePluginAssets();
    expect(assets.mode).toBe("monorepo");
    expect(existsSync(assets.skillFile)).toBe(true);
    expect(existsSync(join(assets.scriptsDir, "html_to_pptx.py"))).toBe(true);
    expect(existsSync(join(assets.brandDir, "oil-slide-mark-512.png"))).toBe(true);
    expect(existsSync(join(assets.brandDir, "empty-deck-cobalt.webp"))).toBe(true);

    const brand = await loadBrandAssets(assets.brandDir);
    expect(brand.markDataUrl.startsWith("data:image/png;base64,")).toBe(true);
    expect(brand.emptyDeckCobaltDataUrl.startsWith("data:image/webp;base64,")).toBe(true);
  });

  it("keeps the previous bundle on invalid source trees and refuses unrelated destinations", async () => {
    const mono = resolvePluginAssets();
    const script = join(mono.pluginRoot, "scripts", "sync-assets.mjs");
    const root = await mkdtemp(join(tmpdir(), "oil-sync-fail-"));
    tempDirs.push(root);
    const source = join(root, "oil-slide");
    const out = join(root, "bundled-assets");
    await cp(mono.skillDir, source, { recursive: true });
    await mkdir(join(out, "skill"), { recursive: true });
    const marker = join(out, "skill", "existing");
    await writeFile(marker, "original");
    const sync = (path: string) => execFileAsync(process.execPath, [script, "--repo-root", root, "--out", path]);
    await expect(sync(source)).rejects.toThrow(/non-bundle/);
    await expect(sync(join(source, "dist"))).rejects.toThrow(/overlaps/);
    await symlink(join(source, "SKILL.md"), join(source, "linked-file"));
    await expect(sync(out)).rejects.toThrow(/linked asset/);
    expect(existsSync(marker)).toBe(true);
    expect(existsSync(join(source, "SKILL.md"))).toBe(true);
  });

  it("packages self-contained bundled-assets in an isolated temp directory", async () => {
    const tempPluginRoot = await mkdtemp(join(tmpdir(), "dsh-oil-slide-pack-"));
    tempDirs.push(tempPluginRoot);
    const tempAssetsDir = join(tempPluginRoot, "assets");
    const mono = resolvePluginAssets();
    await cp(mono.brandDir, tempAssetsDir, { recursive: true });
    const tempSkillDir = join(tempPluginRoot, "oil-slide");
    await cp(mono.skillDir, tempSkillDir, { recursive: true });
    await writeFile(join(tempSkillDir, ".env.local"), "");
    await mkdir(join(tempSkillDir, "scripts", "__pycache__"), { recursive: true });

    const outRoot = join(tempPluginRoot, "bundled-assets");
    const scriptPath = join(mono.pluginRoot, "scripts", "sync-assets.mjs");
    await execFileAsync(process.execPath, [
      scriptPath,
      "--plugin-root",
      tempPluginRoot,
      "--repo-root",
      tempPluginRoot,
      "--out",
      outRoot,
    ]);

    const skillDir = join(outRoot, "skill");
    const brandDir = join(outRoot, "brand");

    expect(existsSync(join(skillDir, "SKILL.md"))).toBe(true);
    expect(existsSync(join(skillDir, "scripts", "html_to_pptx.py"))).toBe(true);
    expect(existsSync(join(skillDir, ".env.local"))).toBe(false);
    expect(existsSync(join(skillDir, "scripts", "__pycache__"))).toBe(false);
    expect(existsSync(join(brandDir, "oil-slide-mark-512.png"))).toBe(true);
    expect(existsSync(join(brandDir, "empty-deck-cobalt.webp"))).toBe(true);

    const bundled = resolvePluginAssets({ pluginRoot: tempPluginRoot });
    expect(bundled.mode).toBe("bundled");
    expect(bundled.skillDir).toBe(skillDir);
    expect(bundled.brandDir).toBe(brandDir);
  });
});

describe("committed plugin distribution", () => {
  it("has three portable entrypoints without local filesystem module IDs", async () => {
    const { readFile } = await import("node:fs/promises");
    const root = resolvePluginAssets().pluginRoot;
    for (const name of ["index", "client", "typert.host"]) {
      const code = await readFile(join(root, "lib", name+".js"), "utf8");
      expect(code.length).toBeGreaterThan(1000);
      expect(code).not.toContain(root);
      expect(code).not.toMatch(/\/(?:Users|tmp|home|private\/var|var\/folders)\/|\.pnpm\/|file:\/\/\//);
    }
  });

  it("ships the same CLI implementations that development mode uses", async () => {
    const { readFile } = await import("node:fs/promises");
    const mono = resolvePluginAssets(), packaged = resolvePluginAssets({ preferBundled: true });
    for (const name of ["_deck_contract.py", "_chrome_checks.py", "_slide_transaction.py", "manage_slides.py", "verify_deck.py",
      "deck_shell.py", "brand_ref.py", "crop_asset.py", "fill_media_slot.py"]) {
      const source = await readFile(join(mono.scriptsDir, name));
      expect((await readFile(join(packaged.scriptsDir, name))).equals(source)).toBe(true);
    }
  });
});
