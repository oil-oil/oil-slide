"""Contract 2 fragment validation, physical page numbers and shared chrome."""
from __future__ import annotations

import html
from html.parser import HTMLParser
import math
import re
from string import Formatter
from typing import Any

from reference_images import find_baked_reference_embeds


CANVAS_RESET = """    .slide :where(h1, h2, h3, h4, h5, h6, p, figure, ul, ol, blockquote) {
      margin: 0;
    }

    .slide img {
      display: block;
    }"""

PAGE_FORMAT = "{n:02} / {N:02}"
_ROLES = {"logo": "logo", "tag": "tag", "page": "page-num", "source": "source"}


def _page_text(fmt: str, n: int, total: int) -> str:
    # Permit decimal padding, but no object traversal, nested fields or huge widths.
    if not isinstance(fmt, str):
        raise ValueError("Page format must be a string")
    for _, field, spec, conversion in Formatter().parse(fmt):
        if field is not None and (
            field not in ("n", "N") or conversion or not re.fullmatch(r"0?[0-9]{0,2}d?", spec)
        ):
            raise ValueError("Page format supports {n} and {N} with optional decimal padding, e.g. {n:02}")
    return fmt.format(n=n, N=total)


def _check_css(css: str) -> None:
    # Ignore comments and quoted values (e.g. content: "[data-slide]").
    tokens = re.sub(r"""/\*.*?\*/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'""", "", css, flags=re.S)
    if re.search(r"\.oil-[^{};]*\{", tokens):
        raise ValueError("Contract 2 reserves oil- class selectors for shell elements")
    if re.search(r"\[\s*data-slide(?=\s|[~|^$*=\]])", tokens, re.I):
        raise ValueError("Contract 2 reserves [data-slide] selectors for the shell; use local CSS selectors")


class _Fragment(HTMLParser):
    """Splice only bound page contents. Preserve all other source bytes."""

    def __init__(self, markup: str, n: int, total: int):
        super().__init__(convert_charrefs=False)
        self.n, self.total = n, total
        self.lines = [0] + [m.end() for m in re.finditer("\n", markup)]
        self.edits: list[tuple[int, int, str]] = []
        self.binding: tuple[str, int, str] | None = None
        self.depth = 0
        self.in_style = False

    def _offset(self) -> int:
        line, column = self.getpos()
        return self.lines[line - 1] + column

    def handle_starttag(self, tag, attrs):
        attr = dict(attrs)
        classes = (value or "" for key, value in attrs if key == "class")
        if any(token.startswith("oil-") for value in classes for token in value.split()):
            raise ValueError("Contract 2 reserves oil- class names for shell elements")
        if tag == "style":
            self.in_style = True
        if attr.get("data-role") == "page-num":
            if self.binding:
                raise ValueError("Nested page-num bindings are ambiguous")
            text = _page_text(attr.get("data-format", PAGE_FORMAT), self.n, self.total)
            self.binding = tag, self._offset() + len(self.get_starttag_text()), html.escape(text)
            self.depth = 1
        elif self.binding and tag == self.binding[0]:
            self.depth += 1

    def handle_startendtag(self, tag, attrs):
        if dict(attrs).get("data-role") == "page-num":
            raise ValueError("Contract 2 page-num requires an explicit closing tag")
        super().handle_startendtag(tag, attrs)

    def handle_data(self, data):
        if self.in_style:
            _check_css(data)

    def handle_endtag(self, tag):
        if tag == "style":
            self.in_style = False
        if self.binding and tag == self.binding[0]:
            self.depth -= 1
            if not self.depth:
                _, start, text = self.binding
                self.edits.append((start, self._offset(), text))
                self.binding = None


def project_fragment(markup: str, css: str, n: int, total: int) -> str:
    _check_css(css)
    parser = _Fragment(markup, n, total)
    parser.feed(markup)
    parser.close()
    if parser.binding:
        raise ValueError("Contract 2 page-num requires an explicit closing tag")
    for start, end, text in reversed(parser.edits):
        markup = markup[:start] + text + markup[end:]
    return markup


def _number(value: Any, field: str, *, positive: bool = False) -> float:
    if type(value) not in (float, int) or not math.isfinite(value) or (positive and value <= 0):
        raise ValueError(f"Invalid theme.chrome.{field} value: {value!r}")
    return float(value)


