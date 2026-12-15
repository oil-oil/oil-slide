import { z } from "zod";
import Schema from "@deepseek-ai/schemastery";
import { existsSync } from "node:fs";
import { lstat, mkdir, readFile, readdir, readlink, realpath, rename, rm, stat } from "node:fs/promises";
import path, { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { TypertRemoteService } from "@deepseek-ai/dsh-typert-protocol";
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { homedir, tmpdir } from "node:os";
import { createHash, randomUUID } from "node:crypto";
import { defaultTreeAdapter, html, parse, serialize } from "parse5";
import { BUNDLED_SKILL_RANK } from "@deepseek-ai/dsh-skill";
import { defineTool } from "@deepseek-ai/dsh-tools";
const MIME_BY_EXT$1 = {
	".webp": "image/webp",
	".png": "image/png",
	".jpg": "image/jpeg",
	".jpeg": "image/jpeg",
	".svg": "image/svg+xml"
};
const brandCache = /* @__PURE__ */ new Map();
/**
* Find the dsh-plugin package root starting from the executing module directory.
*/
function findPluginRoot(fromUrl = import.meta.url) {
	let cursor = dirname(fileURLToPath(fromUrl));
	for (let depth = 0; depth < 6; depth += 1) {
		if (existsSync(join(cursor, "package.json"))) return cursor;
		const parent = dirname(cursor);
		if (parent === cursor) break;
		cursor = parent;
	}
	return resolve(dirname(fileURLToPath(fromUrl)), "..");
}
/**
* Single-source asset resolution:
* 1. Dev/monorepo mode: resolves directly from parent repo (`../oil-slide`, `./assets`).
* 2. Packed/installed mode: falls back to `bundled-assets/` produced by `scripts/sync-assets.mjs`.
*/
function resolvePluginAssets(options) {
	const pluginRoot = resolve(options?.pluginRoot ?? findPluginRoot());
	const parentRepo = resolve(pluginRoot, "..");
	const monoSkillDir = join(parentRepo, "oil-slide");
	const monoSkillFile = join(monoSkillDir, "SKILL.md");
	const monoBrandDir = join(pluginRoot, "assets");
	const bundledRoot = join(pluginRoot, "bundled-assets");
	const bundledSkillDir = join(bundledRoot, "skill");
	const bundledSkillFile = join(bundledSkillDir, "SKILL.md");
	const bundledBrandDir = join(bundledRoot, "brand");
	const hasMonorepo = existsSync(monoSkillFile) && existsSync(monoBrandDir);
	const hasBundled = existsSync(bundledSkillFile) && existsSync(bundledBrandDir);
	if (options?.preferBundled === true && hasBundled) return {
		mode: "bundled",
		pluginRoot,
		repoRoot: hasMonorepo ? parentRepo : null,
		skillDir: bundledSkillDir,
		skillFile: bundledSkillFile,
		scriptsDir: join(bundledSkillDir, "scripts"),
		brandDir: bundledBrandDir
	};
	if (hasMonorepo) return {
		mode: "monorepo",
		pluginRoot,
		repoRoot: parentRepo,
		skillDir: monoSkillDir,
		skillFile: monoSkillFile,
		scriptsDir: join(monoSkillDir, "scripts"),
		brandDir: monoBrandDir
	};
	if (hasBundled) return {
		mode: "bundled",
		pluginRoot,
		repoRoot: null,
		skillDir: bundledSkillDir,
		skillFile: bundledSkillFile,
		scriptsDir: join(bundledSkillDir, "scripts"),
		brandDir: bundledBrandDir
	};
	throw new Error(`dsh-oil-slide assets not found. Checked monorepo (${monoSkillFile}) and bundled (${bundledSkillFile}). Run "pnpm sync:assets" before packaging.`);
}
async function readFileAsDataUrl(absPath) {
	if (!existsSync(absPath)) return "";
	const ext = extname(absPath).toLowerCase();
	return `data:${MIME_BY_EXT$1[ext] ?? "application/octet-stream"};base64,${(await readFile(absPath)).toString("base64")}`;
}
async function loadBrandAssets(brandDir) {
	const cached = brandCache.get(brandDir);
	if (cached !== void 0) return cached;
	const [markDataUrl, emptyDeckCobaltDataUrl] = await Promise.all([readFileAsDataUrl(join(brandDir, "oil-slide-mark-512.png")), readFileAsDataUrl(join(brandDir, "empty-deck-cobalt.webp"))]);
	const result = {
		markDataUrl,
		emptyDeckCobaltDataUrl
	};
	brandCache.set(brandDir, result);
	return result;
}
const run = promisify(execFile);
var CliFailure = class extends Error {
	exitCode;
	receipt;
	stderr;
	constructor(message, exitCode = null, receipt = {}, stderr = "") {
		super(message);
		this.exitCode = exitCode;
		this.receipt = receipt;
		this.stderr = stderr;
	}
};
const object = z.record(z.string(), z.unknown());
function decode(raw) {
	try {
		return object.parse(JSON.parse(raw));
	} catch {
		return;
	}
}
function failure(script, result, code, stderr) {
	const issues = result.audit?.issues;
	const detail = result.error || Array.isArray(issues) && issues.join("\n") || stderr.trim() || "script did not report success";
	return new CliFailure(`${script} (exit ${code}): ${String(detail)}`, code, result, stderr);
}
/** Parse the entire JSON document. Never parse a truncated stdout tail or a prior report file. */
async function runCli(bin, path, args, cwd, options = {}) {
	const script = basename(path);
	const timeout = options.timeout ?? 6e4;
	let stdout;
	let stderr;
	let exitCode = 0;
	options.signal?.throwIfAborted();
	const child = run(bin, [
		path,
		...args,
		"--json"
	], {
		cwd,
		maxBuffer: options.maxBuffer ?? 16777216,
		encoding: "utf8"
	});
	let forced;
	let timedOut = false;
	const stop = () => {
		if (forced) return;
		child.child.kill("SIGTERM");
		forced = setTimeout(() => child.child.kill("SIGKILL"), 1500);
	};
	const deadline = setTimeout(() => {
		timedOut = true;
		stop();
	}, timeout);
	options.signal?.addEventListener("abort", stop, { once: true });
	try {
		({stdout, stderr} = await child);
	} catch (e) {
		options.signal?.throwIfAborted();
		const err = e;
		stderr = err.stderr ?? "";
		stdout = err.stdout ?? "";
		if (timedOut || typeof err.code !== "number" || err.killed) throw new CliFailure(`${script}: ${err.code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER" ? "output exceeds buffer" : timedOut ? `timeout after ${timeout}ms` : err.message}`, null, {}, stderr);
		exitCode = err.code;
	} finally {
		clearTimeout(deadline);
		clearTimeout(forced);
		options.signal?.removeEventListener("abort", stop);
	}
	options.signal?.throwIfAborted();
	if (timedOut) throw new CliFailure(`${script}: timeout after ${timeout}ms`);
	const result = decode(stdout);
	if (!result) {
		if (exitCode !== 0) throw failure(script, decode(stderr) ?? {}, exitCode, stderr);
		throw new CliFailure(`${script}: missing or malformed JSON output`, exitCode, {}, stderr);
	}
	const verification = script === "verify_deck.py" && exitCode === 1 && result.ok === false && result.verification_ok === false && ["pass", "fail"].includes(String(result.verdict));
	const listing = script === "fill_media_slot.py" && args.includes("--list") && result.ok === void 0 && Array.isArray(result.slots);
	if (!verification && (exitCode !== 0 || result.ok !== true && !listing)) throw failure(script, result, exitCode, stderr);
	return {
		result,
		exitCode,
		stderr
	};
}
const IMAGE_TOKEN_REFS = ["OIL_SLIDE_TOKEN", "OIL_TOKEN"];
const OIL_SLIDE_CONFIG_LABEL = "oil-slide/config.json";
function resolveOilSlideConfigPath(options = {}) {
	const env = options.env ?? process.env;
	const platform = options.platform ?? process.platform;
	const home = options.homeDir ?? homedir();
	const p = platform === "win32" ? path.win32 : path.posix;
	const root = platform === "win32" ? env.APPDATA?.trim() || p.join(home, "AppData", "Roaming") : env.XDG_CONFIG_HOME?.trim() || p.join(home, ".config");
	return p.join(root, "oil-slide", "config.json");
}
function getCredentialsService(ctx) {
	const value = ctx?.get?.("credentials");
	if (typeof value !== "object" || value === null) return void 0;
	const candidate = value;
	if (typeof candidate.resolve !== "function" || typeof candidate.describe !== "function") return;
	return candidate;
}
/**
* Inspect whether Oil Slide image credentials are available, in precedence order:
* OIL_SLIDE_TOKEN, OIL_TOKEN (via DSH Credentials or env), then oil-slide/config.json
* (file existence only). Never reads or returns secret plaintext.
*/
async function inspectImageTokenStatus(ctx, options = {}) {
	const env = options.env ?? process.env;
	const credentials = getCredentialsService(ctx);
	const foundKeys = [];
	const sources = /* @__PURE__ */ new Set();
	for (const ref of IMAGE_TOKEN_REFS) {
		let foundInCredentials = false;
		if (credentials !== void 0) try {
			const info = await credentials.describe(ref);
			if (info.configured) {
				foundKeys.push(ref);
				sources.add(info.source ?? "dsh-credentials");
				foundInCredentials = true;
			}
		} catch {}
		if (!foundInCredentials) {
			const envVal = env[ref]?.trim();
			if (envVal !== void 0 && envVal !== "") {
				foundKeys.push(ref);
				sources.add("env");
			}
		}
	}
	const configPath = resolveOilSlideConfigPath(options);
	try {
		if ((await stat(configPath)).isFile()) {
			foundKeys.push(OIL_SLIDE_CONFIG_LABEL);
			sources.add("config-file");
		}
	} catch {}
	return {
		configured: foundKeys.length > 0,
		foundKeys,
		source: sources.size > 0 ? [...sources].join(", ") : "none"
	};
}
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
	"_slide_transaction.py"
];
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
function candidatePythonBins(assets) {
	const list = [];
	const envPy = (process.env.OIL_SLIDE_PYTHON || process.env.OIL_PPT_PYTHON)?.trim();
	if (envPy !== void 0 && envPy !== "") list.push(envPy);
	if (assets.repoRoot !== null) {
		const venvPy = join(assets.repoRoot, ".venv", "bin", "python");
		if (existsSync(venvPy)) list.push(venvPy);
	}
	list.push("python3", "python");
	return [...new Set(list)];
}
async function probePython(bin, signal) {
	try {
		const { stdout } = await execFileAsync(bin, ["-c", PYTHON_PROBE_SCRIPT], {
			timeout: 8e3,
			signal
		});
		const parsed = JSON.parse(stdout.trim());
		if (typeof parsed.version === "string") return parsed;
		return null;
	} catch {
		signal?.throwIfAborted();
		return null;
	}
}
let cachedBestPython = null;
let cachedFastPython = null;
function pythonCacheKey(assets) {
	return `${assets.repoRoot ?? ""}|${process.env.OIL_SLIDE_PYTHON ?? ""}|${process.env.OIL_PPT_PYTHON ?? ""}`;
}
/**
* Lightweight Python 3.10+ lookup for stdlib-only scripts (e.g. deck_shell.py)
* without importing Playwright or launching Chromium drivers.
*/
async function resolvePythonBinFast(assets, signal) {
	signal?.throwIfAborted();
	const key = pythonCacheKey(assets);
	const now = Date.now();
	if (cachedFastPython !== null && cachedFastPython.key === key && cachedFastPython.expiresAt > now) return cachedFastPython.bin;
	if (cachedBestPython !== null && cachedBestPython.key === key && cachedBestPython.expiresAt > now) return cachedBestPython.value?.bin ?? null;
	for (const bin of candidatePythonBins(assets)) try {
		const { stdout } = await execFileAsync(bin, ["-c", "import sys; print(f'{sys.version_info.major}.{sys.version_info.minor}')"], {
			timeout: 3e3,
			signal
		});
		const [maj, min] = stdout.trim().split(".").map((s) => Number.parseInt(s, 10));
		if (Number.isFinite(maj) && Number.isFinite(min) && (maj > 3 || maj === 3 && min >= 10)) {
			cachedFastPython = {
				key,
				bin,
				expiresAt: now + 6e4
			};
			return bin;
		}
	} catch {
		signal?.throwIfAborted();
	}
	cachedFastPython = {
		key,
		bin: null,
		expiresAt: now + 15e3
	};
	return null;
}
async function resolveBestPython(assets, signal, options) {
	signal?.throwIfAborted();
	const key = pythonCacheKey(assets);
	const now = Date.now();
	if (!options?.forceRefresh && cachedBestPython !== null && cachedBestPython.key === key && cachedBestPython.expiresAt > now) return cachedBestPython.value;
	let fallback = null;
	for (const bin of candidatePythonBins(assets)) {
		const probe = await probePython(bin, signal);
		if (probe === null) continue;
		const isPy310 = probe.major > 3 || probe.major === 3 && probe.minor >= 10;
		if (isPy310 && probe.pillow && probe.pptx && probe.playwright) {
			const result = {
				bin,
				probe
			};
			cachedBestPython = {
				key,
				value: result,
				expiresAt: now + 6e4
			};
			return result;
		}
		if (isPy310 && (fallback === null || probe.pillow && !fallback.probe.pillow)) fallback = {
			bin,
			probe
		};
	}
	cachedBestPython = {
		key,
		value: fallback,
		expiresAt: now + 3e4
	};
	return fallback;
}
async function runEnvironmentDoctor(options) {
	const { assets, ctx, signal, env, platform, homeDir } = options;
	const checks = [];
	const missingScripts = REQUIRED_SCRIPTS.filter((name) => !existsSync(join(assets.scriptsDir, name)));
	checks.push(missingScripts.length === 0 ? {
		id: "scripts",
		label: "oil-slide 脚本",
		status: "ok",
		detail: `已就绪（${assets.mode} 模式，${REQUIRED_SCRIPTS.length} 个核心脚本）`
	} : {
		id: "scripts",
		label: "oil-slide 脚本",
		status: "missing",
		detail: `缺少脚本: ${missingScripts.join(", ")}`,
		fixHint: "请检查 oil-slide/scripts/ 或重新执行 pnpm sync:assets"
	});
	const py = await resolveBestPython(assets, signal, { forceRefresh: true });
	if (py === null) {
		checks.push({
			id: "python",
			label: "Python 3.10+",
			status: "missing",
			detail: "未检测到可用 Python 3.10+ 运行时",
			fixHint: "安装 Python 3.10+ 或设置环境变量 OIL_PPT_PYTHON"
		});
		checks.push({
			id: "python-deps",
			label: "Pillow / python-pptx / Playwright",
			status: "missing",
			detail: "因缺少 Python 运行时跳过依赖检查",
			fixHint: "pip install pillow python-pptx playwright && playwright install chromium"
		});
	} else {
		const pyOk = py.probe.major > 3 || py.probe.major === 3 && py.probe.minor >= 10;
		checks.push({
			id: "python",
			label: "Python 3.10+",
			status: pyOk ? "ok" : "warn",
			detail: `Python ${py.probe.version} (${py.bin})`,
			...pyOk ? {} : { fixHint: "建议升级至 Python 3.10+" }
		});
		const missingLibs = [];
		if (!py.probe.pillow) missingLibs.push("Pillow");
		if (!py.probe.pptx) missingLibs.push("python-pptx");
		if (!py.probe.playwright) missingLibs.push("playwright");
		if (missingLibs.length > 0) checks.push({
			id: "python-deps",
			label: "渲染与 PPTX 依赖",
			status: "missing",
			detail: `缺少: ${missingLibs.join(", ")}`,
			fixHint: `${py.bin} -m pip install pillow python-pptx playwright && ${py.bin} -m playwright install chromium`
		});
		else if (py.probe.chromiumPath === null) checks.push({
			id: "python-deps",
			label: "渲染与 PPTX 依赖",
			status: "warn",
			detail: "Pillow / python-pptx / playwright 已安装，但未找到 Chromium 浏览器",
			fixHint: `${py.bin} -m playwright install chromium`
		});
		else checks.push({
			id: "python-deps",
			label: "渲染与 PPTX 依赖",
			status: "ok",
			detail: "Pillow、python-pptx、Playwright & Chromium 均已就绪"
		});
	}
	const token = await inspectImageTokenStatus(ctx, {
		env,
		platform,
		homeDir
	});
	checks.push(token.configured ? {
		id: "token",
		label: "Oil Slide 生图登录",
		status: "ok",
		detail: `已检测到 ${token.foundKeys.join(", ")}（来源：${token.source}；若宿主自带生图工具也可直接使用）`
	} : {
		id: "token",
		label: "Oil Slide 生图登录",
		status: "warn",
		detail: "未检测到 OIL_SLIDE_TOKEN、OIL_TOKEN 或本机 oil-slide/config.json（可选：若宿主自带生图工具则无需登录）",
		fixHint: "运行 node <skill>/scripts/oiloil-image.mjs login（或使用宿主自带的生图工具）"
	});
	return {
		ok: checks.every((c) => c.status !== "missing"),
		pythonBin: py?.bin ?? null,
		skillDir: assets.skillDir,
		checks
	};
}
async function recoverDeckIfNeeded(deck) {
	if (!(await readdir(deck, { withFileTypes: true }).catch((err) => {
		if (err.code === "ENOENT") return [];
		throw err;
	})).some((entry) => entry.isDirectory() && /^\.order-[a-f0-9]{32}$/.test(entry.name))) return;
	const assets = resolvePluginAssets();
	const python = await resolvePythonBinFast(assets);
	if (!python) throw new Error("Python 3.10+ required to recover an interrupted slide edit");
	await runCli(python, join(assets.scriptsDir, "_slide_transaction.py"), [deck], deck);
}
/**
* A preview can rebuild the index while a tool is changing fragments. Serialize
* those operations by resolved deck directory, including the read after assembly.
* Distinct decks never wait for one another. Failed jobs cannot poison the queue.
*/
const pending = /* @__PURE__ */ new Map();
async function withDeckAccess(deck, signal, run) {
	signal?.throwIfAborted();
	const previous = pending.get(deck) ?? Promise.resolve();
	let started = false;
	const job = previous.then(async () => {
		started = true;
		signal?.throwIfAborted();
		await recoverDeckIfNeeded(deck);
		signal?.throwIfAborted();
		try {
			return await run();
		} catch (err) {
			await recoverDeckIfNeeded(deck);
			throw err;
		}
	});
	const release = () => {
		if (pending.get(deck) === tail) pending.delete(deck);
	};
	const tail = job.then(release, release);
	pending.set(deck, tail);
	if (!signal) return job;
	let abort;
	const cancelled = new Promise((_, reject) => {
		abort = () => {
			if (!started) reject(signal.reason);
		};
		signal.addEventListener("abort", abort, { once: true });
	});
	try {
		return await Promise.race([job, cancelled]);
	} finally {
		signal.removeEventListener("abort", abort);
	}
}
/** Both the main frame and lazily reconstructed thumbnail frames are inert. */
const PREVIEW_CSP = "default-src 'none'; script-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'";
const inactive = /* @__PURE__ */ new Set([
	"script",
	"iframe",
	"frame",
	"frameset",
	"object",
	"embed",
	"base",
	"link",
	"noscript",
	"template",
	"portal",
	"animate",
	"animatemotion",
	"animatetransform",
	"set"
]);
const blocked = /* @__PURE__ */ new Set([
	"srcdoc",
	"srcset",
	"imagesrcset",
	"ping",
	"action",
	"formaction",
	"autofocus",
	"contenteditable",
	"target",
	"download",
	"manifest",
	"codebase",
	"background"
]);
const urls = /* @__PURE__ */ new Set([
	"src",
	"href",
	"xlink:href",
	"poster",
	"data",
	"longdesc",
	"usemap",
	"cite"
]);
const cleanCss = (css) => css.replace(/@import\s+[^;]+;?/gi, "").replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (match, _, value) => /^(?:#|data:(?:image|font|application)\/)/i.test(value.trim()) ? match : "none");
/** Only nodes that fetch images and CSS are resources. Source examples, comments,
* arbitrary data attributes and the player's script text must remain literal. */
function parseResources(raw) {
	const doc = parse(raw);
	const images = [], styles = [], links = [];
	const pending = doc.childNodes.filter(defaultTreeAdapter.isElementNode);
	while (pending.length) {
		const node = pending.pop();
		const tag = node.tagName.toLowerCase();
		for (const attr of node.attrs) {
			if (attr.name === "style") styles.push(attr);
			if (attr.name === "src" && (tag === "img" || tag === "input" && node.attrs.some((a) => a.name === "type" && a.value.toLowerCase() === "image")) || tag === "video" && attr.name === "poster" || ["image", "feimage"].includes(tag) && attr.name === "href") images.push(attr);
		}
		if (tag === "link" && node.attrs.some((a) => a.name === "rel" && /(?:^|\s)stylesheet(?:\s|$)/i.test(a.value))) {
			const href = node.attrs.find((a) => a.name === "href")?.value;
			const parent = node.parentNode;
			if (href && parent) links.push({
				href,
				replace(css) {
					const style = defaultTreeAdapter.createElement("style", html.NS.HTML, [{
						name: "data-inlined-href",
						value: href
					}, ...node.attrs.filter((a) => a.name === "media")]);
					defaultTreeAdapter.insertText(style, css.replace(/<\/style/gi, "\\3c /style"));
					defaultTreeAdapter.insertBefore(parent, style, node);
					defaultTreeAdapter.detachNode(node);
				}
			});
		}
		for (const child of node.childNodes) if (defaultTreeAdapter.isElementNode(child)) pending.push(child);
		else if (tag === "style" && defaultTreeAdapter.isTextNode(child)) styles.push(child);
	}
	return {
		doc,
		images,
		styles,
		links
	};
}
function inspectDocument(doc, preview, original) {
	let slideCount = 0;
	const pending = [];
	const root = doc.childNodes.find(defaultTreeAdapter.isElementNode);
	let policy;
	if (root) pending.push([root, false]);
	while (pending.length) {
		const [node, nested] = pending.pop();
		if (node === policy) continue;
		const tag = node.tagName.toLowerCase();
		if (preview) {
			if (inactive.has(tag) || tag === "meta" && node.attrs.some((a) => a.name === "http-equiv")) {
				defaultTreeAdapter.detachNode(node);
				continue;
			}
			node.attrs = node.attrs.filter((attr) => {
				const key = attr.name.toLowerCase();
				if (key.startsWith("on") || blocked.has(key)) return false;
				if (key === "style") attr.value = cleanCss(attr.value);
				if (!urls.has(key)) return true;
				const value = attr.value.replace(/[\u0000-\u0020]/g, "");
				return value.startsWith("#") && tag !== "a" && tag !== "area" || /^data:image\//i.test(value) && [
					"img",
					"image",
					"feimage",
					"video"
				].includes(tag);
			});
			if (tag === "style") {
				for (const child of node.childNodes) if (defaultTreeAdapter.isTextNode(child)) child.value = cleanCss(child.value);
			}
			if (tag === "head" && node.namespaceURI === html.NS.HTML) {
				const meta = defaultTreeAdapter.createElement("meta", html.NS.HTML, [{
					name: "http-equiv",
					value: "Content-Security-Policy"
				}, {
					name: "content",
					value: PREVIEW_CSP
				}]);
				if (node.childNodes[0]) defaultTreeAdapter.insertBefore(node, meta, node.childNodes[0]);
				else defaultTreeAdapter.appendChild(node, meta);
				policy = meta;
			}
		}
		const shared = node.attrs.some((a) => a.name === "data-oil-owned" && a.value === "chrome");
		const slide = node.attrs.some((a) => a.name === "class" && a.value.split(/\s+/).includes("slide"));
		if (slide && !nested && !shared) slideCount++;
		for (const child of node.childNodes) if (defaultTreeAdapter.isElementNode(child)) pending.push([child, nested || shared || slide]);
	}
	return {
		html: preview || original === void 0 ? serialize(doc) : original,
		slideCount
	};
}
const CACHE_DIR = join(tmpdir(), "dsh-oil-slide-img-cache-v1");
const MAX_MEM_ENTRIES = 128;
const MIN_CONVERT_BYTES = 36864;
const CONVERTIBLE_EXTS = /* @__PURE__ */ new Set([
	".png",
	".jpg",
	".jpeg",
	".webp"
]);
const memCache = /* @__PURE__ */ new Map();
const inFlight = /* @__PURE__ */ new Map();
let pillowAvailable = null;
function clampQuality(q) {
	if (q === void 0 || !Number.isFinite(q)) return 85;
	return Math.max(40, Math.min(96, Math.round(q)));
}
function clampMaxWidth(w) {
	if (w === void 0 || !Number.isFinite(w) || w <= 0) return 0;
	return Math.max(64, Math.min(4096, Math.round(w)));
}
function buildOptimizeKey(spec) {
	const maxW = clampMaxWidth(spec.maxWidth);
	const quality = clampQuality(spec.quality);
	return createHash("sha1").update(`${spec.realPath}|${spec.mtimeMs}|${spec.size}|${maxW}|${quality}`).digest("hex");
}
function getMemCache(key) {
	const hit = memCache.get(key);
	if (hit !== void 0) {
		memCache.delete(key);
		memCache.set(key, hit);
	}
	return hit;
}
function setMemCache(key, value) {
	memCache.delete(key);
	memCache.set(key, value);
	while (memCache.size > MAX_MEM_ENTRIES) {
		const oldest = memCache.keys().next().value;
		if (oldest === void 0) break;
		memCache.delete(oldest);
	}
}
function shouldAttemptOptimize(spec) {
	const ext = extname(spec.realPath).toLowerCase();
	if (!CONVERTIBLE_EXTS.has(ext)) return false;
	if (clampMaxWidth(spec.maxWidth) > 0) return true;
	if (ext === ".webp") return false;
	return spec.size >= MIN_CONVERT_BYTES;
}
const PY_BATCH_WEBP_SCRIPT = `
import io, json, os, sys
try:
    from PIL import Image
except Exception:
    print(json.dumps({"pillow": False, "ok": []}))
    sys.exit(0)

payload = json.loads(sys.stdin.read() or "{}")
jobs = payload.get("jobs") or []
ok = []
for job in jobs:
    src = job.get("src")
    dst = job.get("dst")
    max_w = int(job.get("maxWidth") or 0)
    quality = int(job.get("quality") or 85)
    orig_size = int(job.get("origSize") or 0)
    if not src or not dst:
        continue
    try:
        with Image.open(src) as im:
            resized = False
            if max_w > 0 and im.width > max_w:
                new_h = max(1, round(im.height * max_w / im.width))
                im = im.resize((max_w, new_h), Image.Resampling.LANCZOS)
                resized = True
            if im.mode in ("P", "LA"):
                im = im.convert("RGBA")
            elif im.mode not in ("RGB", "RGBA"):
                im = im.convert("RGB")
            buf = io.BytesIO()
            im.save(buf, format="WEBP", quality=quality, method=4)
            data = buf.getvalue()
            if orig_size > 0 and len(data) >= orig_size:
                continue
            tmp = f"{dst}.{os.getpid()}.tmp"
            with open(tmp, "wb") as fh:
                fh.write(data)
            os.replace(tmp, dst)
            ok.append(job.get("key"))
    except Exception:
        continue

print(json.dumps({"pillow": True, "ok": ok}))
`.trim();
async function runPythonBatchWebp(pythonBin, jobs, signal) {
	return new Promise((resolve) => {
		let settled = false;
		const finish = (val) => {
			if (settled) return;
			settled = true;
			resolve(val);
		};
		const child = spawn(pythonBin, ["-c", PY_BATCH_WEBP_SCRIPT], {
			stdio: [
				"pipe",
				"pipe",
				"ignore"
			],
			signal
		});
		const timer = setTimeout(() => {
			child.kill("SIGKILL");
			finish({
				pillow: true,
				okKeys: /* @__PURE__ */ new Set()
			});
		}, 15e3);
		let out = "";
		child.stdout?.setEncoding("utf8");
		child.stdout?.on("data", (chunk) => {
			out += chunk;
		});
		child.on("error", () => {
			clearTimeout(timer);
			finish({
				pillow: true,
				okKeys: /* @__PURE__ */ new Set()
			});
		});
		child.on("close", () => {
			clearTimeout(timer);
			try {
				const parsed = JSON.parse(out.trim());
				finish({
					pillow: parsed.pillow !== false,
					okKeys: new Set(Array.isArray(parsed.ok) ? parsed.ok : [])
				});
			} catch {
				finish({
					pillow: true,
					okKeys: /* @__PURE__ */ new Set()
				});
			}
		});
		child.stdin?.end(JSON.stringify({ jobs }));
	});
}
/**
* Batch-optimize workspace images to WebP (with persistent disk + in-memory LRU cache).
* Returns a Map from `buildOptimizeKey(spec)` to `{ mime: "image/webp", bytes }`.
* Missing keys simply fall back to reading the original file unchanged.
*/
async function optimizeImagesBatch(specs, assets, signal) {
	const results = /* @__PURE__ */ new Map();
	if (specs.length === 0 || pillowAvailable === false) return results;
	const uniqueSpecs = /* @__PURE__ */ new Map();
	for (const spec of specs) {
		if (!shouldAttemptOptimize(spec)) continue;
		const key = buildOptimizeKey(spec);
		if (!uniqueSpecs.has(key)) uniqueSpecs.set(key, spec);
	}
	if (uniqueSpecs.size === 0) return results;
	const missing = [];
	const awaitedPromises = [];
	for (const [key, spec] of uniqueSpecs) {
		const memHit = getMemCache(key);
		if (memHit !== void 0) {
			results.set(key, memHit);
			continue;
		}
		const existingFlight = inFlight.get(key);
		if (existingFlight !== void 0) {
			awaitedPromises.push(existingFlight.then((res) => {
				if (res !== null) results.set(key, res);
			}));
			continue;
		}
		const dst = join(CACHE_DIR, `${key}.webp`);
		const diskStat = await stat(dst).catch(() => null);
		if (diskStat !== null && diskStat.isFile() && diskStat.size > 0) {
			const bytes = await readFile(dst).catch(() => null);
			if (bytes !== null && bytes.length > 0) {
				const entry = {
					mime: "image/webp",
					bytes
				};
				setMemCache(key, entry);
				results.set(key, entry);
				continue;
			}
		}
		missing.push({
			key,
			spec,
			dst
		});
	}
	if (missing.length > 0 && assets !== void 0) {
		const pythonBin = await resolvePythonBinFast(assets, signal);
		if (pythonBin !== null) {
			await mkdir(CACHE_DIR, { recursive: true }).catch(() => {});
			const batchPromise = (async () => {
				const { pillow, okKeys } = await runPythonBatchWebp(pythonBin, missing.map((m) => ({
					key: m.key,
					src: m.spec.realPath,
					dst: m.dst,
					maxWidth: clampMaxWidth(m.spec.maxWidth),
					quality: clampQuality(m.spec.quality),
					origSize: m.spec.size
				})), signal);
				if (!pillow) pillowAvailable = false;
				else pillowAvailable = true;
				const batchOut = /* @__PURE__ */ new Map();
				await Promise.all(missing.map(async (m) => {
					if (!okKeys.has(m.key)) return;
					const bytes = await readFile(m.dst).catch(() => null);
					if (bytes !== null && bytes.length > 0) {
						const entry = {
							mime: "image/webp",
							bytes
						};
						setMemCache(m.key, entry);
						batchOut.set(m.key, entry);
					}
				}));
				return batchOut;
			})();
			for (const m of missing) {
				const itemPromise = batchPromise.then((map) => map.get(m.key) ?? null).catch(() => null).finally(() => {
					inFlight.delete(m.key);
				});
				inFlight.set(m.key, itemPromise);
			}
			const produced = await batchPromise.catch(() => /* @__PURE__ */ new Map());
			for (const [key, val] of produced) results.set(key, val);
		}
	}
	if (awaitedPromises.length > 0) await Promise.all(awaitedPromises);
	return results;
}
async function optimizeSingleImage(spec, assets, signal) {
	const key = buildOptimizeKey(spec);
	return (await optimizeImagesBatch([spec], assets, signal)).get(key) ?? null;
}
const IGNORED_DIRS = /* @__PURE__ */ new Set([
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
	"scripts"
]);
const IMAGE_EXTENSIONS = /* @__PURE__ */ new Set([
	".png",
	".webp",
	".jpg",
	".jpeg",
	".svg",
	".gif"
]);
const MIME_BY_EXT = {
	".png": "image/png",
	".webp": "image/webp",
	".jpg": "image/jpeg",
	".jpeg": "image/jpeg",
	".svg": "image/svg+xml",
	".gif": "image/gif"
};
const MAX_IMAGE_BYTES = 15728640;
const MAX_SCAN_DEPTH = 3;
function toPosix(p) {
	return p.split(sep).join("/");
}
function assertAbsoluteWorkspace(workspaceRoot) {
	const trimmed = workspaceRoot.trim();
	if (trimmed === "" || !isAbsolute(trimmed)) throw new Error(`Invalid workspaceRoot (must be an absolute path): "${workspaceRoot}"`);
	if (trimmed.includes("\0")) throw new Error("Invalid workspaceRoot containing NUL byte");
	return resolve(trimmed);
}
/**
* Resolve a workspace-relative path and guarantee containment inside `workspaceRoot`,
* defending against `..` traversal and symlink escapes.
*/
async function resolveConfinedWorkspacePath(workspaceRoot, relPath) {
	const normalizedRoot = assertAbsoluteWorkspace(workspaceRoot);
	const cleaned = relPath.replace(/\\/g, "/").trim();
	if (cleaned === "" || cleaned.includes("\0") || cleaned.startsWith("/")) throw new Error(`Invalid workspace-relative path: "${relPath}"`);
	const realRoot = await realpath(normalizedRoot);
	const candidate = resolve(realRoot, cleaned);
	if (candidate !== realRoot && !candidate.startsWith(`${realRoot}${sep}`)) throw new Error(`Path escapes workspace: "${relPath}"`);
	const isInside = (target) => target === realRoot || target.startsWith(`${realRoot}${sep}`);
	const assertNearestExistingAncestorInside = async (target) => {
		let cur = dirname(target);
		while (true) {
			if (existsSync(cur)) {
				const realAnc = await realpath(cur);
				if (!isInside(realAnc)) throw new Error(`Symlink escapes workspace: "${relPath}"`);
				return;
			}
			const parent = dirname(cur);
			if (parent === cur) return;
			cur = parent;
		}
	};
	if (existsSync(candidate)) {
		const realTarget = await realpath(candidate);
		if (!isInside(realTarget)) throw new Error(`Symlink escapes workspace: "${relPath}"`);
		return realTarget;
	}
	let current = candidate;
	for (let hop = 0; hop < 16; hop += 1) {
		let lst;
		try {
			lst = await lstat(current);
		} catch (err) {
			if (err?.code === "ENOENT") {
				await assertNearestExistingAncestorInside(current);
				return current;
			}
			throw err;
		}
		if (!lst.isSymbolicLink()) {
			const realTarget = await realpath(current);
			if (!isInside(realTarget)) throw new Error(`Symlink escapes workspace: "${relPath}"`);
			return realTarget;
		}
		const linkTarget = await readlink(current);
		const resolvedLink = resolve(dirname(current), linkTarget);
		if (!isInside(resolvedLink)) throw new Error(`Symlink escapes workspace: "${relPath}"`);
		await assertNearestExistingAncestorInside(resolvedLink);
		current = resolvedLink;
	}
	throw new Error(`Symlink loop or excessive indirection: "${relPath}"`);
}
function parseSlideNumber(filename) {
	const match = filename.match(/(?:^|[_-])(?:s|slide)[_-]?0*(\d+)/i);
	if (match?.[1] !== void 0) {
		const parsed = Number.parseInt(match[1], 10);
		return Number.isFinite(parsed) ? parsed : null;
	}
	const leading = filename.match(/^0*(\d+)[_.-]/);
	if (leading?.[1] !== void 0) {
		const parsed = Number.parseInt(leading[1], 10);
		return Number.isFinite(parsed) ? parsed : null;
	}
	return null;
}
const OVERVIEW_GRID = /(?:^|[._-])(\d+)[x×](\d+)(?=$|[._-])/i;
function isOverviewFilename(filename) {
	const lower = filename.toLowerCase();
	return OVERVIEW_GRID.test(lower) || lower.includes("overview") || lower.includes("contact-sheet") || lower.includes("grid");
}
function isIgnoredAuxImage(filename) {
	const stem = filename.slice(0, -extname(filename).length).toLowerCase();
	return /(?:^|[._-])(?:brand|swatch|compare|preview|full|bg-plate|style-ref)(?=$|[._-])|[._-]ref$/.test(stem);
}
function isIgnoredSlideRelPath(relPath) {
	const normalized = relPath.replace(/\\/g, "/").toLowerCase();
	return /(?:^|\/)assets\/media\/(?:research|derived)(?:\/|$)/.test(normalized);
}
function labelForSlide(filename, slideNumber, kind) {
	if (kind === "overview") {
		const grid = filename.match(OVERVIEW_GRID);
		return grid ? `${grid[1]}×${grid[2]} 总览` : "总览";
	}
	if (kind === "verify" || kind === "explore") return filename.replace(/\.[^.]+$/, "");
	if (slideNumber !== null) return `第 ${slideNumber} 页`;
	return filename.replace(/\.[^.]+$/, "");
}
async function localInfo(base, file) {
	let current = base;
	let info;
	for (const part of relative(base, file).split(sep)) {
		current = join(current, part);
		info = await lstat(current).catch(() => null);
		if (!info || info.isSymbolicLink()) return null;
	}
	return info ?? null;
}
async function listImagesInDir(workspaceRoot, dirPath, forceKind) {
	if (!(await localInfo(workspaceRoot, dirPath))?.isDirectory()) return [];
	const entries = await readdir(dirPath, { withFileTypes: true }).catch(() => []);
	const items = [];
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
		const kind = forceKind === "verify" ? "verify" : forceKind === "explore" ? "explore" : isOverviewFilename(entry.name) ? "overview" : "slide";
		const slideNumber = kind === "slide" ? parseSlideNumber(entry.name) : null;
		items.push({
			name: entry.name,
			relPath,
			label: labelForSlide(entry.name, slideNumber, kind),
			slideNumber,
			kind,
			sizeBytes: info.size,
			mtimeMs: info.mtimeMs
		});
	}
	items.sort((a, b) => {
		if (a.slideNumber !== null && b.slideNumber !== null && a.slideNumber !== b.slideNumber) return a.slideNumber - b.slideNumber;
		if (a.slideNumber !== null && b.slideNumber === null) return -1;
		if (a.slideNumber === null && b.slideNumber !== null) return 1;
		return a.name.localeCompare(b.name, void 0, { numeric: true });
	});
	return items;
}
async function findPptxInDist(workspaceRoot, deckDir) {
	const distDir = join(deckDir, "dist");
	if (!(await localInfo(deckDir, distDir))?.isDirectory()) return null;
	const entries = await readdir(distDir, { withFileTypes: true }).catch(() => []);
	const pptxFiles = [];
	for (const entry of entries) {
		if (!entry.isFile() || extname(entry.name).toLowerCase() !== ".pptx") continue;
		if (entry.name.startsWith("~$") || entry.name.startsWith(".")) continue;
		const abs = join(distDir, entry.name);
		const info = await stat(abs).catch(() => null);
		if (info === null) continue;
		pptxFiles.push({
			relPath: toPosix(relative(workspaceRoot, abs)),
			mtimeMs: info.mtimeMs,
			preferred: entry.name === "deck.pptx"
		});
	}
	if (pptxFiles.length === 0) return null;
	pptxFiles.sort((a, b) => {
		if (a.mtimeMs !== b.mtimeMs) return b.mtimeMs - a.mtimeMs;
		if (a.preferred !== b.preferred) return a.preferred ? -1 : 1;
		return a.relPath.localeCompare(b.relPath);
	});
	const top = pptxFiles[0];
	return top !== void 0 ? {
		relPath: top.relPath,
		mtimeMs: top.mtimeMs
	} : null;
}
async function inspectDeckDir(workspaceRoot, deckDir) {
	await recoverDeckIfNeeded(deckDir);
	const refDirs = [join(deckDir, "assets", "reference"), join(deckDir, "reference")];
	let rawRefImages = [];
	for (const refDir of refDirs) {
		const found = await listImagesInDir(workspaceRoot, refDir);
		if (found.length > 0) {
			rawRefImages = found;
			break;
		}
	}
	const exploreSlides = await listImagesInDir(workspaceRoot, join(deckDir, "assets", "explore"), "explore");
	const htmlAbs = join(deckDir, "web", "index.html");
	const entry = await localInfo(deckDir, htmlAbs);
	const htmlInfo = entry?.isFile() ? entry : null;
	const pptx = await findPptxInDist(workspaceRoot, deckDir);
	if (rawRefImages.length === 0 && exploreSlides.length === 0 && htmlInfo === null && pptx === null) return null;
	const overview = rawRefImages.find((img) => img.kind === "overview") ?? null;
	const slides = rawRefImages.filter((img) => img.kind === "slide");
	const verifyImages = await listImagesInDir(workspaceRoot, join(deckDir, "verify"), "verify");
	const rel = toPosix(relative(workspaceRoot, deckDir));
	const relPath = rel === "" ? "." : rel;
	const name = relPath === "." ? basename(workspaceRoot) : basename(deckDir);
	const mtimes = [];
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
		updatedAt: new Date(latestMs).toISOString()
	};
}
/**
* Scan workspace root and nested folders (up to depth 3) for Oil Slide decks.
*/
async function scanWorkspaceDecks(workspaceRoot) {
	const root = assertAbsoluteWorkspace(workspaceRoot);
	if (!existsSync(root)) return [];
	const found = [];
	const visited = /* @__PURE__ */ new Set();
	async function walk(dir, depth) {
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
			if (entry.name === "assets" || entry.name === "reference" || entry.name === "media" || entry.name === "derived" || entry.name === "web" || entry.name === "dist" || entry.name === "verify" || entry.name === "brand" || entry.name === "plates" || entry.name === "spec") continue;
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
async function readWorkspaceImageDataUrl(workspaceRoot, relPath, options) {
	try {
		const absPath = await resolveConfinedWorkspacePath(workspaceRoot, relPath);
		if (!existsSync(absPath)) return {
			found: false,
			relPath,
			mime: "",
			dataUrl: "",
			error: "File not found"
		};
		const ext = extname(absPath).toLowerCase();
		const mime = MIME_BY_EXT[ext];
		if (mime === void 0) return {
			found: false,
			relPath,
			mime: "",
			dataUrl: "",
			error: "Unsupported image extension"
		};
		const info = await stat(absPath);
		if (!info.isFile() || info.size > MAX_IMAGE_BYTES) return {
			found: false,
			relPath,
			mime: "",
			dataUrl: "",
			error: "File is not a readable image under 15MB"
		};
		if (options?.assets !== void 0) {
			const optimized = await optimizeSingleImage({
				realPath: absPath,
				mtimeMs: info.mtimeMs,
				size: info.size,
				maxWidth: options.maxWidth,
				quality: options.quality ?? 85
			}, options.assets, options.signal);
			if (optimized !== null) return {
				found: true,
				relPath,
				mime: optimized.mime,
				dataUrl: `data:${optimized.mime};base64,${optimized.bytes.toString("base64")}`
			};
		}
		return {
			found: true,
			relPath,
			mime,
			dataUrl: `data:${mime};base64,${(await readFile(absPath)).toString("base64")}`
		};
	} catch (error) {
		return {
			found: false,
			relPath,
			mime: "",
			dataUrl: "",
			error: error instanceof Error ? error.message : String(error)
		};
	}
}
function isExternalOrSpecialUrl(raw) {
	const s = raw.trim();
	return s === "" || s.startsWith("#") || s.startsWith("data:") || s.startsWith("blob:") || s.startsWith("http://") || s.startsWith("https://") || s.startsWith("//");
}
async function resolveConfinedDeckAsset(deckRealRoot, baseDir, rawRef) {
	const cleaned = rawRef.split(/[?#]/)[0]?.trim() ?? "";
	if (cleaned === "" || cleaned.includes("\0") || isExternalOrSpecialUrl(cleaned)) return null;
	const candidate = resolve(baseDir, cleaned);
	if (candidate !== deckRealRoot && !candidate.startsWith(`${deckRealRoot}${sep}`)) return null;
	if (!existsSync(candidate)) return null;
	const realTarget = await realpath(candidate).catch(() => null);
	if (realTarget === null) return null;
	if (realTarget !== deckRealRoot && !realTarget.startsWith(`${deckRealRoot}${sep}`)) return null;
	return realTarget;
}
const MAX_INLINED_HTML_CACHE = 6;
const inlinedHtmlCache = /* @__PURE__ */ new Map();
async function isCacheEntryFresh(entry) {
	for (const dep of entry.deps) {
		const info = await stat(dep.path).catch(() => null);
		if (info === null || !info.isFile() || info.mtimeMs !== dep.mtimeMs || info.size !== dep.size) return false;
	}
	return true;
}
function setInlinedHtmlCache(key, entry) {
	inlinedHtmlCache.delete(key);
	inlinedHtmlCache.set(key, entry);
	while (inlinedHtmlCache.size > MAX_INLINED_HTML_CACHE) {
		const oldest = inlinedHtmlCache.keys().next().value;
		if (oldest === void 0) break;
		inlinedHtmlCache.delete(oldest);
	}
}
const INLINE_WEBP_QUALITY = 86;
async function inlineAssetUrl(deckRealRoot, baseDir, rawRef, cache, depMap, preOptimized) {
	const realTarget = await resolveConfinedDeckAsset(deckRealRoot, baseDir, rawRef);
	if (realTarget === null) return null;
	const cached = cache.get(realTarget);
	if (cached !== void 0) return cached;
	const ext = extname(realTarget).toLowerCase();
	const mime = MIME_BY_EXT[ext];
	if (mime === void 0) return null;
	const info = await stat(realTarget).catch(() => null);
	if (info === null || !info.isFile() || info.size > MAX_IMAGE_BYTES) return null;
	depMap.set(realTarget, {
		mtimeMs: info.mtimeMs,
		size: info.size
	});
	if (preOptimized !== void 0) {
		const optKey = buildOptimizeKey({
			realPath: realTarget,
			mtimeMs: info.mtimeMs,
			size: info.size,
			quality: INLINE_WEBP_QUALITY
		});
		const hit = preOptimized.get(optKey);
		if (hit !== void 0) {
			const dataUrl = `data:${hit.mime};base64,${hit.bytes.toString("base64")}`;
			cache.set(realTarget, dataUrl);
			return dataUrl;
		}
	}
	const dataUrl = `data:${mime};base64,${(await readFile(realTarget)).toString("base64")}`;
	cache.set(realTarget, dataUrl);
	return dataUrl;
}
async function collectCssAssetSpecs(cssText, deckRealRoot, cssDir, specsByPath) {
	const matches = [...cssText.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi)];
	for (const m of matches) await collectImageSpec(m[2] ?? "", deckRealRoot, cssDir, specsByPath);
}
async function collectImageSpec(rawUrl, deckRealRoot, base, specsByPath) {
	const realTarget = await resolveConfinedDeckAsset(deckRealRoot, base, rawUrl);
	if (realTarget === null || specsByPath.has(realTarget)) return;
	const ext = extname(realTarget).toLowerCase();
	if (MIME_BY_EXT[ext] === void 0) return;
	const info = await stat(realTarget).catch(() => null);
	if (info === null || !info.isFile() || info.size > MAX_IMAGE_BYTES) return;
	specsByPath.set(realTarget, {
		realPath: realTarget,
		mtimeMs: info.mtimeMs,
		size: info.size,
		quality: INLINE_WEBP_QUALITY
	});
}
async function rewriteCssAssetUrls(cssText, deckRealRoot, cssDir, cache, depMap, onMissing, preOptimized) {
	const matches = [...cssText.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi)];
	if (matches.length === 0) return cssText;
	let out = "";
	let cursor = 0;
	for (const m of matches) {
		const start = m.index ?? 0;
		const full = m[0];
		const quote = m[1] || "\"";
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
async function buildInlinedDeckHtml(workspaceRoot, deckRelPath, options) {
	const normalizedDeck = deckRelPath.trim() === "" ? "." : deckRelPath.trim();
	const root = assertAbsoluteWorkspace(workspaceRoot);
	const deckAbs = normalizedDeck === "." ? root : await resolveConfinedWorkspacePath(root, normalizedDeck);
	const deckRealRoot = await realpath(deckAbs);
	await recoverDeckIfNeeded(deckRealRoot);
	const htmlAbs = await resolveConfinedWorkspacePath(deckRealRoot, "web/index.html");
	const htmlRelPath = toPosix(relative(root, htmlAbs));
	const htmlStat = await stat(htmlAbs).catch(() => null);
	if (htmlStat === null || !htmlStat.isFile()) return {
		found: false,
		deckRelPath: normalizedDeck,
		htmlRelPath,
		slideCount: 0,
		html: "",
		error: `Missing HTML deck entry: ${htmlRelPath}`
	};
	const optMode = options.assets !== void 0 ? "webp" : "raw";
	const cacheKey = `${htmlAbs}:${options.stripScripts ? "preview" : "standalone"}:${optMode}`;
	const raw = await readFile(htmlAbs, "utf8");
	const htmlDigest = createHash("sha256").update(raw).digest("hex");
	const existing = inlinedHtmlCache.get(cacheKey);
	if (existing?.htmlDigest === htmlDigest && await isCacheEntryFresh(existing)) {
		setInlinedHtmlCache(cacheKey, existing);
		return {
			...existing.result,
			deckRelPath: normalizedDeck,
			htmlRelPath
		};
	}
	const htmlDir = dirname(htmlAbs);
	const assetCache = /* @__PURE__ */ new Map();
	const depMap = /* @__PURE__ */ new Map([[htmlAbs, {
		mtimeMs: htmlStat.mtimeMs,
		size: htmlStat.size
	}]]);
	const { doc, images, styles, links } = parseResources(raw);
	let cacheable = true;
	const onMissing = () => {
		cacheable = false;
	};
	const css = styles.map((ref) => ({
		value: ref.value,
		dir: htmlDir,
		apply: (value) => {
			ref.value = value;
		}
	}));
	for (const link of links) {
		if (isExternalOrSpecialUrl(link.href)) continue;
		const path = await resolveConfinedDeckAsset(deckRealRoot, htmlDir, link.href);
		if (!path || extname(path).toLowerCase() !== ".css") {
			onMissing();
			continue;
		}
		const info = await stat(path).catch(() => null);
		if (!info?.isFile()) {
			onMissing();
			continue;
		}
		const value = await readFile(path, "utf8").catch(() => null);
		if (value === null) {
			onMissing();
			continue;
		}
		depMap.set(path, {
			mtimeMs: info.mtimeMs,
			size: info.size
		});
		css.push({
			value,
			dir: dirname(path),
			apply: link.replace
		});
	}
	let preOptimized;
	const localImages = images.filter((ref) => !isExternalOrSpecialUrl(ref.value));
	if (options.assets !== void 0) {
		const specs = /* @__PURE__ */ new Map();
		for (const style of css) await collectCssAssetSpecs(style.value, deckRealRoot, style.dir, specs);
		for (const ref of localImages) await collectImageSpec(ref.value, deckRealRoot, htmlDir, specs);
		if (specs.size) preOptimized = await optimizeImagesBatch([...specs.values()], options.assets, options.signal);
	}
	for (const style of css) style.apply(await rewriteCssAssetUrls(style.value, deckRealRoot, style.dir, assetCache, depMap, onMissing, preOptimized));
	for (const ref of localImages) {
		const data = await inlineAssetUrl(deckRealRoot, htmlDir, ref.value, assetCache, depMap, preOptimized);
		if (data === null) onMissing();
		else ref.value = data;
	}
	options.signal?.throwIfAborted();
	const result = {
		found: true,
		deckRelPath: normalizedDeck,
		htmlRelPath,
		...inspectDocument(doc, options.stripScripts)
	};
	if (cacheable) setInlinedHtmlCache(cacheKey, {
		htmlDigest,
		deps: [...depMap.entries()].map(([path, meta]) => ({
			path,
			...meta
		})),
		result
	});
	return result;
}
/**
* Read a deck's `web/index.html` and inline all local stylesheets and images
* (confined strictly within the deck directory) into self-contained `data:` URIs
* so live HTML slides render identically in both `dsh web` and `DSH Desktop`.
*/
async function readDeckHtmlPreview(workspaceRoot, deckRelPath, options) {
	return buildInlinedDeckHtml(workspaceRoot, deckRelPath, {
		stripScripts: true,
		assets: options?.assets,
		signal: options?.signal
	});
}
/**
* Build a standalone, offline-ready single-file HTML deck with all local stylesheets
* and images inlined as `data:` URIs while preserving interactive keyboard/navigation scripts.
*/
async function readStandaloneDeckHtml(workspaceRoot, deckRelPath, options) {
	return buildInlinedDeckHtml(workspaceRoot, deckRelPath, {
		stripScripts: false,
		assets: options?.assets,
		signal: options?.signal
	});
}
async function statIfPresent(path) {
	try {
		return await stat(path);
	} catch (err) {
		if (err.code === "ENOENT") return null;
		throw err;
	}
}
const assembly = z.looseObject({
	ok: z.literal(true),
	slide_count: z.int().positive(),
	bytes: z.int().positive(),
	effective_tokens: z.record(z.string(), z.string()),
	canvas: z.object({
		width: z.int().positive(),
		height: z.int().positive(),
		ratio: z.string()
	})
});
const assemblies = /* @__PURE__ */ new Map();
const digest = async (path) => createHash("sha256").update(await readFile(path)).digest("hex");
async function sourceSnapshot(deck) {
	const slides = await resolveConfinedWorkspacePath(deck, "web/slides");
	if (!await statIfPresent(slides)) return null;
	const names = (await readdir(slides)).filter((name) => !name.startsWith(".") && name.toLowerCase() !== "index.html" && /\.(html?|json)$/i.test(name)).sort();
	if (!names.length) throw new Error("web/slides contains no fragments. Refusing to use an old index.");
	const theme = await resolveConfinedWorkspacePath(deck, "web/theme.json");
	const themeHash = await statIfPresent(theme) ? await digest(theme) : null;
	const hash = createHash("sha256").update(JSON.stringify(["theme", themeHash]));
	for (const name of names) {
		const file = await resolveConfinedWorkspacePath(deck, join("web", "slides", name));
		hash.update(JSON.stringify([
			name,
			(await stat(file)).mtimeMs,
			await digest(file)
		]));
	}
	return {
		source: hash.digest("hex"),
		slides,
		theme: themeHash === null ? null : theme
	};
}
async function maybeRebuildIndexFromSlides(options) {
	options.signal?.throwIfAborted();
	const root = await realpath(options.workspaceRoot ?? options.deckAbs);
	const deck = await realpath(options.deckAbs);
	if (deck !== root && !deck.startsWith(`${root}${sep}`)) throw new Error("Deck path escapes workspace");
	const prior = assemblies.get(deck);
	assemblies.delete(deck);
	await recoverDeckIfNeeded(deck);
	const html = await resolveConfinedWorkspacePath(deck, "web/index.html");
	const current = await sourceSnapshot(deck);
	if (!current) {
		if (options.force) throw new Error("Missing web/slides directory");
		return null;
	}
	if (!options.force && prior?.source === current.source && (await statIfPresent(html))?.isFile() && prior.index === await digest(html)) {
		assemblies.set(deck, prior);
		return null;
	}
	const bin = typeof options.pythonBin === "function" ? await options.pythonBin() : options.pythonBin;
	if (!bin) throw new Error("Python 3.10+ required to rebuild web/index.html");
	const candidate = join(dirname(html), `.deck-${randomUUID()}.html`);
	try {
		const args = [
			"--slides-dir",
			current.slides,
			"--out",
			candidate
		];
		if (current.theme) args.push("--theme", current.theme);
		const { result, exitCode } = await runCli(bin, join(options.scriptsDir, "deck_shell.py"), args, deck, { signal: options.signal });
		const data = assembly.parse(result);
		if (data.bytes !== (await stat(candidate)).size) throw new Error("Incomplete HTML candidate");
		const index = await digest(candidate);
		if ((await sourceSnapshot(deck))?.source !== current.source) throw new Error("Slide sources changed during assembly. Retry before consuming the deck.");
		options.signal?.throwIfAborted();
		await rename(candidate, html);
		assemblies.set(deck, {
			source: current.source,
			index
		});
		if (assemblies.size > 128) assemblies.delete(assemblies.keys().next().value);
		return {
			...data,
			exitCode,
			out: html
		};
	} finally {
		await rm(candidate, { force: true });
	}
}
async function compileDeckToPptx(options) {
	const started = Date.now();
	const root = await realpath(assertAbsoluteWorkspace(options.workspaceRoot));
	const deckRelPath = options.deckRelPath.trim() || ".";
	const deckAbs = await resolveConfinedWorkspacePath(root, deckRelPath);
	const htmlPath = await resolveConfinedWorkspacePath(deckAbs, "web/index.html");
	const outPath = await resolveConfinedWorkspacePath(root, options.outRelPath ?? join(deckRelPath, "dist/deck.pptx"));
	if (!/\.pptx$/i.test(outPath)) throw new Error("outRelPath must end in .pptx");
	const common = {
		deckRelPath,
		htmlPath,
		outPath,
		pptxRelPath: relative(root, outPath).split(sep).join("/")
	};
	const candidate = join(dirname(outPath), `.compile-${randomUUID()}.pptx`);
	try {
		const py = await resolveBestPython(options.assets, options.signal);
		if (!py) throw new Error("Python 3.10+ required. Run oil_slide_doctor.");
		await maybeRebuildIndexFromSlides({
			pythonBin: py.bin,
			scriptsDir: options.assets.scriptsDir,
			deckAbs,
			htmlAbs: htmlPath,
			workspaceRoot: root,
			signal: options.signal
		});
		if (!(await statIfPresent(htmlPath))?.isFile()) throw new Error(`Missing HTML deck entry: ${htmlPath}`);
		await resolveConfinedWorkspacePath(deckAbs, "notes/speaker-notes.md");
		await mkdir(dirname(outPath), { recursive: true });
		const { result, stderr, exitCode } = await runCli(py.bin, join(options.assets.scriptsDir, "html_to_pptx.py"), [
			"--html",
			htmlPath,
			"--out",
			candidate,
			"--audit"
		], deckAbs, {
			signal: options.signal,
			timeout: 3e5
		});
		const data = z.looseObject({
			audit: z.looseObject({
				ok: z.literal(true),
				issues: z.array(z.string()).length(0)
			}),
			bytes: z.int().positive(),
			slide_count: z.int().positive()
		}).parse(result);
		if ((await stat(candidate)).size !== data.bytes) throw new Error("Incomplete PPTX candidate");
		options.signal?.throwIfAborted();
		await rename(candidate, outPath);
		return {
			...common,
			ok: true,
			exitCode,
			durationMs: Date.now() - started,
			stdout: JSON.stringify({
				...data,
				out: outPath,
				audit: {
					...data.audit,
					pptx_path: outPath
				}
			}),
			stderr
		};
	} catch (err) {
		options.signal?.throwIfAborted();
		return {
			...common,
			ok: false,
			durationMs: Date.now() - started,
			exitCode: err instanceof CliFailure ? err.exitCode : null,
			stdout: err instanceof CliFailure ? JSON.stringify(err.receipt) : "",
			stderr: err instanceof CliFailure ? err.stderr : "",
			error: err instanceof Error ? err.message : String(err)
		};
	} finally {
		await rm(candidate, { force: true });
	}
}
const emptyRequestSchema = z.strictObject({});
const brandAssetsResultSchema = z.object({
	markDataUrl: z.string(),
	emptyDeckCobaltDataUrl: z.string().default("")
});
const deckSlideInfoSchema = z.object({
	name: z.string(),
	relPath: z.string(),
	label: z.string(),
	slideNumber: z.number().nullable(),
	kind: z.enum([
		"slide",
		"overview",
		"verify",
		"explore"
	]),
	sizeBytes: z.number(),
	mtimeMs: z.number()
});
const deckSummarySchema = z.object({
	id: z.string(),
	name: z.string(),
	relPath: z.string(),
	absPath: z.string(),
	slides: z.array(deckSlideInfoSchema),
	exploreSlides: z.array(deckSlideInfoSchema).default([]),
	overview: deckSlideInfoSchema.nullable(),
	verifyImages: z.array(deckSlideInfoSchema),
	htmlRelPath: z.string().nullable(),
	pptxRelPath: z.string().nullable(),
	htmlUpdatedAt: z.string().nullable(),
	pptxUpdatedAt: z.string().nullable(),
	pptxStale: z.boolean(),
	updatedAt: z.string()
});
const scanDecksRequestSchema = z.strictObject({ workspaceRoot: z.string().optional() });
const scanDecksResultSchema = z.object({
	workspaceRoot: z.string().nullable(),
	decks: z.array(deckSummarySchema)
});
const deckHtmlPreviewRequestSchema = z.strictObject({
	workspaceRoot: z.string().optional(),
	deckRelPath: z.string()
});
const deckHtmlPreviewResultSchema = z.object({
	found: z.boolean(),
	deckRelPath: z.string(),
	htmlRelPath: z.string(),
	slideCount: z.number(),
	html: z.string(),
	error: z.string().optional()
});
const workspaceImageRequestSchema = z.strictObject({
	workspaceRoot: z.string().optional(),
	relPath: z.string().min(1),
	maxWidth: z.number().int().min(64).max(4096).optional(),
	quality: z.number().int().min(40).max(100).optional()
});
const workspaceImageResultSchema = z.object({
	found: z.boolean(),
	relPath: z.string(),
	mime: z.string(),
	dataUrl: z.string(),
	error: z.string().optional()
});
const compileDeckPptxRequestSchema = z.strictObject({
	workspaceRoot: z.string().optional(),
	deckRelPath: z.string(),
	outRelPath: z.string().trim().regex(/\.pptx$/i).optional()
});
const compileDeckPptxResultSchema = z.object({
	ok: z.boolean(),
	deckRelPath: z.string(),
	htmlPath: z.string(),
	outPath: z.string(),
	pptxRelPath: z.string(),
	durationMs: z.number(),
	exitCode: z.int().nullable().optional(),
	stdout: z.string(),
	stderr: z.string(),
	error: z.string().optional()
});
const doctorRequestSchema = z.strictObject({ workspaceRoot: z.string().optional() });
const doctorCheckSchema = z.object({
	id: z.string(),
	label: z.string(),
	status: z.enum([
		"ok",
		"warn",
		"missing"
	]),
	detail: z.string(),
	fixHint: z.string().optional()
});
const previewSignalSchema = z.object({
	seq: z.number(),
	deckRelPath: z.string().nullable(),
	tab: z.enum([
		"auto",
		"canvas",
		"reference"
	]),
	workspaceRoot: z.string().nullable(),
	emittedAt: z.string()
});
const waitPreviewSignalRequestSchema = z.strictObject({
	afterSeq: z.number().int().min(-1),
	timeoutMs: z.number().int().min(100).max(3e4).optional()
});
const waitPreviewSignalResultSchema = z.object({
	changed: z.boolean(),
	seq: z.number(),
	signal: previewSignalSchema.nullable()
});
const doctorReportSchema = z.object({
	ok: z.boolean(),
	pythonBin: z.string().nullable(),
	skillDir: z.string(),
	checks: z.array(doctorCheckSchema)
});
const PACKAGE_NAME = "dsh-oil-slide";
const REMOTE_NAMESPACE = "oilSlide";
function codec(typeSymbol, schema) {
	return {
		mode: "strict",
		typeSymbol,
		create: () => schema
	};
}
function jsonParam(name, typeSymbol, schema) {
	return {
		name,
		wire: name,
		source: "json",
		codec: codec(typeSymbol, schema)
	};
}
function invocation(method, request, result) {
	return {
		id: `${PACKAGE_NAME}#${REMOTE_NAMESPACE}/${method}`,
		service: REMOTE_NAMESPACE,
		namespace: REMOTE_NAMESPACE,
		method,
		invocation: { kind: "direct" },
		parameters: [jsonParam("request", `${PACKAGE_NAME}#${method}Request`, request)],
		cancellation: { parameter: "signal" },
		result: codec(`${PACKAGE_NAME}#${method}Result`, result),
		sourceLocation: {
			file: "src/host/service.ts",
			line: 1,
			column: 1
		}
	};
}
invocation("getBrandAssets", emptyRequestSchema, brandAssetsResultSchema), invocation("scanDecks", scanDecksRequestSchema, scanDecksResultSchema), invocation("getDeckHtmlPreview", deckHtmlPreviewRequestSchema, deckHtmlPreviewResultSchema), invocation("getStandaloneDeckHtml", deckHtmlPreviewRequestSchema, deckHtmlPreviewResultSchema), invocation("getWorkspaceImageDataUrl", workspaceImageRequestSchema, workspaceImageResultSchema), invocation("compileDeckPptx", compileDeckPptxRequestSchema, compileDeckPptxResultSchema), invocation("runDoctor", doctorRequestSchema, doctorReportSchema), invocation("waitForPreviewSignal", waitPreviewSignalRequestSchema, waitPreviewSignalResultSchema);
var OilSlideService = class extends TypertRemoteService {
	hostCtx;
	assets;
	defaultWorkspaceRoot;
	previewSeq = 0;
	latestPreviewSignal = null;
	previewWaiters = /* @__PURE__ */ new Set();
	constructor(ctx, config = {}, assets) {
		super(ctx, REMOTE_NAMESPACE);
		this.hostCtx = ctx;
		this.assets = assets ?? resolvePluginAssets();
		this.defaultWorkspaceRoot = config.defaultWorkspaceRoot;
	}
	notifyPreview(options) {
		this.previewSeq += 1;
		const resolvedWs = options?.workspaceRoot !== void 0 && options.workspaceRoot !== null ? this.resolveWorkspaceRoot(options.workspaceRoot) : this.resolveWorkspaceRoot();
		const signal = {
			seq: this.previewSeq,
			deckRelPath: typeof options?.deckRelPath === "string" && options.deckRelPath.trim() !== "" ? options.deckRelPath.trim() : null,
			tab: options?.tab ?? "auto",
			workspaceRoot: resolvedWs,
			emittedAt: (/* @__PURE__ */ new Date()).toISOString()
		};
		this.latestPreviewSignal = signal;
		for (const wake of Array.from(this.previewWaiters)) wake();
		return signal;
	}
	async waitForPreviewSignal(request, abortSignal) {
		const afterSeq = Number.isFinite(request.afterSeq) ? request.afterSeq : 0;
		if (afterSeq < 0) return {
			changed: false,
			seq: this.previewSeq,
			signal: null
		};
		if (this.previewSeq > afterSeq && this.latestPreviewSignal !== null) return {
			changed: true,
			seq: this.previewSeq,
			signal: this.latestPreviewSignal
		};
		const timeoutMs = Math.min(Math.max(request.timeoutMs ?? 2e4, 100), 25e3);
		return new Promise((resolve) => {
			let settled = false;
			const finish = () => {
				if (settled) return;
				settled = true;
				clearTimeout(timer);
				this.previewWaiters.delete(finish);
				abortSignal?.removeEventListener("abort", finish);
				const changed = this.previewSeq > afterSeq && this.latestPreviewSignal !== null;
				resolve({
					changed,
					seq: this.previewSeq,
					signal: changed ? this.latestPreviewSignal : null
				});
			};
			const timer = setTimeout(finish, timeoutMs);
			this.previewWaiters.add(finish);
			if (abortSignal?.aborted) finish();
			else abortSignal?.addEventListener("abort", finish, { once: true });
		});
	}
	resolveWorkspaceRoot(requested) {
		const candidate = requested?.trim();
		if (candidate !== void 0 && candidate !== "") return assertAbsoluteWorkspace(candidate);
		const configured = this.defaultWorkspaceRoot?.trim();
		if (configured !== void 0 && configured !== "") return assertAbsoluteWorkspace(configured);
		const wd = this.hostCtx.get("workingDirectory");
		if (typeof wd?.defaultDirectory === "string" && wd.defaultDirectory.trim() !== "") return assertAbsoluteWorkspace(wd.defaultDirectory);
		const cwd = process.cwd();
		return existsSync(cwd) ? assertAbsoluteWorkspace(cwd) : null;
	}
	async getBrandAssets(_request = {}, _signal) {
		return loadBrandAssets(this.assets.brandDir);
	}
	async scanDecks(request = {}, _signal) {
		const workspaceRoot = this.resolveWorkspaceRoot(request.workspaceRoot);
		if (workspaceRoot === null) return {
			workspaceRoot: null,
			decks: []
		};
		return {
			workspaceRoot,
			decks: await scanWorkspaceDecks(workspaceRoot)
		};
	}
	async ensureFreshDeckIndex(workspaceRoot, deckRelPath, signal) {
		const root = await realpath(assertAbsoluteWorkspace(workspaceRoot));
		const deckAbs = await resolveConfinedWorkspacePath(root, deckRelPath.trim() || ".");
		const htmlAbs = await resolveConfinedWorkspacePath(deckAbs, "web/index.html");
		await maybeRebuildIndexFromSlides({
			pythonBin: () => resolvePythonBinFast(this.assets, signal),
			scriptsDir: this.assets.scriptsDir,
			deckAbs,
			htmlAbs,
			workspaceRoot: root,
			signal
		});
	}
	async readCurrentHtml(request, reader, signal) {
		const workspaceRoot = this.resolveWorkspaceRoot(request.workspaceRoot);
		try {
			if (workspaceRoot === null) throw new Error("No workspaceRoot available");
			return await withDeckAccess(await resolveConfinedWorkspacePath(workspaceRoot, request.deckRelPath.trim() || "."), signal, async () => {
				await this.ensureFreshDeckIndex(workspaceRoot, request.deckRelPath, signal);
				return reader(workspaceRoot, request.deckRelPath, {
					assets: this.assets,
					signal
				});
			});
		} catch (error) {
			signal?.throwIfAborted();
			return {
				found: false,
				deckRelPath: request.deckRelPath,
				htmlRelPath: "",
				slideCount: 0,
				html: "",
				error: error instanceof Error ? error.message : String(error)
			};
		}
	}
	getDeckHtmlPreview(request, signal) {
		return this.readCurrentHtml(request, readDeckHtmlPreview, signal);
	}
	getStandaloneDeckHtml(request, signal) {
		return this.readCurrentHtml(request, readStandaloneDeckHtml, signal);
	}
	async getWorkspaceImageDataUrl(request, signal) {
		const workspaceRoot = this.resolveWorkspaceRoot(request.workspaceRoot);
		if (workspaceRoot === null) return {
			found: false,
			relPath: request.relPath,
			mime: "",
			dataUrl: "",
			error: "No workspaceRoot available"
		};
		return readWorkspaceImageDataUrl(workspaceRoot, request.relPath, {
			maxWidth: request.maxWidth,
			quality: request.quality,
			assets: this.assets,
			signal
		});
	}
	async compileDeckPptx(request, signal) {
		const workspaceRoot = this.resolveWorkspaceRoot(request.workspaceRoot);
		if (workspaceRoot === null) throw new Error("No workspaceRoot available for compiling PPTX.");
		return withDeckAccess(await resolveConfinedWorkspacePath(workspaceRoot, request.deckRelPath.trim() || "."), signal, () => compileDeckToPptx({
			assets: this.assets,
			workspaceRoot,
			deckRelPath: request.deckRelPath,
			outRelPath: request.outRelPath,
			signal
		}));
	}
	async runDoctor(_request = {}, signal) {
		return runEnvironmentDoctor({
			assets: this.assets,
			ctx: this.hostCtx,
			signal
		});
	}
};
const OIL_SLIDE_PROVIDER_NAME = "oil-slide";
const DEFAULT_DESCRIPTION = "创建有设计感的演示文稿与图文卡片（16:9/3:4/9:16/1:1），覆盖品牌调研、视觉生图、可编辑 HTML 核验、旧 PPT 翻新与按需原生 PPTX 交付。";
function parseSkillMarkdown(raw) {
	const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
	if (match === null) return {
		name: "oil-slide",
		description: DEFAULT_DESCRIPTION,
		body: raw.trim(),
		metadata: {}
	};
	const header = match[1] ?? "";
	const body = (match[2] ?? "").trim();
	const metadata = {};
	let name = "oil-slide";
	let description = DEFAULT_DESCRIPTION;
	for (const line of header.split(/\r?\n/)) {
		const kv = line.match(/^([a-zA-Z0-9_-]+):\s*(.*)$/);
		if (kv === null) continue;
		const key = kv[1]?.trim() ?? "";
		let value = (kv[2] ?? "").trim();
		if (value.startsWith("\"") && value.endsWith("\"") || value.startsWith("'") && value.endsWith("'")) value = value.slice(1, -1);
		if (key === "name" && value !== "") name = value;
		else if (key === "description" && value !== "") description = value;
		else if (key !== "" && value !== "") metadata[key] = value;
	}
	return {
		name,
		description,
		body,
		metadata
	};
}
const DSH_PLUGIN_APPENDIX = `

## DeepSeek Harness 工具

- 用 oil_slide_doctor 检查本机依赖。生图优先用宿主已有工具，随附 CLI 的登录状态仅作提示。
- 新稿用 Contract 2。用 oil_slide_assemble 装配并查看 effective_tokens。组装失败即停，不消费旧索引。
- oil_slide_verify 核验 HTML。分别看 verdict、delivery_ok、html.chrome_issues 和未执行项。需要原生文件时调用 oil_slide_compile_pptx，后台任务须等完成。
- 调整页序用 oil_slide_manage_slides 并核对未绑定页码。填图先用 oil_slide_media_slot 的 list 获取槽位。单页编辑和动效保留 data-oil-owned="chrome"，共享项统一在主题中调整。
- 插件写入成功后自动刷新。通过其他方式更新文件时用 oil_slide_open_preview 请求刷新，设计稿选 reference，画布选 canvas。
`;
function createOilSlideSkillProvider(assets) {
	const resourceBase = {
		kind: "directory",
		path: assets.skillDir
	};
	return {
		name: OIL_SLIDE_PROVIDER_NAME,
		async list() {
			const parsed = parseSkillMarkdown(await readFile(assets.skillFile, "utf8"));
			return [{
				name: parsed.name,
				description: parsed.description,
				path: assets.skillFile,
				invocation: {
					modelInvocable: true,
					userInvocable: true
				},
				provider: OIL_SLIDE_PROVIDER_NAME,
				source: "bundled",
				resourceBase,
				rank: BUNDLED_SKILL_RANK,
				locator: pathToFileURL(assets.skillFile),
				metadata: parsed.metadata
			}];
		},
		async get(candidate) {
			const parsed = parseSkillMarkdown(await readFile(assets.skillFile, "utf8"));
			return {
				name: candidate.name,
				description: candidate.description,
				path: assets.skillFile,
				invocation: candidate.invocation,
				provider: candidate.provider,
				source: candidate.source,
				resourceBase,
				content: `${parsed.body}${DSH_PLUGIN_APPENDIX}`,
				metadata: parsed.metadata
			};
		}
	};
}
function registerOilSlideSkill(ctx, assets) {
	const provider = createOilSlideSkillProvider(assets);
	return ctx.skills.registerProvider(() => provider);
}
const verifySchema = z.object({
	ok: z.boolean(),
	verification_ok: z.boolean(),
	structural_ok: z.boolean(),
	delivery_ok: z.boolean(),
	verdict: z.enum(["pass", "fail"]),
	slide_count: z.int().positive(),
	canvas: z.object({
		width: z.int().positive(),
		height: z.int().positive()
	}),
	html: z.object({
		issues: z.array(z.string()),
		chrome_issues: z.array(z.unknown())
	}),
	skipped_checks: z.array(z.unknown()),
	degraded_checks: z.array(z.unknown()),
	soft_issues: z.array(z.unknown())
});
const manageSchema = z.looseObject({
	ok: z.literal(true),
	order: z.array(z.int().positive()).nonempty(),
	remaining_count: z.int().positive(),
	deleted: z.array(z.int().positive()),
	layer: z.enum(["slides", "draft"]),
	action: z.enum(["delete", "reorder"])
});
async function mediaArgs(root, deck, input) {
	if (input.action === "list") {
		if (Object.keys(input).some((key) => !["kind", "action"].includes(key))) throw new Error("list takes no slot options");
		return [deck, "--list"];
	}
	if (!input.slide || !input.slot || input.slide < 1 || input.slot < 1) throw new Error("Expected positive slide and slot");
	const args = [
		deck,
		"--slide",
		String(input.slide),
		"--slot",
		String(input.slot)
	];
	if (input.action === "clear") {
		if (input.imageRelPath !== void 0 || input.fit !== void 0 || input.position !== void 0) throw new Error("clear accepts only slide and slot");
		return [...args, "--clear"];
	}
	if (!input.imageRelPath?.trim()) throw new Error("fill requires imageRelPath");
	const image = await resolveConfinedWorkspacePath(root, input.imageRelPath);
	if (input.fit) args.push("--fit", input.fit);
	if (input.position !== void 0) args.push("--position", input.position);
	return [
		...args,
		"--image",
		image
	];
}
async function runDeckAction(assets, root, rel, action, signal) {
	try {
		signal?.throwIfAborted();
		const deck = await resolveConfinedWorkspacePath(root, rel);
		return await withDeckAccess(deck, signal, () => execute(assets, root, deck, action, signal));
	} catch (err) {
		signal?.throwIfAborted();
		return {
			...err instanceof CliFailure ? err.receipt : {},
			ok: false,
			exitCode: err instanceof CliFailure ? err.exitCode : null,
			...action.kind === "verify" ? {
				verdict: "not_run",
				structural_ok: false,
				verification_ok: false,
				delivery_ok: false
			} : {},
			error: err instanceof Error ? err.message : String(err)
		};
	}
}
async function execute(assets, root, deck, action, signal) {
	const confined = (path) => resolveConfinedWorkspacePath(deck, path);
	const bin = action.kind === "verify" ? (await resolveBestPython(assets, signal))?.bin : await resolvePythonBinFast(assets, signal);
	if (!bin) throw new Error("Python 3.10+ required. Run oil_slide_doctor.");
	const run = (script, args) => runCli(bin, join(assets.scriptsDir, script), args, deck, {
		signal,
		timeout: 3e5,
		maxBuffer: 64 * 1024 ** 2
	});
	if (action.kind === "manage") {
		signal?.throwIfAborted();
		const args = [
			"--deck",
			deck,
			"--layer",
			action.layer,
			"--action",
			action.action
		];
		if (action.slides !== void 0) args.push("--slides", ...action.slides.map(String));
		if (action.order !== void 0) args.push("--order", ...action.order.map(String));
		const { result, exitCode } = await run("manage_slides.py", args);
		const data = manageSchema.parse(result);
		if (data.layer !== action.layer || data.action !== action.action || data.order.length !== data.remaining_count) throw new Error("Inconsistent page order receipt");
		if (action.layer === "slides") z.object({
			page_numbers: z.object({
				projected: z.int().nonnegative(),
				unbound: z.array(z.unknown())
			}),
			orphaned_rules: z.int().nonnegative()
		}).parse(result);
		else z.object({
			archived: z.array(z.string()),
			overview_refreshed: z.literal(true)
		}).parse(result);
		return {
			...data,
			exitCode
		};
	}
	const htmlAbs = await confined("web/index.html");
	const media = action.kind === "media" ? await mediaArgs(root, deck, action) : null;
	const built = await maybeRebuildIndexFromSlides({
		deckAbs: deck,
		htmlAbs,
		pythonBin: bin,
		scriptsDir: assets.scriptsDir,
		workspaceRoot: root,
		signal,
		force: action.kind === "assemble"
	});
	if (action.kind === "assemble") {
		if (!built) throw new Error("No fragments assembled");
		return built;
	}
	if (action.kind === "media" && media) {
		await confined("assets/media");
		const { result, exitCode } = await run("fill_media_slot.py", media);
		if (action.action === "list") z.object({
			slots: z.array(z.unknown()),
			canvas_width: z.int().positive(),
			canvas_height: z.int().positive()
		}).parse(result);
		else z.object({
			action: z.literal(action.action),
			slot: z.object({
				slide: z.literal(action.slide),
				slot: z.literal(action.slot),
				status: z.literal(action.action === "fill" ? "filled" : "empty")
			})
		}).parse(result);
		return {
			...result,
			ok: true,
			exitCode
		};
	}
	const output = await confined("verify");
	await Promise.all([
		"verify/shots",
		"verify/audit-report.json",
		"assets/reference"
	].map(confined));
	const { result, exitCode } = await run("verify_deck.py", [
		"--html",
		htmlAbs,
		"--skip-pptx",
		"--out-dir",
		output
	]);
	const data = verifySchema.parse(result);
	if (data.ok !== data.verification_ok || data.structural_ok !== (data.verdict === "pass") || data.ok !== (exitCode === 0) || data.ok && !data.structural_ok) throw new Error("Inconsistent verification report");
	return {
		...data,
		exitCode,
		report: "verify/audit-report.json"
	};
}
const JSON_VALUE = { type: "json" };
function asJson(value) {
	return JSON.parse(JSON.stringify(value));
}
function resolveSessionWorkspace(ctx, exec, explicit) {
	if (typeof explicit === "string" && explicit.trim() !== "") return explicit.trim();
	const session = exec.agent?.session;
	const wd = ctx.get?.("workingDirectory");
	if (session !== void 0 && typeof wd?.get === "function") try {
		const cwd = wd.get(session);
		if (typeof cwd === "string" && cwd.trim() !== "") return cwd;
	} catch {}
	if (typeof wd?.defaultDirectory === "string" && wd.defaultDirectory.trim() !== "") return wd.defaultDirectory;
}
function presentCall(title, kind, rawInput) {
	return {
		card: "generic",
		title,
		kind,
		rawInput
	};
}
function registerOilSlideTools(ctx, service) {
	const disposers = [];
	const register = (tool) => {
		Object.assign(tool.parameters, { additionalProperties: false });
		return ctx.tools.register(tool);
	};
	const target = {
		deckRelPath: {
			type: "string",
			description: "Workspace-relative deck folder. Defaults to '.'."
		},
		workspaceRoot: {
			type: "string",
			description: "Absolute workspace override. Defaults to the session directory."
		}
	};
	const output = {
		schema: JSON_VALUE,
		render: (_args, value) => [{
			type: "text",
			text: JSON.stringify(value)
		}]
	};
	async function invoke(args, exec, action) {
		const workspaceRoot = service.resolveWorkspaceRoot(resolveSessionWorkspace(ctx, exec, args.workspaceRoot));
		if (!workspaceRoot) throw new Error("No workspace available");
		const deckRelPath = args.deckRelPath?.trim() || ".";
		const result = await runDeckAction(service.assets, workspaceRoot, deckRelPath, action, exec.signal);
		if (result.ok && action.kind !== "verify" && !(action.kind === "media" && action.action === "list")) {
			const tab = action.kind === "manage" && action.layer === "draft" ? "reference" : "canvas";
			service.notifyPreview({
				workspaceRoot,
				deckRelPath,
				tab
			});
		}
		return asJson(result);
	}
	disposers.push(register(defineTool({
		name: "oil_slide_assemble",
		description: "Rebuild web/index.html from web/slides and optional web/theme.json. Contract 2 rejects unknown keys. Returns canvas and effective_tokens.",
		parameters: target,
		output,
		timeoutMs: 9e4,
		presentCall: (args) => presentCall("组装幻灯片", "execute", args),
		execute: (args, exec) => invoke(args, exec, { kind: "assemble" })
	})), register(defineTool({
		name: "oil_slide_verify",
		description: "Verify all HTML slides in Chromium. Read verdict, delivery_ok, html.chrome_issues and soft_issues separately. No PPTX check.",
		parameters: target,
		output,
		timeoutMs: 42e4,
		presentCall: (args) => presentCall("核验 HTML 幻灯片", "execute", args),
		execute: (args, exec) => invoke(args, exec, { kind: "verify" })
	})), register(defineTool({
		name: "oil_slide_manage_slides",
		description: "Delete or reorder one layer by 1-based page number. For slides inspect page_numbers.unbound and orphaned_rules. Draft deletions are archived.",
		parameters: {
			...target,
			layer: {
				type: "string",
				enum: ["draft", "slides"],
				required: true
			},
			action: {
				type: "string",
				enum: ["delete", "reorder"],
				required: true
			},
			slides: {
				type: "array",
				items: { type: "integer" },
				description: "Delete only. Distinct pages to remove. Keep at least one."
			},
			order: {
				type: "array",
				items: { type: "integer" },
				description: "Reorder only. Complete permutation of current pages."
			}
		},
		output,
		timeoutMs: 36e4,
		presentCall: (args) => presentCall("调整页序", "execute", args),
		execute: ({ workspaceRoot, deckRelPath, ...args }, exec) => invoke({
			workspaceRoot,
			deckRelPath
		}, exec, {
			kind: "manage",
			...args
		})
	})), register(defineTool({
		name: "oil_slide_media_slot",
		description: "List editable media slots or fill/clear one. Use slide and slot from list. Shared chrome is protected.",
		parameters: {
			...target,
			action: {
				type: "string",
				enum: [
					"list",
					"fill",
					"clear"
				],
				required: true
			},
			slide: {
				type: "integer",
				description: "Required for fill/clear."
			},
			slot: {
				type: "integer",
				description: "Required for fill/clear."
			},
			imageRelPath: {
				type: "string",
				description: "Required for fill. Workspace-relative raster file."
			},
			fit: {
				type: "string",
				enum: ["contain", "cover"],
				description: "Fill only."
			},
			position: {
				type: "string",
				description: "Fill only. CSS object-position, e.g. 50% 50%."
			}
		},
		output,
		timeoutMs: 42e4,
		presentCall: (args) => presentCall("管理图片槽位", "execute", args),
		execute: ({ workspaceRoot, deckRelPath, ...args }, exec) => invoke({
			workspaceRoot,
			deckRelPath
		}, exec, {
			kind: "media",
			...args
		})
	})));
	disposers.push(register(defineTool({
		name: "oil_slide_doctor",
		description: "Check local Oil Slide (oil-slide) environment readiness: Python 3.10+, Pillow, python-pptx, Playwright/Chromium, oil-slide scripts, and Oil Slide image login availability (optional when host provides an image tool).",
		parameters: {},
		isConcurrencySafe: () => true,
		output: {
			schema: JSON_VALUE,
			render: (_args, value) => {
				const report = value;
				const lines = (report.checks ?? []).map((c) => {
					const tag = c.status === "ok" ? "[OK]" : c.status === "warn" ? "[WARN]" : "[MISSING]";
					const fix = c.fixHint ? ` -> ${c.fixHint}` : "";
					return `${tag} ${c.label}: ${c.detail}${fix}`;
				});
				return [{
					type: "text",
					text: `Oil Slide Doctor (${report.ok ? "ready" : "missing dependencies"}):\n${lines.join("\n")}`
				}];
			}
		},
		presentCall: (args) => presentCall("Oil Slide 环境体检", "other", args),
		execute: (_args, exec) => service.runDoctor({}, exec.signal).then(asJson)
	})));
	disposers.push(register(defineTool({
		name: "oil_slide_compile_pptx",
		timeoutMs: 42e4,
		description: "Compile a deck's web/index.html into an editable native PowerPoint (.pptx) using oil-slide/scripts/html_to_pptx.py --audit. Supports optional background execution via DSH jobs.",
		parameters: {
			...target,
			outRelPath: {
				type: "string",
				description: "Optional output .pptx path relative to the workspace root. Defaults to '<deckRelPath>/dist/deck.pptx'."
			},
			background: {
				type: "boolean",
				description: "When true and DSH jobs service is available, run compilation as a background job and return a jobId."
			}
		},
		output: {
			schema: JSON_VALUE,
			render: (_args, value) => {
				const res = value;
				if (res.kind === "background" && typeof res.jobId === "string") return [{
					type: "text",
					text: `Started background PPTX compile job ${res.jobId}. Use job_output(wait=true) to await completion.`
				}];
				if (res.ok) return [{
					type: "text",
					text: `Compiled PPTX successfully: ${res.pptxRelPath ?? "dist/deck.pptx"} (${res.durationMs ?? 0}ms). Native audit passed. Visual parity is separate.`
				}];
				return [{
					type: "text",
					text: `PPTX compile failed: ${res.error ?? "unknown error"}`
				}];
			}
		},
		presentCall: (args) => presentCall("编译原生 PPTX", "execute", args),
		async execute(args, exec) {
			const workspaceRoot = resolveSessionWorkspace(ctx, exec, typeof args.workspaceRoot === "string" ? args.workspaceRoot : void 0);
			const deckRelPath = typeof args.deckRelPath === "string" && args.deckRelPath.trim() !== "" ? args.deckRelPath.trim() : ".";
			const outRelPath = typeof args.outRelPath === "string" && args.outRelPath.trim() !== "" ? args.outRelPath.trim() : void 0;
			if (args.background === true) {
				const jobs = ctx.get?.("jobs");
				if (jobs !== void 0 && typeof jobs.start === "function") return asJson({
					kind: "background",
					jobId: jobs.start({
						kind: "oil-slide",
						label: `Compile PPTX (${deckRelPath})`,
						run: () => {
							const controller = new AbortController();
							return {
								done: (async () => {
									try {
										const compiled = await service.compileDeckPptx({
											...workspaceRoot !== void 0 ? { workspaceRoot } : {},
											deckRelPath,
											...outRelPath !== void 0 ? { outRelPath } : {}
										}, controller.signal);
										if (compiled.ok) {
											service.notifyPreview({
												deckRelPath,
												tab: "canvas",
												workspaceRoot
											});
											return {
												status: "completed",
												detail: compiled.pptxRelPath,
												result: `Compiled ${compiled.pptxRelPath} in ${compiled.durationMs}ms`
											};
										}
										return {
											status: "failed",
											detail: deckRelPath,
											result: compiled.error ?? compiled.stderr ?? "PPTX compile failed"
										};
									} catch (cause) {
										if (controller.signal.aborted) return {
											status: "killed",
											detail: deckRelPath,
											result: "Cancelled"
										};
										return {
											status: "failed",
											detail: deckRelPath,
											result: cause instanceof Error ? cause.message : String(cause)
										};
									}
								})(),
								cancel: (reason) => {
									if (!controller.signal.aborted) controller.abort(new Error(reason ?? "cancelled"));
								}
							};
						}
					}),
					deckRelPath
				});
			}
			const compiled = await service.compileDeckPptx({
				...workspaceRoot !== void 0 ? { workspaceRoot } : {},
				deckRelPath,
				...outRelPath !== void 0 ? { outRelPath } : {}
			}, exec.signal);
			if (compiled.ok) service.notifyPreview({
				deckRelPath,
				tab: "canvas",
				workspaceRoot
			});
			return asJson(compiled);
		}
	})));
	disposers.push(register(defineTool({
		name: "oil_slide_open_preview",
		description: "Expand the right-sidebar Oil Slide preview panel in DeepSeek Harness and refresh the deck view (switching to 'reference' for Stage-1 design drafts or 'canvas' for the live HTML deck). Call this immediately after generating or updating reference images, HTML slides, or PPTX.",
		parameters: {
			...target,
			tab: {
				type: "string",
				enum: [
					"auto",
					"reference",
					"canvas"
				],
				description: "Preferred view tab: 'reference' for design draft images, 'canvas' for live HTML slides, or 'auto'. Defaults to 'auto'."
			}
		},
		isConcurrencySafe: () => true,
		output: {
			schema: JSON_VALUE,
			render: (_args, value) => {
				const sig = value;
				return [{
					type: "text",
					text: `Requested Oil Slide right-sidebar preview${sig.deckRelPath ? ` (${sig.deckRelPath})` : ""} on tab=${sig.tab ?? "auto"}.`
				}];
			}
		},
		presentCall: (args) => presentCall("展开 Oil Slide 预览栏", "other", args),
		async execute(args, exec) {
			const workspaceRoot = resolveSessionWorkspace(ctx, exec, typeof args.workspaceRoot === "string" ? args.workspaceRoot : void 0);
			const deckRelPath = typeof args.deckRelPath === "string" && args.deckRelPath.trim() !== "" ? args.deckRelPath.trim() : null;
			const tab = args.tab ?? "auto";
			return asJson({
				ok: true,
				...service.notifyPreview({
					deckRelPath,
					tab,
					workspaceRoot
				})
			});
		}
	})));
	return disposers;
}
const name = PACKAGE_NAME;
const Config = Schema.object({ defaultWorkspaceRoot: Schema.string().description("Optional fallback workspace directory when no session cwd is provided.") });
function apply(ctx, config = {}) {
	const assets = resolvePluginAssets();
	const service = new OilSlideService(ctx, z.strictObject({ defaultWorkspaceRoot: z.string().trim().min(1).optional() }).parse(config), assets);
	ctx.inject(["skills"], (skillsCtx) => {
		registerOilSlideSkill(skillsCtx, assets);
	});
	ctx.inject(["tools"], (toolsCtx) => {
		registerOilSlideTools(toolsCtx, service);
	});
}
export { Config, apply, name };
