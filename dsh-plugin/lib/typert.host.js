import { z } from "zod";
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
const TYPERT = {
	package: PACKAGE_NAME,
	face: "host",
	schemas: [],
	model: {
		services: [],
		events: [],
		objects: []
	},
	invocations: [
		invocation("getBrandAssets", emptyRequestSchema, brandAssetsResultSchema),
		invocation("scanDecks", scanDecksRequestSchema, scanDecksResultSchema),
		invocation("getDeckHtmlPreview", deckHtmlPreviewRequestSchema, deckHtmlPreviewResultSchema),
		invocation("getStandaloneDeckHtml", deckHtmlPreviewRequestSchema, deckHtmlPreviewResultSchema),
		invocation("getWorkspaceImageDataUrl", workspaceImageRequestSchema, workspaceImageResultSchema),
		invocation("compileDeckPptx", compileDeckPptxRequestSchema, compileDeckPptxResultSchema),
		invocation("runDoctor", doctorRequestSchema, doctorReportSchema),
		invocation("waitForPreviewSignal", waitPreviewSignalRequestSchema, waitPreviewSignalResultSchema)
	]
};
export { TYPERT };
