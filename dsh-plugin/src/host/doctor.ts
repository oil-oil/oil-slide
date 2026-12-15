import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";

import type { ResolvedPluginAssets } from "./assets.ts";
import { inspectImageTokenStatus } from "./credentials.ts";
import type { DoctorCheck, DoctorReport } from "../shared/types.ts";

const execFileAsync = promisify(execFile);

const REQUIRED_SCRIPTS = [
  "html_to_pptx.py",
  "deck_shell.py",
  "measure_slide_layout.py",
  "prepare_plate.py",
  "verify_deck.py",
  "manage_slides.py",
  "fill_media_slot.py",
  "_deck_contract.py",
  "_chrome_checks.py",
  "_slide_transaction.py",
] as const;

interface PythonProbeOutput {
  version: string;
  major: number;
  minor: number;
  pillow: boolean;
  pptx: boolean;
  playwright: boolean;
  chromiumPath: string | null;
}

const PYTHON_PROBE_SCRIPT = `
import json, sys, os
out = {
  "version": f"{sys.version_info.major}.{sys.version_info.minor}.{sys.version_info.micro}",
  "major": sys.version_info.major,
  "minor": sys.version_info.minor,
  "pillow": False,
  "pptx": False,
  "playwright": False,
  "chromiumPath": None,
}
try:
  import PIL
  out["pillow"] = True
except Exception:
  pass
try:
  import pptx
  out["pptx"] = True
except Exception:
  pass
try:
  import playwright
  out["playwright"] = True
  from playwright.sync_api import sync_playwright
  try:
    with sync_playwright() as p:
      exe = p.chromium.executable_path
      if exe and os.path.exists(exe):
        out["chromiumPath"] = exe
  except Exception:
    pass
except Exception:
  pass
print(json.dumps(out))
`.trim();

function candidatePythonBins(assets: ResolvedPluginAssets): string[] {
  const list: string[] = [];
  const envPy = (process.env.OIL_SLIDE_PYTHON || process.env.OIL_PPT_PYTHON)?.trim();
  if (envPy !== undefined && envPy !== "") list.push(envPy);
  if (assets.repoRoot !== null) {
    const venvPy = join(assets.repoRoot, ".venv", "bin", "python");
    if (existsSync(venvPy)) list.push(venvPy);
  }
  list.push("python3", "python");
  return [...new Set(list)];
}

async function probePython(
  bin: string,
  signal?: AbortSignal,
): Promise<PythonProbeOutput | null> {
  try {
    const { stdout } = await execFileAsync(bin, ["-c", PYTHON_PROBE_SCRIPT], {
      timeout: 8000,
      signal,
    });
    const parsed = JSON.parse(stdout.trim()) as PythonProbeOutput;
    if (typeof parsed.version === "string") return parsed;
    return null;
  } catch {
    signal?.throwIfAborted();
    return null;
  }
}

let cachedBestPython:
  | { key: string; value: { bin: string; probe: PythonProbeOutput } | null; expiresAt: number }
  | null = null;
let cachedFastPython: { key: string; bin: string | null; expiresAt: number } | null = null;

function pythonCacheKey(assets: ResolvedPluginAssets): string {
  return `${assets.repoRoot ?? ""}|${process.env.OIL_SLIDE_PYTHON ?? ""}|${process.env.OIL_PPT_PYTHON ?? ""}`;
}

/**
 * Lightweight Python 3.10+ lookup for stdlib-only scripts (e.g. deck_shell.py)
 * without importing Playwright or launching Chromium drivers.
 */
export async function resolvePythonBinFast(
  assets: ResolvedPluginAssets,
  signal?: AbortSignal,
): Promise<string | null> {
  signal?.throwIfAborted();
  const key = pythonCacheKey(assets);
  const now = Date.now();
  if (cachedFastPython !== null && cachedFastPython.key === key && cachedFastPython.expiresAt > now) {
    return cachedFastPython.bin;
  }
  if (cachedBestPython !== null && cachedBestPython.key === key && cachedBestPython.expiresAt > now) {
    return cachedBestPython.value?.bin ?? null;
  }
  for (const bin of candidatePythonBins(assets)) {
    try {
      const { stdout } = await execFileAsync(
        bin,
        ["-c", "import sys; print(f'{sys.version_info.major}.{sys.version_info.minor}')"],
        { timeout: 3000, signal },
      );
      const [maj, min] = stdout.trim().split(".").map((s) => Number.parseInt(s, 10));
      if (Number.isFinite(maj) && Number.isFinite(min) && (maj! > 3 || (maj === 3 && min! >= 10))) {
        cachedFastPython = { key, bin, expiresAt: now + 60_000 };
        return bin;
      }
    } catch {
      signal?.throwIfAborted();
    }
  }
  cachedFastPython = { key, bin: null, expiresAt: now + 15_000 };
  return null;
}

