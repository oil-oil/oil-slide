// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach } from "vitest";
import { inspectMarkup } from "../src/host/preview.ts";
import { parseCanvasSize, slideElements, PREVIEW_CSP } from "../src/shared/preview.ts";
import { watchPreview } from "../src/client/previewWatcher.ts";
import { createOilSlideClientFace, copyToClipboard } from "../src/client/rpc.ts";
import { buildThumbSnapshot, matchRefSlideForPage } from "../src/client/CanvasPreview.tsx";
import type { DeckSlideInfo, PreviewSignal } from "../src/shared/types.ts";

const parse = (raw: string) => new DOMParser().parseFromString(raw, "text/html");
const notification: PreviewSignal = {
  seq: 1, tab: "canvas", deckRelPath: ".", emittedAt: "2026-01-01", workspaceRoot: null,
};

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("inert preview and geometry", () => {
  it("removes executable markup and URLs before main and thumbnail frames, keeps original export", () => {
    const input = `<!DOCTYPE html><html><head>
      <meta http-equiv="refresh" content="0;url=https://example.test"><base href="https://example.test">
      <style>@import 'https://example.test'; .x { background-image:url(https://example.test); }</style>
      </head><body data-ratio="3:4"><div id="deck-stage">
      <section class="slide is-active"><div class="slide-header"></div>
      <div data-oil-owned="chrome" data-role="logo" onclick="bad()"><span class="slide">Mark</span></div>
      <script type="module">bad()</script ><img onerror=bad() src="https://example.test">
      <a href="j&#x61;va&#x09;script:bad()">x</a><iframe srcdoc="bad()"></iframe>
      <svg><a xlink:href="javascript:bad()"></a><use href="#shape"></use><script>bad()</script></svg>
      <template><script>bad()</script></template></section><section class=slide>Page 2</section>
      </div><script>window.deckApi={}</script></body></html>`;
    expect(inspectMarkup(input, false)).toEqual({ html: input, slideCount: 2 });
    const preview = inspectMarkup(input, true);
    expect(preview.slideCount).toBe(2);
    const doc = parse(preview.html);
    expect(slideElements(doc)).toHaveLength(2);
    const thumbs = buildThumbSnapshot(doc, 1080, 1440);
    expect(thumbs.docs).toHaveLength(2);
    for (const raw of [preview.html, ...thumbs.docs]) {
      expect(raw).not.toMatch(/javascript:|bad\(\)|<script|<iframe|onerror|example\.test|deckApi/i);
      const frame = parse(raw);
      expect(frame.head.querySelector("meta[http-equiv]")?.getAttribute("content")).toBe(PREVIEW_CSP);
      expect(frame.getElementById("deck-stage")).toBeTruthy();
    }
    expect(parse(thumbs.docs[0]!).querySelector('[data-oil-owned="chrome"]')?.textContent).toBe("Mark");
    expect(doc.querySelector("use")?.getAttribute("href")).toBe("#shape");
  });

  it.each([["16:9", 1920, 1080], ["3:4", 1080, 1440], ["9:16", 1080, 1920], ["1:1", 1440, 1440]])(
    "reads the %s canvas and prioritizes explicit sizes", (ratio, width, height) => {
      const doc = parse(`<body data-ratio="${ratio}">`);
      expect(parseCanvasSize(doc)).toEqual({ width, height });
      doc.body.dataset.canvas = "1500 × 900";
      expect(parseCanvasSize(doc)).toEqual({ width: 1500, height: 900 });
      doc.body.dataset.canvas = "9999x0";
      expect(parseCanvasSize(doc)).toEqual({ width, height });
    },
  );

  it("does not substitute a different numbered draft when a reference is missing", () => {
    const draft = { name: "s3.png", slideNumber: 3 } as DeckSlideInfo;
    expect(matchRefSlideForPage([draft], 1)).toBeNull();
    expect(matchRefSlideForPage([draft], 3)).toBe(draft);
  });

  it("cleans up failed clipboard fallback nodes", async () => {
    const before = document.querySelectorAll("textarea").length;
    expect(await copyToClipboard("sample")).toBe(false);
    expect(document.querySelectorAll("textarea")).toHaveLength(before);
  });
});

describe("preview watcher", () => {
  it("backs off on failed RPC responses and clears pending timers on disposal", async () => {
    vi.useFakeTimers();
    const waitForPreviewSignal = vi.fn(async () => ({ ok: false, error: { message: "offline" } }));
    const face = createOilSlideClientFace({ remote: { oilSlide: { waitForPreviewSignal } } });
    const controller = new AbortController();
    const watching = watchPreview(face, controller.signal, vi.fn());
    await vi.advanceTimersByTimeAsync(1499);
    expect(waitForPreviewSignal).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(waitForPreviewSignal).toHaveBeenCalledTimes(2);
    controller.abort();
    await watching;
    expect(vi.getTimerCount()).toBe(0);
  });

  it("resumes after host restart and ignores callbacks after abort", async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const published = vi.fn();
    const waitForPreviewSignal = vi.fn()
      .mockResolvedValueOnce({ changed: false, seq: 8, signal: null })
      .mockResolvedValueOnce({ changed: false, seq: 0, signal: null })
      .mockResolvedValueOnce({ changed: true, seq: 1, signal: notification })
      .mockImplementationOnce(async () => {
        controller.abort();
        return { changed: true, seq: 2, signal: { ...notification, seq: 2 } };
      });
    const watching = watchPreview({ waitForPreviewSignal }, controller.signal, published);
    await vi.advanceTimersByTimeAsync(1500);
    await watching;
    expect(waitForPreviewSignal.mock.calls.map(([n]) => n)).toEqual([-1, 8, 0, 1]);
    expect(published.mock.calls).toEqual([[notification]]);
  });
});

describe("delayed fullscreen entry", () => {
  it.each(["released", "reentered", "other"])("honors current fullscreen ownership when %s", async state => {
    const { claimFullscreen } = await import("../src/client/nativeFullscreen.ts");
    const doc = parse("<div></div><aside></aside>");
    const el = doc.querySelector("div")!;
    let active: Element | null = null;
    let finish!: () => void;
    const late = new Promise<void>(resolve => { finish = resolve; });
    const exit = vi.fn(async () => { active = null; });
    Object.defineProperties(doc, {
      fullscreenElement: { get: () => active },
      exitFullscreen: { value: exit },
    });
    el.requestFullscreen = vi.fn(() => late);
    const release = claimFullscreen(el);
    release();
    const newer = state === "reentered" ? claimFullscreen(el) : undefined;
    active = state === "other" ? doc.querySelector("aside") : el;
    finish();
    await late;
    expect(exit).toHaveBeenCalledTimes(state === "released" ? 1 : 0);
    if (newer) {
      newer();
      expect(exit).toHaveBeenCalledTimes(1);
    }
  });
});
