import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { Context } from "@deepseek-ai/cordis";
import { SkillRegistry } from "@deepseek-ai/dsh-skill";
import type { ToolDefinition, ToolRunContext } from "@deepseek-ai/dsh-tools";
import { afterEach, describe, expect, it } from "vitest";

import * as hostPlugin from "../src/host/index.ts";
import type { OilSlideService } from "../src/host/service.ts";
import { REMOTE_NAMESPACE } from "../src/shared/remote-contract.ts";

const tempDirs: string[] = [];

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir !== undefined) {
      await rm(dir, { recursive: true, force: true });
    }
  }
});

describe("Cordis Host plugin registration & runtime wiring", () => {
  it("registers oil-slide SkillProvider, Host tools, and TypertRemoteService on a real Cordis Context", async () => {
    const ws = await mkdtemp(join(tmpdir(), "dsh-oil-cordis-ws-"));
    tempDirs.push(ws);

    const ctx = new Context();
    const skillRegistry = new SkillRegistry(ctx);
    const registeredTools = new Map<string, ToolDefinition>();

    ctx.provide("tools");
    ctx.set("tools", {
      register: (tool: ToolDefinition) => {
        registeredTools.set(tool.name, tool);
        return () => {
          registeredTools.delete(tool.name);
        };
      },
    } as never);

    ctx.provide("credentials");
    ctx.set("credentials", {
      describe: async (ref: string) => ({
        configured: ref === "OIL_TOKEN",
        writable: true,
        source: "mock-credentials",
      }),
      resolve: async (ref: string) =>
        ref === "OIL_TOKEN" ? { value: "mock-secret-token" } : undefined,
    } as never);

    const fiber = ctx.plugin(hostPlugin, { defaultWorkspaceRoot: ws });
    await Promise.resolve();

    // 1. Real SkillRegistry check
    const listedSkills = await skillRegistry.list();
    const oilSkillSummary = listedSkills.find((s) => s.name === "oil-slide");
    expect(oilSkillSummary).toBeDefined();
    expect(oilSkillSummary!.resourceBase?.kind).toBe("directory");

    const loadedSkill = await skillRegistry.get("oil-slide");
    expect(loadedSkill).toBeDefined();
    expect(loadedSkill!.content).toContain("oil_slide_doctor");
    expect(loadedSkill!.content).toContain("oil_slide_compile_pptx");
    expect(loadedSkill!.content).toContain("oil_slide_open_preview");

    // 2. Host tools registered (no style picker tool)
    expect([...registeredTools.keys()].sort()).toEqual([
      "oil_slide_assemble",
      "oil_slide_compile_pptx",
      "oil_slide_doctor",
      "oil_slide_manage_slides",
      "oil_slide_media_slot",
      "oil_slide_open_preview",
      "oil_slide_verify",
    ]);

    // 3. TypertRemoteService exposed on Cordis context
    const service = ctx.get(REMOTE_NAMESPACE as never) as OilSlideService | undefined;
    expect(service).toBeDefined();

    const brand = await service!.getBrandAssets({});
    expect(brand.markDataUrl.startsWith("data:image/png;base64,")).toBe(true);
    expect(brand.emptyDeckCobaltDataUrl.startsWith("data:image/webp;base64,")).toBe(true);

    // 3b. oil_slide_open_preview wakes a waiting preview signal subscriber immediately
    const waitPromise = service!.waitForPreviewSignal({ afterSeq: 0, timeoutMs: 2000 });
    const openTool = registeredTools.get("oil_slide_open_preview")!;
    const fakeExec = {
      signal: new AbortController().signal,
    } as unknown as ToolRunContext;
    await openTool.execute({ deckRelPath: "decks/demo", tab: "reference" }, fakeExec);
    const sigRes = await waitPromise;
    expect(sigRes.changed).toBe(true);
    expect(sigRes.signal?.deckRelPath).toBe("decks/demo");
    expect(sigRes.signal?.tab).toBe("reference");

    // 3c. Initial sync (afterSeq: -1) returns current head without replaying stale signals
    const initSync = await service!.waitForPreviewSignal({ afterSeq: -1, timeoutMs: 2000 });
    expect(initSync.changed).toBe(false);
    expect(initSync.seq).toBe(sigRes.seq);
    expect(initSync.signal).toBeNull();

    // 4. oil_slide_doctor sees mocked DSH Credentials without leaking token value
    const doctorTool = registeredTools.get("oil_slide_doctor")!;
    const doctorOut = (await doctorTool.execute({}, fakeExec)) as {
      checks: Array<{ id: string; label: string; status: string; detail: string }>;
    };
    const tokenCheck = doctorOut.checks.find((c) => c.id === "token");
    expect(tokenCheck?.label).toBe("Oil Slide 生图登录");
    expect(tokenCheck?.status).toBe("ok");
    expect(tokenCheck?.detail).toContain("OIL_TOKEN");
    expect(tokenCheck?.detail).not.toContain("mock-secret-token");

    await fiber.dispose();
  });
});
