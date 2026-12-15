import { defaultTreeAdapter as tree, html, parse, serialize, type DefaultTreeAdapterMap } from "parse5";
import { PREVIEW_CSP } from "../shared/preview.ts";

const inactive = new Set(["script", "iframe", "frame", "frameset", "object", "embed", "base", "link",
  "noscript", "template", "portal", "animate", "animatemotion", "animatetransform", "set"]);
const blocked = new Set(["srcdoc", "srcset", "imagesrcset", "ping", "action", "formaction", "autofocus",
  "contenteditable", "target", "download", "manifest", "codebase", "background"]);
const urls = new Set(["src", "href", "xlink:href", "poster", "data", "longdesc", "usemap", "cite"]);
const cleanCss = (css: string) => css
  .replace(/@import\s+[^;]+;?/gi, "")
  .replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (match, _, value: string) =>
    /^(?:#|data:(?:image|font|application)\/)/i.test(value.trim()) ? match : "none");

type Element = DefaultTreeAdapterMap["element"];

type Doc = DefaultTreeAdapterMap["document"];
type Reference = { value: string };
type Stylesheet = { href: string; replace: (css: string) => void };

/** Only nodes that fetch images and CSS are resources. Source examples, comments,
 * arbitrary data attributes and the player's script text must remain literal. */
export function parseResources(raw: string) {
  const doc = parse(raw);
  const images: Reference[] = [], styles: Reference[] = [], links: Stylesheet[] = [];
  const pending = doc.childNodes.filter(tree.isElementNode);
  while (pending.length) {
    const node = pending.pop()!;
    const tag = node.tagName.toLowerCase();
    for (const attr of node.attrs) {
      if (attr.name === "style") styles.push(attr);
      if ((attr.name === "src" && (tag === "img" || tag === "input" &&
            node.attrs.some(a => a.name === "type" && a.value.toLowerCase() === "image"))) ||
          (tag === "video" && attr.name === "poster") ||
          (["image", "feimage"].includes(tag) && attr.name === "href")) images.push(attr);
    }
    if (tag === "link" && node.attrs.some(a => a.name === "rel" && /(?:^|\s)stylesheet(?:\s|$)/i.test(a.value))) {
      const href = node.attrs.find(a => a.name === "href")?.value;
      const parent = node.parentNode;
      if (href && parent) links.push({ href, replace(css) {
        const style = tree.createElement("style", html.NS.HTML, [
          { name: "data-inlined-href", value: href },
          ...node.attrs.filter(a => a.name === "media"),
        ]);
        tree.insertText(style, css.replace(/<\/style/gi, "\\3c /style"));
        tree.insertBefore(parent, style, node);
        tree.detachNode(node);
      } });
    }
    for (const child of node.childNodes) {
      if (tree.isElementNode(child)) pending.push(child);
      else if (tag === "style" && tree.isTextNode(child)) styles.push(child);
    }
  }
  return { doc, images, styles, links };
}

export function inspectMarkup(raw: string, preview: boolean) {
  return inspectDocument(parse(raw), preview, raw);
}

export function inspectDocument(doc: Doc, preview: boolean, original?: string) {
  let slideCount = 0;
  const pending: Array<[Element, boolean]> = [];
  const root = doc.childNodes.find(tree.isElementNode);
  let policy: Element | undefined;
  if (root) pending.push([root, false]);
  while (pending.length) {
    const [node, nested] = pending.pop()!;
    if (node === policy) continue;
    const tag = node.tagName.toLowerCase();
    if (preview) {
      if (inactive.has(tag) || (tag === "meta" && node.attrs.some(a => a.name === "http-equiv"))) {
        tree.detachNode(node);
        continue;
      }
      node.attrs = node.attrs.filter(attr => {
        const key = attr.name.toLowerCase();
        if (key.startsWith("on") || blocked.has(key)) return false;
        if (key === "style") attr.value = cleanCss(attr.value);
        if (!urls.has(key)) return true;
        const value = attr.value.replace(/[\u0000-\u0020]/g, "");
        return (value.startsWith("#") && tag !== "a" && tag !== "area") ||
          (/^data:image\//i.test(value) && ["img", "image", "feimage", "video"].includes(tag));
      });
      if (tag === "style") {
        for (const child of node.childNodes) if (tree.isTextNode(child)) child.value = cleanCss(child.value);
      }
      if (tag === "head" && node.namespaceURI === html.NS.HTML) {
        const meta = tree.createElement("meta", html.NS.HTML, [
          { name: "http-equiv", value: "Content-Security-Policy" }, { name: "content", value: PREVIEW_CSP },
        ]);
        if (node.childNodes[0]) tree.insertBefore(node, meta, node.childNodes[0]);
        else tree.appendChild(node, meta);
        policy = meta;
      }
    }
    const shared = node.attrs.some(a => a.name === "data-oil-owned" && a.value === "chrome");
    const slide = node.attrs.some(a => a.name === "class" && a.value.split(/\s+/).includes("slide"));
    if (slide && !nested && !shared) slideCount++;
    for (const child of node.childNodes) {
      if (tree.isElementNode(child)) pending.push([child, nested || shared || slide]);
    }
  }
  return { html: preview || original === undefined ? serialize(doc) : original, slideCount };
}
