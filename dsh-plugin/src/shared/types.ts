export type DeckImageKind = "slide" | "overview" | "verify" | "explore";

export interface DeckSlideInfo {
  name: string;
  relPath: string;
  label: string;
  slideNumber: number | null;
  kind: DeckImageKind;
  sizeBytes: number;
  mtimeMs: number;
}

export interface DeckSummary {
  id: string;
  name: string;
  relPath: string;
  absPath: string;
  slides: DeckSlideInfo[];
  exploreSlides: DeckSlideInfo[];
  overview: DeckSlideInfo | null;
  verifyImages: DeckSlideInfo[];
  htmlRelPath: string | null;
  pptxRelPath: string | null;
  htmlUpdatedAt: string | null;
  pptxUpdatedAt: string | null;
  pptxStale: boolean;
  updatedAt: string;
}

export interface BrandAssetsRequest {}

export interface BrandAssetsResult {
  markDataUrl: string;
  emptyDeckCobaltDataUrl: string;
}

export interface ScanDecksRequest {
  workspaceRoot?: string;
}

export interface ScanDecksResult {
  workspaceRoot: string | null;
  decks: DeckSummary[];
}

export interface DeckHtmlPreviewRequest {
  workspaceRoot?: string;
  deckRelPath: string;
}

export interface DeckHtmlPreviewResult {
  found: boolean;
  deckRelPath: string;
  htmlRelPath: string;
  slideCount: number;
  html: string;
  error?: string;
}

export interface WorkspaceImageRequest {
  workspaceRoot?: string;
  relPath: string;
  maxWidth?: number;
  quality?: number;
}

export interface WorkspaceImageResult {
  found: boolean;
  relPath: string;
  mime: string;
  dataUrl: string;
  error?: string;
}

export interface CompileDeckPptxRequest {
  workspaceRoot?: string;
  deckRelPath: string;
  outRelPath?: string;
}

export interface CompileDeckPptxResult {
  ok: boolean;
  deckRelPath: string;
  htmlPath: string;
  outPath: string;
  pptxRelPath: string;
  durationMs: number;
  exitCode?: number | null;
  stdout: string;
  stderr: string;
  error?: string;
}

export type DoctorStatus = "ok" | "warn" | "missing";

export interface DoctorCheck {
  id: string;
  label: string;
  status: DoctorStatus;
  detail: string;
  fixHint?: string;
}

export interface DoctorRequest {
  workspaceRoot?: string;
}

export type PreviewTabPreference = "auto" | "canvas" | "reference";

export interface PreviewSignal {
  seq: number;
  deckRelPath: string | null;
  tab: PreviewTabPreference;
  workspaceRoot: string | null;
  emittedAt: string;
}

export interface WaitPreviewSignalRequest {
  afterSeq: number;
  timeoutMs?: number;
}

export interface WaitPreviewSignalResult {
  changed: boolean;
  seq: number;
  signal: PreviewSignal | null;
}

export interface DoctorReport {
  ok: boolean;
  pythonBin: string | null;
  skillDir: string;
  checks: DoctorCheck[];
}
