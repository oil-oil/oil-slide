import type { JobHooks, JobOutcome, JobRegistry } from "@deepseek-ai/dsh-jobs";
import { defineTool, type ToolDefinition, type ToolRunContext } from "@deepseek-ai/dsh-tools";

import { runDeckAction, type DeckAction } from "./actions.ts";
import type { OilSlideService } from "./service.ts";

declare module "@deepseek-ai/dsh-jobs" {
  interface JobKindMap {
    "oil-slide": "oil-slide";
  }
}

interface ToolsHostContext {
  tools: { register: (tool: ToolDefinition) => () => void };
  get?: (name: string) => unknown;
}

const JSON_VALUE = { type: "json" } as const;

function asJson(value: unknown) {
  return JSON.parse(JSON.stringify(value)) as never;
}

function resolveSessionWorkspace(
  ctx: ToolsHostContext,
  exec: ToolRunContext,
  explicit?: string,
): string | undefined {
  if (typeof explicit === "string" && explicit.trim() !== "") {
    return explicit.trim();
  }
  const session = (exec.agent as { session?: unknown } | undefined)?.session;
  const wd = ctx.get?.("workingDirectory") as
    | { get?: (s: unknown) => string; defaultDirectory?: string }
    | undefined;
  if (session !== undefined && typeof wd?.get === "function") {
    try {
      const cwd = wd.get(session);
      if (typeof cwd === "string" && cwd.trim() !== "") return cwd;
    } catch {
      // Fall through to service default resolution.
    }
  }
  if (typeof wd?.defaultDirectory === "string" && wd.defaultDirectory.trim() !== "") {
    return wd.defaultDirectory;
  }
  return undefined;
}

function presentCall(title: string, kind: "other" | "execute", rawInput: unknown) {
  return { card: "generic" as const, title, kind, rawInput };
}

