/** Both the main frame and lazily reconstructed thumbnail frames are inert. */
export const PREVIEW_CSP = "default-src 'none'; script-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'";
export const PREVIEW_META = `<meta http-equiv="Content-Security-Policy" content="${PREVIEW_CSP}">`;

const sizes: Record<string, [number, number]> = {
  "16:9": [1920, 1080], "3:4": [1080, 1440], "9:16": [1080, 1920], "1:1": [1440, 1440],
};

export function parseCanvasSize(doc: Document) {
  const canvas = doc.body?.dataset.canvas?.trim().match(/^(\d{3,4})\s*[x×]\s*(\d{3,4})$/i);
  if (canvas) {
    const width = Number(canvas[1]), height = Number(canvas[2]);
    if (width >= 400 && width <= 4096 && height >= 400 && height <= 4096) return { width, height };
  }
  const ratio = doc.body?.dataset.ratio?.trim() || "16:9";
  const [width, height] = Object.hasOwn(sizes, ratio) ? sizes[ratio]! : sizes["16:9"]!;
  return { width, height };
}

export function slideElements(doc: Document) {
  return Array.from(doc.querySelectorAll<HTMLElement>(".slide")).filter(el =>
    !el.parentElement?.closest(".slide") && !el.closest('[data-oil-owned="chrome"]'));
}