def _logo_geometry(cfg: dict, x: float, y: float) -> str:
    h = _number(cfg.get("h"), "logo.h", positive=True)
    bounds, source = cfg.get("alpha_bounds"), cfg.get("source_px")
    width = "auto"
    if bounds is not None or source is not None:
        if not (isinstance(bounds, list) and len(bounds) == 4 and isinstance(source, list) and len(source) == 2):
            raise ValueError("theme.chrome.logo needs both alpha_bounds [x,y,w,h] and source_px [w,h]")
        ax, ay, aw, ah, sw, sh = (_number(v, "logo bounds") for v in [*bounds, *source])
        if min(ax, ay) < 0 or min(aw, ah) <= 0 or ax + aw > sw or ay + ah > sh:
            raise ValueError("theme.chrome.logo.alpha_bounds must fit within source_px")
        scale = h / ah
        x, y, h = x - ax * scale, y - ay * scale, sh * scale
        width = f"{sw * scale:.12g}px"
    return f"left:{x:.12g}px;top:{y:.12g}px;width:{width};height:{h:.12g}px;"


def _text_geometry(cfg: dict, key: str, x: float, y: float, canvas_w: int) -> str:
    anchor = cfg.get("anchor", "left")
    if anchor not in ("left", "right"):
        raise ValueError(f"theme.chrome.{key}.anchor must be left or right")
    inset = canvas_w - x if anchor == "right" else x
    color = str(cfg.get("color", "ink"))
    if color in ("ink", "ink_muted", "accent", "bg"):
        color = f"var(--{color.replace('_', '-')})"
    font = str(cfg.get("font", "mono" if key == "page" else "sans"))
    if font in ("display", "sans", "mono", "num"):
        font = f"var(--font-{font})"
    if re.search(r"[;{}]", color + font):
        raise ValueError(f"Invalid theme.chrome.{key} font or color")
    size = _number(cfg.get("size", 22), f"{key}.size", positive=True)
    weight = _number(cfg.get("weight", 400), f"{key}.weight", positive=True)
    return (
        f"{anchor}:{inset:.12g}px;top:{y:.12g}px;text-align:{anchor};"
        f"font-family:{font};font-size:{size:g}px;font-weight:{weight:g};color:{color};"
        "line-height:1.2;white-space:nowrap;font-variant-numeric:tabular-nums;"
    )


def render_chrome(chrome: dict, slide: dict, n: int, total: int, canvas_w: int) -> str:
    enabled = slide.get("chrome", True)
    if enabled is False:
        return ""
    if enabled is not True and (
        not isinstance(enabled, list) or any(not isinstance(k, str) or k not in _ROLES for k in enabled)
    ):
        raise ValueError("Slide chrome must be true, false or a list of logo, tag, page, source")
    if not isinstance(chrome, dict):
        raise ValueError("theme.chrome must be an object")
    nodes = []
    for key, role in _ROLES.items():
        cfg = chrome.get(key)
        if not cfg or (enabled is not True and key not in enabled):
            continue
        if not isinstance(cfg, dict):
            raise ValueError(f"theme.chrome.{key} must be an object")
        fmt = cfg.get("format", PAGE_FORMAT)
        if key == "logo":
            text = str(cfg.get("src") or "").strip()
            if find_baked_reference_embeds(text):
                raise ValueError("Cannot use a text-baked reference draft as a chrome logo")
        elif key == "page":
            text = _page_text(fmt, n, total)
        else:
            text = str(slide.get(key) or "").strip()
        if not text:
            continue
        x, y = (_number(cfg.get(axis), f"{key}.{axis}") for axis in ("x", "y"))
        # Reset broad fragment rules (e.g. div width or img transform) before
        # setting geometry. CSS custom properties still inherit through all.
        css = "all:initial;position:absolute;z-index:20;"
        css += _logo_geometry(cfg, x, y) if key == "logo" else _text_geometry(cfg, key, x, y, canvas_w)
        attrs = (
            f'class="oil-chrome" data-oil-owned="chrome" data-role="{role}" '
            f'data-oid="chrome-{role}-s{n}" style="{html.escape(css)}"'
        )
        if key == "page":
            attrs += f' data-format="{html.escape(fmt)}"'
        if key == "logo":
            nodes.append(f'<img {attrs} src="{html.escape(text)}" alt="">')
        else:
            nodes.append(f'<div {attrs}>{html.escape(text)}</div>')
    return "".join(f"\n        {node}" for node in nodes)
