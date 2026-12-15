import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

import {
  BUNDLED_SKILL_RANK,
  type SkillCandidate,
  type SkillDefinition,
  type SkillProvider,
} from "@deepseek-ai/dsh-skill";

import type { ResolvedPluginAssets } from "./assets.ts";

export const OIL_SLIDE_PROVIDER_NAME = "oil-slide";

interface ParsedFrontmatter {
  name: string;
  description: string;
  body: string;
  metadata: Record<string, unknown>;
}

const DEFAULT_DESCRIPTION =
  "创建有设计感的演示文稿与图文卡片（16:9/3:4/9:16/1:1），覆盖品牌调研、视觉生图、可编辑 HTML 核验、旧 PPT 翻新与按需原生 PPTX 交付。";

export function parseSkillMarkdown(raw: string): ParsedFrontmatter {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (match === null) {
    return {
      name: "oil-slide",
      description: DEFAULT_DESCRIPTION,
      body: raw.trim(),
      metadata: {},
    };
  }

  const header = match[1] ?? "";
  const body = (match[2] ?? "").trim();
  const metadata: Record<string, unknown> = {};
  let name = "oil-slide";
  let description = DEFAULT_DESCRIPTION;

  for (const line of header.split(/\r?\n/)) {
    const kv = line.match(/^([a-zA-Z0-9_-]+):\s*(.*)$/);
    if (kv === null) continue;
    const key = kv[1]?.trim() ?? "";
    let value = (kv[2] ?? "").trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key === "name" && value !== "") name = value;
    else if (key === "description" && value !== "") description = value;
    else if (key !== "" && value !== "") metadata[key] = value;
  }

  return { name, description, body, metadata };
}

const DSH_PLUGIN_APPENDIX = `

## DeepSeek Harness 工具

- 用 oil_slide_doctor 检查本机依赖。生图优先用宿主已有工具，随附 CLI 的登录状态仅作提示。
- 新稿用 Contract 2。用 oil_slide_assemble 装配并查看 effective_tokens。组装失败即停，不消费旧索引。
- oil_slide_verify 核验 HTML。分别看 verdict、delivery_ok、html.chrome_issues 和未执行项。需要原生文件时调用 oil_slide_compile_pptx，后台任务须等完成。
- 调整页序用 oil_slide_manage_slides 并核对未绑定页码。填图先用 oil_slide_media_slot 的 list 获取槽位。单页编辑和动效保留 data-oil-owned="chrome"，共享项统一在主题中调整。
- 插件写入成功后自动刷新。通过其他方式更新文件时用 oil_slide_open_preview 请求刷新，设计稿选 reference，画布选 canvas。
`;

export function createOilSlideSkillProvider(assets: ResolvedPluginAssets): SkillProvider {
  const resourceBase = {
    kind: "directory" as const,
    path: assets.skillDir,
  };

  return {
    name: OIL_SLIDE_PROVIDER_NAME,
    async list(): Promise<readonly SkillCandidate[]> {
      const raw = await readFile(assets.skillFile, "utf8");
      const parsed = parseSkillMarkdown(raw);
      const candidate: SkillCandidate = {
        name: parsed.name,
        description: parsed.description,
        path: assets.skillFile,
        invocation: {
          modelInvocable: true,
          userInvocable: true,
        },
        provider: OIL_SLIDE_PROVIDER_NAME,
        source: "bundled",
        resourceBase,
        rank: BUNDLED_SKILL_RANK,
        locator: pathToFileURL(assets.skillFile),
        metadata: parsed.metadata,
      };
      return [candidate];
    },
    async get(candidate: SkillCandidate): Promise<SkillDefinition> {
      const raw = await readFile(assets.skillFile, "utf8");
      const parsed = parseSkillMarkdown(raw);
      return {
        name: candidate.name,
        description: candidate.description,
        path: assets.skillFile,
        invocation: candidate.invocation,
        provider: candidate.provider,
        source: candidate.source,
        resourceBase,
        content: `${parsed.body}${DSH_PLUGIN_APPENDIX}`,
        metadata: parsed.metadata,
      };
    },
  };
}

export interface SkillsRegistryContext {
  skills: {
    registerProvider: (factory: () => SkillProvider) => () => void;
  };
}

export function registerOilSlideSkill(
  ctx: SkillsRegistryContext,
  assets: ResolvedPluginAssets,
): () => void {
  const provider = createOilSlideSkillProvider(assets);
  return ctx.skills.registerProvider(() => provider);
}
