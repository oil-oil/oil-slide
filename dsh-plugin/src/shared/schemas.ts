import { z } from "zod";

export const emptyRequestSchema = z.strictObject({});

export const brandAssetsResultSchema = z.object({
  markDataUrl: z.string(),
  emptyDeckCobaltDataUrl: z.string().default(""),
});

export const deckSlideInfoSchema = z.object({
  name: z.string(),
  relPath: z.string(),
  label: z.string(),
  slideNumber: z.number().nullable(),
  kind: z.enum(["slide", "overview", "verify", "explore"]),
  sizeBytes: z.number(),
  mtimeMs: z.number(),
});

export const deckSummarySchema = z.object({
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
  updatedAt: z.string(),
});

export const scanDecksRequestSchema = z.strictObject({
  workspaceRoot: z.string().optional(),
});

export const scanDecksResultSchema = z.object({
  workspaceRoot: z.string().nullable(),
  decks: z.array(deckSummarySchema),
});

export const deckHtmlPreviewRequestSchema = z.strictObject({
  workspaceRoot: z.string().optional(),
  deckRelPath: z.string(),
});

export const deckHtmlPreviewResultSchema = z.object({
  found: z.boolean(),
  deckRelPath: z.string(),
  htmlRelPath: z.string(),
  slideCount: z.number(),
  html: z.string(),
  error: z.string().optional(),
});

export const workspaceImageRequestSchema = z.strictObject({
  workspaceRoot: z.string().optional(),
  relPath: z.string().min(1),
  maxWidth: z.number().int().min(64).max(4096).optional(),
  quality: z.number().int().min(40).max(100).optional(),
});

export const workspaceImageResultSchema = z.object({
  found: z.boolean(),
  relPath: z.string(),
  mime: z.string(),
  dataUrl: z.string(),
  error: z.string().optional(),
});

export const compileDeckPptxRequestSchema = z.strictObject({
  workspaceRoot: z.string().optional(),
  deckRelPath: z.string(),
  outRelPath: z.string().trim().regex(/\.pptx$/i).optional(),
});

export const compileDeckPptxResultSchema = z.object({
  ok: z.boolean(),
  deckRelPath: z.string(),
  htmlPath: z.string(),
  outPath: z.string(),
  pptxRelPath: z.string(),
  durationMs: z.number(),
  exitCode: z.int().nullable().optional(),
  stdout: z.string(),
  stderr: z.string(),
  error: z.string().optional(),
});

export const doctorRequestSchema = z.strictObject({
  workspaceRoot: z.string().optional(),
});

export const doctorCheckSchema = z.object({
  id: z.string(),
  label: z.string(),
  status: z.enum(["ok", "warn", "missing"]),
  detail: z.string(),
  fixHint: z.string().optional(),
});

export const previewSignalSchema = z.object({
  seq: z.number(),
  deckRelPath: z.string().nullable(),
  tab: z.enum(["auto", "canvas", "reference"]),
  workspaceRoot: z.string().nullable(),
  emittedAt: z.string(),
});

export const waitPreviewSignalRequestSchema = z.strictObject({
  afterSeq: z.number().int().min(-1),
  timeoutMs: z.number().int().min(100).max(30000).optional(),
});

export const waitPreviewSignalResultSchema = z.object({
  changed: z.boolean(),
  seq: z.number(),
  signal: previewSignalSchema.nullable(),
});

export const doctorReportSchema = z.object({
  ok: z.boolean(),
  pythonBin: z.string().nullable(),
  skillDir: z.string(),
  checks: z.array(doctorCheckSchema),
});