export function registerOilSlideTools(
  ctx: ToolsHostContext,
  service: OilSlideService,
): Array<() => void> {
  const disposers: Array<() => void> = [];

  // DSH's implicit parameter root is open by default. Close the same schema
  // used by the model, the registry and defineTool's runtime validator.
  const register = (tool: ToolDefinition) => {
    Object.assign(tool.parameters, { additionalProperties: false });
    return ctx.tools.register(tool);
  };
  const target = {
    deckRelPath: { type: "string", description: "Workspace-relative deck folder. Defaults to '.'." },
    workspaceRoot: { type: "string", description: "Absolute workspace override. Defaults to the session directory." },
  } as const;
  const output = {
    schema: JSON_VALUE,
    render: (_args: unknown, value: unknown) => [{ type: "text" as const, text: JSON.stringify(value) }],
  };
  async function invoke(
    args: { workspaceRoot?: string; deckRelPath?: string }, exec: ToolRunContext, action: DeckAction,
  ) {
    const workspaceRoot = service.resolveWorkspaceRoot(resolveSessionWorkspace(ctx, exec, args.workspaceRoot));
    if (!workspaceRoot) throw new Error("No workspace available");
    const deckRelPath = args.deckRelPath?.trim() || ".";
    const result = await runDeckAction(service.assets, workspaceRoot, deckRelPath, action, exec.signal);
    if (result.ok && action.kind !== "verify" && !(action.kind === "media" && action.action === "list")) {
      const tab = action.kind === "manage" && action.layer === "draft" ? "reference" : "canvas";
      service.notifyPreview({ workspaceRoot, deckRelPath, tab });
    }
    return asJson(result);
  }
  disposers.push(
    register(defineTool({
      name: "oil_slide_assemble",
      description: "Rebuild web/index.html from web/slides and optional web/theme.json. Contract 2 rejects unknown keys. Returns canvas and effective_tokens.",
      parameters: target, output, timeoutMs: 90_000,
      presentCall: args => presentCall("组装幻灯片", "execute", args),
      execute: (args, exec) => invoke(args, exec, { kind: "assemble" }),
    })),
    register(defineTool({
      name: "oil_slide_verify",
      description: "Verify all HTML slides in Chromium. Read verdict, delivery_ok, html.chrome_issues and soft_issues separately. No PPTX check.",
      parameters: target, output, timeoutMs: 420_000,
      presentCall: args => presentCall("核验 HTML 幻灯片", "execute", args),
      execute: (args, exec) => invoke(args, exec, { kind: "verify" }),
    })),
    register(defineTool({
      name: "oil_slide_manage_slides",
      description: "Delete or reorder one layer by 1-based page number. For slides inspect page_numbers.unbound and orphaned_rules. Draft deletions are archived.",
      parameters: {
        ...target,
        layer: { type: "string", enum: ["draft", "slides"], required: true },
        action: { type: "string", enum: ["delete", "reorder"], required: true },
        slides: { type: "array", items: { type: "integer" }, description: "Delete only. Distinct pages to remove. Keep at least one." },
        order: { type: "array", items: { type: "integer" }, description: "Reorder only. Complete permutation of current pages." },
      },
      output, timeoutMs: 360_000,
      presentCall: args => presentCall("调整页序", "execute", args),
      execute: ({ workspaceRoot, deckRelPath, ...args }, exec) =>
        invoke({ workspaceRoot, deckRelPath }, exec, { kind: "manage", ...args }),
    })),
    register(defineTool({
      name: "oil_slide_media_slot",
      description: "List editable media slots or fill/clear one. Use slide and slot from list. Shared chrome is protected.",
      parameters: {
        ...target,
        action: { type: "string", enum: ["list", "fill", "clear"], required: true },
        slide: { type: "integer", description: "Required for fill/clear." },
        slot: { type: "integer", description: "Required for fill/clear." },
        imageRelPath: { type: "string", description: "Required for fill. Workspace-relative raster file." },
        fit: { type: "string", enum: ["contain", "cover"], description: "Fill only." },
        position: { type: "string", description: "Fill only. CSS object-position, e.g. 50% 50%." },
      },
      output, timeoutMs: 420_000,
      presentCall: args => presentCall("管理图片槽位", "execute", args),
      execute: ({ workspaceRoot, deckRelPath, ...args }, exec) =>
        invoke({ workspaceRoot, deckRelPath }, exec, { kind: "media", ...args }),
    })),
  );

  // 1. oil_slide_doctor
  disposers.push(
    register(
      defineTool({
        name: "oil_slide_doctor",
        description:
          "Check local Oil Slide (oil-slide) environment readiness: Python 3.10+, Pillow, python-pptx, Playwright/Chromium, oil-slide scripts, and Oil Slide image login availability (optional when host provides an image tool).",
        parameters: {},
        isConcurrencySafe: () => true,
        output: {
          schema: JSON_VALUE,
          render: (_args, value) => {
            const report = value as {
              ok?: boolean;
              checks?: Array<{ label: string; status: string; detail: string; fixHint?: string }>;
            };
            const lines = (report.checks ?? []).map((c) => {
              const tag = c.status === "ok" ? "[OK]" : c.status === "warn" ? "[WARN]" : "[MISSING]";
              const fix = c.fixHint ? ` -> ${c.fixHint}` : "";
              return `${tag} ${c.label}: ${c.detail}${fix}`;
            });
            return [
              {
                type: "text",
                text: `Oil Slide Doctor (${report.ok ? "ready" : "missing dependencies"}):\n${lines.join("\n")}`,
              },
            ];
          },
        },
        presentCall: (args) => presentCall("Oil Slide 环境体检", "other", args),
        execute: (_args, exec) => service.runDoctor({}, exec.signal).then(asJson),
      }),
    ),
  );

  // 2. oil_slide_compile_pptx
  disposers.push(
    register(
      defineTool({
        name: "oil_slide_compile_pptx",
        timeoutMs: 420_000,
        description:
          "Compile a deck's web/index.html into an editable native PowerPoint (.pptx) using oil-slide/scripts/html_to_pptx.py --audit. Supports optional background execution via DSH jobs.",
        parameters: {
          ...target,
          outRelPath: {
            type: "string",
            description:
              "Optional output .pptx path relative to the workspace root. Defaults to '<deckRelPath>/dist/deck.pptx'.",
          },
          background: {
            type: "boolean",
            description:
              "When true and DSH jobs service is available, run compilation as a background job and return a jobId.",
          },
        },
        output: {
          schema: JSON_VALUE,
          render: (_args, value) => {
            const res = value as {
              kind?: string;
              jobId?: string;
              ok?: boolean;
              pptxRelPath?: string;
              durationMs?: number;
              error?: string;
            };
            if (res.kind === "background" && typeof res.jobId === "string") {
              return [
                {
                  type: "text",
                  text: `Started background PPTX compile job ${res.jobId}. Use job_output(wait=true) to await completion.`,
                },
              ];
            }
            if (res.ok) {
              return [
                {
                  type: "text",
                  text: `Compiled PPTX successfully: ${res.pptxRelPath ?? "dist/deck.pptx"} (${res.durationMs ?? 0}ms). Native audit passed. Visual parity is separate.`,
                },
              ];
            }
            return [
              {
                type: "text",
                text: `PPTX compile failed: ${res.error ?? "unknown error"}`,
              },
            ];
          },
        },
        presentCall: (args) => presentCall("编译原生 PPTX", "execute", args),
        async execute(args, exec) {
          const workspaceRoot = resolveSessionWorkspace(
            ctx,
            exec,
            typeof args.workspaceRoot === "string" ? args.workspaceRoot : undefined,
          );
          const deckRelPath =
            typeof args.deckRelPath === "string" && args.deckRelPath.trim() !== ""
              ? args.deckRelPath.trim()
              : ".";
          const outRelPath =
            typeof args.outRelPath === "string" && args.outRelPath.trim() !== ""
              ? args.outRelPath.trim()
              : undefined;

          if (args.background === true) {
            const jobs = ctx.get?.("jobs") as JobRegistry | undefined;
            if (jobs !== undefined && typeof jobs.start === "function") {
              const jobId = jobs.start({
                kind: "oil-slide",
                label: `Compile PPTX (${deckRelPath})`,
                run: (): JobHooks => {
                  const controller = new AbortController();
                  const done = (async (): Promise<JobOutcome> => {
                    try {
                      const compiled = await service.compileDeckPptx(
                        {
                          ...(workspaceRoot !== undefined ? { workspaceRoot } : {}),
                          deckRelPath,
                          ...(outRelPath !== undefined ? { outRelPath } : {}),
                        },
                        controller.signal,
                      );
                      if (compiled.ok) {
                        service.notifyPreview({ deckRelPath, tab: "canvas", workspaceRoot });
                        return {
                          status: "completed",
                          detail: compiled.pptxRelPath,
                          result: `Compiled ${compiled.pptxRelPath} in ${compiled.durationMs}ms`,
                        };
                      }
                      return {
                        status: "failed",
                        detail: deckRelPath,
                        result: compiled.error ?? compiled.stderr ?? "PPTX compile failed",
                      };
                    } catch (cause) {
                      if (controller.signal.aborted) {
                        return { status: "killed", detail: deckRelPath, result: "Cancelled" };
                      }
                      return {
                        status: "failed",
                        detail: deckRelPath,
                        result: cause instanceof Error ? cause.message : String(cause),
                      };
                    }
                  })();
                  return {
                    done,
                    cancel: (reason) => {
                      if (!controller.signal.aborted) {
                        controller.abort(new Error(reason ?? "cancelled"));
                      }
                    },
                  };
                },
              });
              return asJson({ kind: "background", jobId, deckRelPath });
            }
          }

          const compiled = await service.compileDeckPptx(
            {
              ...(workspaceRoot !== undefined ? { workspaceRoot } : {}),
              deckRelPath,
              ...(outRelPath !== undefined ? { outRelPath } : {}),
            },
            exec.signal,
          );
          if (compiled.ok) {
            service.notifyPreview({ deckRelPath, tab: "canvas", workspaceRoot });
          }
          return asJson(compiled);
        },
      }),
    ),
  );

  // 3. oil_slide_open_preview
  disposers.push(
    register(
      defineTool({
        name: "oil_slide_open_preview",
        description:
          "Expand the right-sidebar Oil Slide preview panel in DeepSeek Harness and refresh the deck view (switching to 'reference' for Stage-1 design drafts or 'canvas' for the live HTML deck). Call this immediately after generating or updating reference images, HTML slides, or PPTX.",
        parameters: {
          ...target,
          tab: {
            type: "string",
            enum: ["auto", "reference", "canvas"],
            description:
              "Preferred view tab: 'reference' for design draft images, 'canvas' for live HTML slides, or 'auto'. Defaults to 'auto'.",
          },
        },
        isConcurrencySafe: () => true,
        output: {
          schema: JSON_VALUE,
          render: (_args, value) => {
            const sig = value as { deckRelPath?: string | null; tab?: string };
            const target = sig.deckRelPath ? ` (${sig.deckRelPath})` : "";
            return [
              {
                type: "text",
                text: `Requested Oil Slide right-sidebar preview${target} on tab=${sig.tab ?? "auto"}.`,
              },
            ];
          },
        },
        presentCall: (args) => presentCall("展开 Oil Slide 预览栏", "other", args),
        async execute(args, exec) {
          const workspaceRoot = resolveSessionWorkspace(
            ctx,
            exec,
            typeof args.workspaceRoot === "string" ? args.workspaceRoot : undefined,
          );
          const deckRelPath =
            typeof args.deckRelPath === "string" && args.deckRelPath.trim() !== ""
              ? args.deckRelPath.trim()
              : null;
          const tab = args.tab ?? "auto";
          const signal = service.notifyPreview({ deckRelPath, tab, workspaceRoot });
          return asJson({ ok: true, ...signal });
        },
      }),
    ),
  );

  return disposers;
}
