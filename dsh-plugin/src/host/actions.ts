import { join } from "node:path";
import { z } from "zod";
import type { ResolvedPluginAssets } from "./assets.ts";
import { CliFailure, runCli, type CliReceipt } from "./cli.ts";
import { maybeRebuildIndexFromSlides } from "./compiler.ts";
import { withDeckAccess } from "./deckAccess.ts";
import { resolveConfinedWorkspacePath } from "./decks.ts";
import { resolveBestPython, resolvePythonBinFast } from "./doctor.ts";

export type DeckAction =
  | { kind: "assemble" | "verify" }
  | { kind: "manage"; layer: "draft" | "slides"; action: "delete" | "reorder"; slides?: number[]; order?: number[] }
  | { kind: "media"; action: "list" | "fill" | "clear"; slide?: number; slot?: number;
      imageRelPath?: string; fit?: "contain" | "cover"; position?: string };

const verifySchema = z.object({
  ok: z.boolean(), verification_ok: z.boolean(), structural_ok: z.boolean(), delivery_ok: z.boolean(),
  verdict: z.enum(["pass", "fail"]), slide_count: z.int().positive(), canvas: z.object({
    width: z.int().positive(), height: z.int().positive(),
  }),
  html: z.object({ issues: z.array(z.string()), chrome_issues: z.array(z.unknown()) }),
  skipped_checks: z.array(z.unknown()), degraded_checks: z.array(z.unknown()), soft_issues: z.array(z.unknown()),
});

const manageSchema = z.looseObject({
  ok: z.literal(true), order: z.array(z.int().positive()).nonempty(), remaining_count: z.int().positive(),
  deleted: z.array(z.int().positive()), layer: z.enum(["slides", "draft"]), action: z.enum(["delete", "reorder"]),
});

async function mediaArgs(root: string, deck: string, input: Extract<DeckAction, { kind: "media" }>) {
  if (input.action === "list") {
    if (Object.keys(input).some(key => !["kind", "action"].includes(key))) throw new Error("list takes no slot options");
    return [deck, "--list"];
  }
  if (!input.slide || !input.slot || input.slide < 1 || input.slot < 1) throw new Error("Expected positive slide and slot");
  const args = [deck, "--slide", String(input.slide), "--slot", String(input.slot)];
  if (input.action === "clear") {
    if (input.imageRelPath !== undefined || input.fit !== undefined || input.position !== undefined)
      throw new Error("clear accepts only slide and slot");
    return [...args, "--clear"];
  }
  if (!input.imageRelPath?.trim()) throw new Error("fill requires imageRelPath");
  const image = await resolveConfinedWorkspacePath(root, input.imageRelPath);
  if (input.fit) args.push("--fit", input.fit);
  if (input.position !== undefined) args.push("--position", input.position);
  return [...args, "--image", image];
}

export async function runDeckAction(
  assets: ResolvedPluginAssets, root: string, rel: string, action: DeckAction, signal?: AbortSignal,
): Promise<CliReceipt> {
  try {
    signal?.throwIfAborted();
    const deck = await resolveConfinedWorkspacePath(root, rel);
    return await withDeckAccess(deck, signal, () => execute(assets, root, deck, action, signal));
  } catch (err) {
    signal?.throwIfAborted();
    return {
      ...(err instanceof CliFailure ? err.receipt : {}),
      ok: false, exitCode: err instanceof CliFailure ? err.exitCode : null,
      ...(action.kind === "verify" ? {
        verdict: "not_run", structural_ok: false, verification_ok: false, delivery_ok: false,
      } : {}),
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

async function execute(
  assets: ResolvedPluginAssets, root: string, deck: string, action: DeckAction, signal?: AbortSignal,
): Promise<CliReceipt> {
  const confined = (path: string) => resolveConfinedWorkspacePath(deck, path);
  const bin = action.kind === "verify" ? (await resolveBestPython(assets, signal))?.bin :
    await resolvePythonBinFast(assets, signal);
  if (!bin) throw new Error("Python 3.10+ required. Run oil_slide_doctor.");
  const run = (script: string, args: string[]) =>
    runCli(bin, join(assets.scriptsDir, script), args, deck, { signal, timeout: 300_000, maxBuffer: 64 * 1024 ** 2 });

  if (action.kind === "manage") {
    // Never assemble before scope validation. The deck queue recovers any
    // interrupted edit first, and retains ownership until the process exits.
    signal?.throwIfAborted();
    const args = ["--deck", deck, "--layer", action.layer, "--action", action.action];
    if (action.slides !== undefined) args.push("--slides", ...action.slides.map(String));
    if (action.order !== undefined) args.push("--order", ...action.order.map(String));
    const { result, exitCode } = await run("manage_slides.py", args);
    const data = manageSchema.parse(result);
    if (data.layer !== action.layer || data.action !== action.action || data.order.length !== data.remaining_count)
      throw new Error("Inconsistent page order receipt");
    if (action.layer === "slides") {
      z.object({ page_numbers: z.object({ projected: z.int().nonnegative(), unbound: z.array(z.unknown()) }),
        orphaned_rules: z.int().nonnegative() }).parse(result);
    } else {
      z.object({ archived: z.array(z.string()), overview_refreshed: z.literal(true) }).parse(result);
    }
    return { ...data, exitCode };
  }

  const htmlAbs = await confined("web/index.html");
  const media = action.kind === "media" ? await mediaArgs(root, deck, action) : null;
  const built = await maybeRebuildIndexFromSlides({
    deckAbs: deck, htmlAbs, pythonBin: bin, scriptsDir: assets.scriptsDir, workspaceRoot: root,
    signal, force: action.kind === "assemble",
  });
  if (action.kind === "assemble") {
    if (!built) throw new Error("No fragments assembled");
    return built;
  }
  if (action.kind === "media" && media) {
    await confined("assets/media");
    const { result, exitCode } = await run("fill_media_slot.py", media);
    if (action.action === "list") {
      z.object({ slots: z.array(z.unknown()), canvas_width: z.int().positive(), canvas_height: z.int().positive() }).parse(result);
    } else {
      z.object({ action: z.literal(action.action), slot: z.object({ slide: z.literal(action.slide),
        slot: z.literal(action.slot), status: z.literal(action.action === "fill" ? "filled" : "empty") }) }).parse(result);
    }
    return { ...result, ok: true, exitCode };
  }
  const output = await confined("verify");
  await Promise.all(["verify/shots", "verify/audit-report.json", "assets/reference"].map(confined));
  const { result, exitCode } = await run("verify_deck.py", ["--html", htmlAbs, "--skip-pptx", "--out-dir", output]);
  const data = verifySchema.parse(result);
  if (data.ok !== data.verification_ok || data.structural_ok !== (data.verdict === "pass") ||
      data.ok !== (exitCode === 0) || (data.ok && !data.structural_ok)) throw new Error("Inconsistent verification report");
  return { ...data, exitCode, report: "verify/audit-report.json" };
}