export async function resolveBestPython(
  assets: ResolvedPluginAssets,
  signal?: AbortSignal,
  options?: { forceRefresh?: boolean },
): Promise<{ bin: string; probe: PythonProbeOutput } | null> {
  signal?.throwIfAborted();
  const key = pythonCacheKey(assets);
  const now = Date.now();
  if (
    !options?.forceRefresh &&
    cachedBestPython !== null &&
    cachedBestPython.key === key &&
    cachedBestPython.expiresAt > now
  ) {
    return cachedBestPython.value;
  }
  let fallback: { bin: string; probe: PythonProbeOutput } | null = null;
  for (const bin of candidatePythonBins(assets)) {
    const probe = await probePython(bin, signal);
    if (probe === null) continue;
    const isPy310 = probe.major > 3 || (probe.major === 3 && probe.minor >= 10);
    if (isPy310 && probe.pillow && probe.pptx && probe.playwright) {
      const result = { bin, probe };
      cachedBestPython = { key, value: result, expiresAt: now + 60_000 };
      return result;
    }
    if (isPy310 && (fallback === null || (probe.pillow && !fallback.probe.pillow))) {
      fallback = { bin, probe };
    }
  }
  cachedBestPython = { key, value: fallback, expiresAt: now + 30_000 };
  return fallback;
}

export async function runEnvironmentDoctor(options: {
  assets: ResolvedPluginAssets;
  ctx?: { get?: (name: string) => unknown };
  signal?: AbortSignal;
  env?: NodeJS.ProcessEnv;
  platform?: NodeJS.Platform;
  homeDir?: string;
}): Promise<DoctorReport> {
  const { assets, ctx, signal, env, platform, homeDir } = options;
  const checks: DoctorCheck[] = [];

  // 1. Skill & scripts
  const missingScripts = REQUIRED_SCRIPTS.filter(
    (name) => !existsSync(join(assets.scriptsDir, name)),
  );
  checks.push(
    missingScripts.length === 0
      ? {
          id: "scripts",
          label: "oil-slide 脚本",
          status: "ok",
          detail: `已就绪（${assets.mode} 模式，${REQUIRED_SCRIPTS.length} 个核心脚本）`,
        }
      : {
          id: "scripts",
          label: "oil-slide 脚本",
          status: "missing",
          detail: `缺少脚本: ${missingScripts.join(", ")}`,
          fixHint: "请检查 oil-slide/scripts/ 或重新执行 pnpm sync:assets",
        },
  );

  // 2. Python + Pillow + python-pptx + Playwright/Chromium
  const py = await resolveBestPython(assets, signal, { forceRefresh: true });
  if (py === null) {
    checks.push({
      id: "python",
      label: "Python 3.10+",
      status: "missing",
      detail: "未检测到可用 Python 3.10+ 运行时",
      fixHint: "安装 Python 3.10+ 或设置环境变量 OIL_PPT_PYTHON",
    });
    checks.push({
      id: "python-deps",
      label: "Pillow / python-pptx / Playwright",
      status: "missing",
      detail: "因缺少 Python 运行时跳过依赖检查",
      fixHint: "pip install pillow python-pptx playwright && playwright install chromium",
    });
  } else {
    const pyOk = py.probe.major > 3 || (py.probe.major === 3 && py.probe.minor >= 10);
    checks.push({
      id: "python",
      label: "Python 3.10+",
      status: pyOk ? "ok" : "warn",
      detail: `Python ${py.probe.version} (${py.bin})`,
      ...(pyOk ? {} : { fixHint: "建议升级至 Python 3.10+" }),
    });

    const missingLibs: string[] = [];
    if (!py.probe.pillow) missingLibs.push("Pillow");
    if (!py.probe.pptx) missingLibs.push("python-pptx");
    if (!py.probe.playwright) missingLibs.push("playwright");

    if (missingLibs.length > 0) {
      checks.push({
        id: "python-deps",
        label: "渲染与 PPTX 依赖",
        status: "missing",
        detail: `缺少: ${missingLibs.join(", ")}`,
        fixHint: `${py.bin} -m pip install pillow python-pptx playwright && ${py.bin} -m playwright install chromium`,
      });
    } else if (py.probe.chromiumPath === null) {
      checks.push({
        id: "python-deps",
        label: "渲染与 PPTX 依赖",
        status: "warn",
        detail: "Pillow / python-pptx / playwright 已安装，但未找到 Chromium 浏览器",
        fixHint: `${py.bin} -m playwright install chromium`,
      });
    } else {
      checks.push({
        id: "python-deps",
        label: "渲染与 PPTX 依赖",
        status: "ok",
        detail: "Pillow、python-pptx、Playwright & Chromium 均已就绪",
      });
    }
  }

  // 3. Oil Slide image login / token (OIL_SLIDE_TOKEN, OIL_TOKEN, or oil-slide/config.json)
  const token = await inspectImageTokenStatus(ctx, { env, platform, homeDir });
  checks.push(
    token.configured
      ? {
          id: "token",
          label: "Oil Slide 生图登录",
          status: "ok",
          detail: `已检测到 ${token.foundKeys.join(", ")}（来源：${token.source}；若宿主自带生图工具也可直接使用）`,
        }
      : {
          id: "token",
          label: "Oil Slide 生图登录",
          status: "warn",
          detail:
            "未检测到 OIL_SLIDE_TOKEN、OIL_TOKEN 或本机 oil-slide/config.json（可选：若宿主自带生图工具则无需登录）",
          fixHint: "运行 node <skill>/scripts/oiloil-image.mjs login（或使用宿主自带的生图工具）",
        },
  );

  const ok = checks.every((c) => c.status !== "missing");

  return {
    ok,
    pythonBin: py?.bin ?? null,
    skillDir: assets.skillDir,
    checks,
  };
}
