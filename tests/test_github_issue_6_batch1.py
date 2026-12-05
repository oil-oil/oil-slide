"""Regression tests for GitHub Issue #6 Batch 1 (#6 SVG 3x + alignment_warnings, #4 midline punct, #5a rotated text)."""
from __future__ import annotations

import io
import math
import sys
import tempfile
import unittest
from pathlib import Path
from typing import Any
from unittest.mock import patch

from PIL import Image
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE, MSO_SHAPE_TYPE
from pptx.enum.text import PP_ALIGN
from pptx.oxml.ns import qn
from pptx.util import Pt

REPO_ROOT = Path(__file__).resolve().parents[1]
SCRIPTS_DIR = REPO_ROOT / "oil-slide" / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import html_to_pptx as h2p

_NS_A = "http://schemas.openxmlformats.org/drawingml/2006/main"


def _run_typefaces(run: Any) -> tuple[str | None, str | None]:
    r_pr = run._r.find(qn("a:rPr"))
    if r_pr is None:
        return None, None
    lat = r_pr.find(qn("a:latin"))
    ea = r_pr.find(qn("a:ea"))
    return (
        lat.get("typeface") if lat is not None else None,
        ea.get("typeface") if ea is not None else None,
    )


def _run_alpha(run: Any) -> int | None:
    r_pr = run._r.find(qn("a:rPr"))
    if r_pr is None:
        return None
    alpha = r_pr.find(f"{{{_NS_A}}}solidFill/{{{_NS_A}}}srgbClr/{{{_NS_A}}}alpha")
    if alpha is None or not (alpha.get("val") or "").isdigit():
        return None
    return int(alpha.get("val"))


def _make_sample_svg(fill_hex: str = "#3A83EF", w: int = 160, h: int = 100) -> str:
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">'
        f'<rect x="6" y="6" width="{w - 12}" height="{h - 12}" rx="14" fill="{fill_hex}"/>'
        f'<circle cx="{w // 2}" cy="{h // 2}" r="{min(w, h) // 4}" fill="#FFFFFF"/>'
        f"</svg>"
    )


class TestIssue6SvgImgCaptureAndWarnings(unittest.TestCase):
    """#6: <img src='*.svg'> / data:image/svg+xml 3x DPR capture + non-destructive alignment_warnings."""

    def test_svg_img_plain_query_hash_and_data_uri_compile_at_3x_dpr(self) -> None:
        with tempfile.TemporaryDirectory() as td_str:
            td = Path(td_str)
            assets = td / "assets"
            assets.mkdir(parents=True, exist_ok=True)
            (assets / "logo.svg").write_text(_make_sample_svg("#3A83EF", 160, 100), encoding="utf-8")
            (assets / "badge.SVG").write_text(_make_sample_svg("#E11D48", 160, 100), encoding="utf-8")

            # Also create a normal raster PNG with matching aspect ratio to verify zero false-positive isSvg
            raster_path = assets / "raster.png"
            Image.new("RGBA", (100, 100), (16, 185, 129, 255)).save(raster_path, format="PNG")

            svg_data_uri = (
                "data:image/svg+xml;utf8,"
                "%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22120%22%20height%3D%22120%22%20viewBox%3D%220%200%20120%20120%22%3E"
                "%3Ccircle%20cx%3D%2260%22%20cy%3D%2260%22%20r%3D%2250%22%20fill%3D%22%230EA5E9%22%2F%3E"
                "%3C%2Fsvg%3E"
            )

            html = f"""<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  html, body {{ width: 1920px; height: 1080px; overflow: hidden; background: #ffffff; }}
  .slide {{ position: relative; width: 1920px; height: 1080px; background: #ffffff; }}
</style>
</head>
<body>
  <section class="slide is-active" data-slide="1">
    <h1 style="position:absolute;left:80px;top:60px;font-size:48px;color:#0F172A;font-family:Arial,sans-serif;">SVG 3x Capture Test</h1>
    <img id="svg-plain" src="assets/logo.svg" style="position:absolute;left:80px;top:200px;width:160px;height:100px;" />
    <img id="svg-query" src="assets/badge.SVG?v=1#icon" style="position:absolute;left:320px;top:200px;width:160px;height:100px;" />
    <img id="svg-data" src="{svg_data_uri}" style="position:absolute;left:560px;top:200px;width:120px;height:120px;" />
    <img id="png-plain" src="assets/raster.png" style="position:absolute;left:760px;top:200px;width:100px;height:100px;" />
  </section>
</body>
</html>
"""
            html_path = td / "index.html"
            html_path.write_text(html, encoding="utf-8")

            manifest = h2p.extract_manifest_from_html(html_path, block_external_network=True)
            h2p.validate_slide_manifest(manifest, check_sanity=True)
            slide_items = manifest["slides"][0]["items"]
            img_items = [it for it in slide_items if it.get("kind") == "img"]
            self.assertEqual(len(img_items), 4)

            svg_items = [it for it in img_items if it.get("isSvg") is True]
            png_items = [it for it in img_items if not it.get("isSvg")]
            self.assertEqual(len(svg_items), 3, msg=img_items)
            self.assertEqual(len(png_items), 1, msg=img_items)
            for it in svg_items:
                self.assertTrue(it["needsCapture"], msg=it)
                self.assertTrue(bool(it.get("captureId")), msg=it)
            self.assertFalse(png_items[0]["needsCapture"], msg=png_items[0])

            cap_reqs = manifest["slides"][0]["captureRequests"]
            svg_cap_reqs = [c for c in cap_reqs if c.get("isSvg") is True]
            self.assertEqual(len(svg_cap_reqs), 3, msg=cap_reqs)

            out_pptx = td / "svg-3x.pptx"
            res = h2p.compile_html_to_pptx(html_path, out_pptx, do_audit=True, block_external_network=True)
            self.assertTrue(res["ok"], res)
            self.assertEqual(res["compiled_slides"][0]["emitted"]["img"], 4)

            prs = Presentation(str(out_pptx))
            pics = [sh for sh in prs.slides[0].shapes if sh.shape_type == MSO_SHAPE_TYPE.PICTURE]
            self.assertEqual(len(pics), 4)

            # Match each picture by its display width/height in px and verify 3x DPR pixel dimensions for SVG imgs
            dims_by_display: list[tuple[int, int, int, int, str]] = []
            for pic in pics:
                disp_w = round(pic.width / h2p.EMU_PER_PX)
                disp_h = round(pic.height / h2p.EMU_PER_PX)
                with Image.open(io.BytesIO(pic.image.blob)) as im:
                    px_w, px_h = im.size
                    fmt = (im.format or "").upper()
                dims_by_display.append((disp_w, disp_h, px_w, px_h, fmt))

            svg_160x100 = [d for d in dims_by_display if d[0] == 160 and d[1] == 100]
            self.assertEqual(len(svg_160x100), 2, msg=dims_by_display)
            for _, _, px_w, px_h, fmt in svg_160x100:
                self.assertEqual(fmt, "PNG")
                self.assertAlmostEqual(px_w, 480, delta=6, msg=dims_by_display)
                self.assertAlmostEqual(px_h, 300, delta=6, msg=dims_by_display)

            svg_120x120 = [d for d in dims_by_display if d[0] == 120 and d[1] == 120]
            self.assertEqual(len(svg_120x120), 1, msg=dims_by_display)
            self.assertEqual(svg_120x120[0][4], "PNG")
            self.assertAlmostEqual(svg_120x120[0][2], 360, delta=6, msg=dims_by_display)
            self.assertAlmostEqual(svg_120x120[0][3], 360, delta=6, msg=dims_by_display)

            png_100x100 = [d for d in dims_by_display if d[0] == 100 and d[1] == 100]
            self.assertEqual(len(png_100x100), 1, msg=dims_by_display)
            self.assertEqual((png_100x100[0][2], png_100x100[0][3]), (100, 100))

    def test_no_svg_deck_does_not_create_hires_3x_context(self) -> None:
        with tempfile.TemporaryDirectory() as td_str:
            td = Path(td_str)
            html = """<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 1920px; height: 1080px; overflow: hidden; background: #fff; }
  .slide { position: relative; width: 1920px; height: 1080px; background: #fff; }
</style>
</head>
<body>
  <section class="slide is-active" data-slide="1">
    <div style="position:absolute;left:120px;top:120px;font-size:48px;color:#111;">Plain Slide Without SVG</div>
  </section>
</body>
</html>
"""
            html_path = td / "plain.html"
            html_path.write_text(html, encoding="utf-8")
            out_pptx = td / "plain.pptx"

            seen_dprs: list[Any] = []
            orig_launch = h2p._launch_chromium

            def _spying_launch(*args: Any, **kwargs: Any) -> Any:
                browser = orig_launch(*args, **kwargs)
                orig_new_context = browser.new_context

                def _wrapped_new_context(*c_args: Any, **c_kwargs: Any) -> Any:
                    seen_dprs.append(c_kwargs.get("device_scale_factor"))
                    return orig_new_context(*c_args, **c_kwargs)

                browser.new_context = _wrapped_new_context
                return browser

            with patch.object(h2p, "_launch_chromium", side_effect=_spying_launch):
                res = h2p.compile_html_to_pptx(html_path, out_pptx, do_audit=True, block_external_network=True)

            self.assertTrue(res["ok"], res)
            self.assertEqual(seen_dprs, [2], f"Expected only a single 2x context, got DPRs: {seen_dprs}")

    def test_audit_compiled_pptx_alignment_warnings_non_destructive(self) -> None:
        with tempfile.TemporaryDirectory() as td_str:
            td = Path(td_str)

            # Case 1: Positive warnings (wrap_none_centered + filled_occlusion) remain non-destructive (ok=True)
            prs = Presentation()
            prs.slide_width = h2p.SLIDE_W_EMU
            prs.slide_height = h2p.SLIDE_H_EMU
            slide = prs.slides.add_slide(prs.slide_layouts[6])

            # Centered textbox with wrap="none"
            tb_ctr = slide.shapes.add_textbox(h2p.px_emu(400), h2p.px_emu(120), h2p.px_emu(400), h2p.px_emu(60))
            tb_ctr.text_frame.word_wrap = False
            p_ctr = tb_ctr.text_frame.paragraphs[0]
            p_ctr.alignment = PP_ALIGN.CENTER
            p_ctr.add_run().text = "Centered Single Line"

            # Lower textbox that will be occluded by an upper opaque solid rectangle
            tb_occ = slide.shapes.add_textbox(h2p.px_emu(200), h2p.px_emu(400), h2p.px_emu(300), h2p.px_emu(80))
            tb_occ.text_frame.word_wrap = True
            p_occ = tb_occ.text_frame.paragraphs[0]
            p_occ.alignment = PP_ALIGN.LEFT
            p_occ.add_run().text = "Occluded Label"

            occ_rect = slide.shapes.add_shape(
                MSO_SHAPE.RECTANGLE,
                h2p.px_emu(180),
                h2p.px_emu(390),
                h2p.px_emu(260),
                h2p.px_emu(100),
            )
            occ_rect.fill.solid()
            occ_rect.fill.fore_color.rgb = RGBColor(15, 23, 42)

            pos_pptx = td / "pos_warnings.pptx"
            prs.save(str(pos_pptx))

            audit = h2p.audit_compiled_pptx(pos_pptx, expected_slides=1)
            self.assertTrue(audit["ok"], audit)
            self.assertEqual(audit["issues"], [])
            warnings = audit["alignment_warnings"]
            kinds = [w["kind"] for w in warnings]
            self.assertIn("wrap_none_centered", kinds, msg=warnings)
            self.assertIn("filled_occlusion", kinds, msg=warnings)

            occ_warn = next(w for w in warnings if w["kind"] == "filled_occlusion")
            self.assertEqual(occ_warn["shape_id"], int(tb_occ.shape_id))
            self.assertEqual(occ_warn["occluder_shape_id"], int(occ_rect.shape_id))
            self.assertGreaterEqual(occ_warn["overlap_ratio"], 0.25)

            # Case 2: Strict false-positive control (negative cases must produce ZERO warnings)
            prs_clean = Presentation()
            prs_clean.slide_width = h2p.SLIDE_W_EMU
            prs_clean.slide_height = h2p.SLIDE_H_EMU
            s2 = prs_clean.slides.add_slide(prs_clean.slide_layouts[6])

            # Background opaque card BELOW text (z-order earlier -> must NOT warn)
            bg_card = s2.shapes.add_shape(
                MSO_SHAPE.RECTANGLE,
                h2p.px_emu(150),
                h2p.px_emu(150),
                h2p.px_emu(500),
                h2p.px_emu(200),
            )
            bg_card.fill.solid()
            bg_card.fill.fore_color.rgb = RGBColor(241, 245, 249)

            # Centered textbox with word_wrap = True -> must NOT warn
            tb_ok_ctr = s2.shapes.add_textbox(h2p.px_emu(200), h2p.px_emu(180), h2p.px_emu(400), h2p.px_emu(60))
            tb_ok_ctr.text_frame.word_wrap = True
            p_ok_ctr = tb_ok_ctr.text_frame.paragraphs[0]
            p_ok_ctr.alignment = PP_ALIGN.CENTER
            p_ok_ctr.add_run().text = "Wrapped Centered Title"

            # Left-aligned textbox with word_wrap = False -> must NOT warn
            tb_ok_left = s2.shapes.add_textbox(h2p.px_emu(200), h2p.px_emu(260), h2p.px_emu(360), h2p.px_emu(60))
            tb_ok_left.text_frame.word_wrap = False
            p_ok_left = tb_ok_left.text_frame.paragraphs[0]
            p_ok_left.alignment = PP_ALIGN.LEFT
            p_ok_left.add_run().text = "Left Aligned KPI"

            # Faint translucent scrim (alpha=0.20) ABOVE text -> must NOT warn
            scrim = s2.shapes.add_shape(
                MSO_SHAPE.RECTANGLE,
                h2p.px_emu(180),
                h2p.px_emu(170),
                h2p.px_emu(440),
                h2p.px_emu(160),
            )
            scrim.fill.solid()
            scrim.fill.fore_color.rgb = RGBColor(58, 131, 239)
            h2p._attach_alpha(scrim.fill._xPr, 0.20)

            # Border-only / noFill frame ABOVE text -> must NOT warn
            frame = s2.shapes.add_shape(
                MSO_SHAPE.RECTANGLE,
                h2p.px_emu(180),
                h2p.px_emu(170),
                h2p.px_emu(440),
                h2p.px_emu(160),
            )
            frame.fill.background()

            # Thin 3px underline bar ABOVE bottom edge of text -> must NOT warn
            underline = s2.shapes.add_shape(
                MSO_SHAPE.RECTANGLE,
                h2p.px_emu(200),
                h2p.px_emu(315),
                h2p.px_emu(360),
                h2p.px_emu(3),
            )
            underline.fill.solid()
            underline.fill.fore_color.rgb = RGBColor(58, 131, 239)

            clean_pptx = td / "clean_warnings.pptx"
            prs_clean.save(str(clean_pptx))

            audit_clean = h2p.audit_compiled_pptx(clean_pptx, expected_slides=1)
            self.assertTrue(audit_clean["ok"], audit_clean)
            self.assertEqual(audit_clean["alignment_warnings"], [], msg=audit_clean["alignment_warnings"])


class TestIssue6MidlinePunctuationFonts(unittest.TestCase):
    """#4: Split mixed runs so midline punctuation (·—•…) uses EA font for <a:latin> without polluting Latin."""

    def test_mixed_run_splits_midline_punctuation_to_ea_without_polluting_latin(self) -> None:
        prs = Presentation()
        prs.slide_width = h2p.SLIDE_W_EMU
        prs.slide_height = h2p.SLIDE_H_EMU
        slide = prs.slides.add_slide(prs.slide_layouts[6])

        tb_data = {
            "kind": "text",
            "align": "left",
            "lines": [
                {
                    "x": 100,
                    "y": 100,
                    "w": 600,
                    "h": 40,
                    "runs": [
                        {
                            "text": "Step 1……",
                            "fontFamily": "Inter, sans-serif",
                            "fontSize": 32.0,
                            "fontWeight": 700,
                            "fontStyle": "italic",
                            "underline": True,
                            "color": "rgba(15, 23, 42, 0.8)",
                            "opacity": 1.0,
                            "letterSpacingPx": 2.0,
                        }
                    ],
                },
                {
                    "x": 100,
                    "y": 160,
                    "w": 600,
                    "h": 40,
                    "runs": [
                        {
                            "text": "A — B · C • D",
                            "fontFamily": "Inter, sans-serif",
                            "fontSize": 28.0,
                            "fontWeight": 400,
                            "fontStyle": "normal",
                            "color": "rgb(30, 41, 59)",
                            "opacity": 1.0,
                            "letterSpacingPx": 0.0,
                        }
                    ],
                },
                {
                    "x": 100,
                    "y": 220,
                    "w": 200,
                    "h": 40,
                    "runs": [
                        {
                            "text": "……",
                            "fontFamily": "Inter, sans-serif",
                            "fontSize": 28.0,
                            "fontWeight": 400,
                            "fontStyle": "normal",
                            "color": "rgb(30, 41, 59)",
                            "opacity": 1.0,
                            "letterSpacingPx": 0.0,
                        }
                    ],
                },
            ],
        }

        box = h2p.add_native_textbox(slide, tb_data, font_profile="windows")
        paras = box.text_frame.paragraphs
        self.assertEqual(len(paras), 3)

        # Paragraph 0: "Step 1……" -> 2 runs, Latin preserved on "Step 1", EA on "……", styling inherited
        p0_runs = paras[0].runs
        self.assertEqual([r.text for r in p0_runs], ["Step 1", "……"])
        self.assertEqual(_run_typefaces(p0_runs[0]), ("Segoe UI", "Microsoft YaHei"))
        self.assertEqual(_run_typefaces(p0_runs[1]), ("Microsoft YaHei", "Microsoft YaHei"))
        for r in p0_runs:
            self.assertEqual(r.font.size, Pt(16.0))
            self.assertTrue(r.font.bold)
            self.assertTrue(r.font.italic)
            self.assertTrue(r.font.underline)
            self.assertEqual(r.font.color.rgb, RGBColor(15, 23, 42))
            self.assertEqual(_run_alpha(r), 80000)
            self.assertEqual(r._r.get_or_add_rPr().get("spc"), "100")

        # Paragraph 1: "A — B · C • D" -> alternating Latin / EA midline punctuation runs
        p1_runs = paras[1].runs
        self.assertEqual([r.text for r in p1_runs], ["A ", "—", " B ", "·", " C ", "•", " D"])
        for r in p1_runs:
            lat, ea = _run_typefaces(r)
            if r.text in ("—", "·", "•"):
                self.assertEqual((lat, ea), ("Microsoft YaHei", "Microsoft YaHei"), msg=r.text)
            else:
                self.assertEqual((lat, ea), ("Segoe UI", "Microsoft YaHei"), msg=r.text)

        # Paragraph 2: pure "……" -> single run with EA on both latin and ea
        p2_runs = paras[2].runs
        self.assertEqual([r.text for r in p2_runs], ["……"])
        self.assertEqual(_run_typefaces(p2_runs[0]), ("Microsoft YaHei", "Microsoft YaHei"))

    def test_table_cell_splits_midline_punctuation_to_ea(self) -> None:
        prs = Presentation()
        prs.slide_width = h2p.SLIDE_W_EMU
        prs.slide_height = h2p.SLIDE_H_EMU
        slide = prs.slides.add_slide(prs.slide_layouts[6])

        table_item = {
            "kind": "table",
            "rect": {"x": 100, "y": 100, "w": 800, "h": 200},
            "nRows": 2,
            "nCols": 2,
            "rows": [
                {
                    "heightPx": 80,
                    "cells": [
                        {
                            "text": "Step 1……",
                            "isHeader": True,
                            "colSpan": 1,
                            "rowSpan": 1,
                            "rect": {"x": 100, "y": 100, "w": 400, "h": 80},
                            "color": "rgba(15, 23, 42, 0.85)",
                            "opacity": 1.0,
                            "fontFamily": "Inter, sans-serif",
                            "fontSize": 24,
                            "fontWeight": 700,
                            "fontStyle": "italic",
                            "letterSpacingPx": 1.5,
                            "textAlign": "left",
                            "verticalAlign": "middle",
                        },
                        {
                            "text": "Phase A — B",
                            "isHeader": True,
                            "colSpan": 1,
                            "rowSpan": 1,
                            "rect": {"x": 500, "y": 100, "w": 400, "h": 80},
                            "color": "rgb(15, 23, 42)",
                            "opacity": 1.0,
                            "fontFamily": "Inter, sans-serif",
                            "fontSize": 24,
                            "fontWeight": 600,
                            "fontStyle": "normal",
                            "letterSpacingPx": 0.0,
                            "textAlign": "center",
                            "verticalAlign": "middle",
                        },
                    ],
                },
                {
                    "heightPx": 120,
                    "cells": [
                        {
                            "text": "……",
                            "isHeader": False,
                            "colSpan": 1,
                            "rowSpan": 1,
                            "rect": {"x": 100, "y": 180, "w": 400, "h": 120},
                            "color": "rgb(51, 65, 85)",
                            "opacity": 1.0,
                            "fontFamily": "Inter, sans-serif",
                            "fontSize": 20,
                            "fontWeight": 400,
                            "fontStyle": "normal",
                            "letterSpacingPx": 0.0,
                            "textAlign": "left",
                            "verticalAlign": "middle",
                        },
                        {
                            "text": "Normal",
                            "isHeader": False,
                            "colSpan": 1,
                            "rowSpan": 1,
                            "rect": {"x": 500, "y": 180, "w": 400, "h": 120},
                            "color": "rgb(51, 65, 85)",
                            "opacity": 1.0,
                            "fontFamily": "Inter, sans-serif",
                            "fontSize": 20,
                            "fontWeight": 400,
                            "fontStyle": "normal",
                            "letterSpacingPx": 0.0,
                            "textAlign": "left",
                            "verticalAlign": "middle",
                        },
                    ],
                },
            ],
        }

        tbl_shape = h2p._emit_table_item(slide, table_item, font_profile="windows")
        self.assertIsNotNone(tbl_shape)
        tbl = tbl_shape.table

        c00_runs = tbl.cell(0, 0).text_frame.paragraphs[0].runs
        self.assertEqual([r.text for r in c00_runs], ["Step 1", "……"])
        self.assertEqual(_run_typefaces(c00_runs[0]), ("Segoe UI", "Microsoft YaHei"))
        self.assertEqual(_run_typefaces(c00_runs[1]), ("Microsoft YaHei", "Microsoft YaHei"))
        for r in c00_runs:
            self.assertTrue(r.font.bold)
            self.assertTrue(r.font.italic)
            self.assertEqual(r.font.size, Pt(12.0))
            self.assertEqual(_run_alpha(r), 85000)
            self.assertEqual(r._r.get_or_add_rPr().get("spc"), "75")

        c01_runs = tbl.cell(0, 1).text_frame.paragraphs[0].runs
        self.assertEqual([r.text for r in c01_runs], ["Phase A ", "—", " B"])
        self.assertEqual(_run_typefaces(c01_runs[0]), ("Segoe UI", "Microsoft YaHei"))
        self.assertEqual(_run_typefaces(c01_runs[1]), ("Microsoft YaHei", "Microsoft YaHei"))
        self.assertEqual(_run_typefaces(c01_runs[2]), ("Segoe UI", "Microsoft YaHei"))

        c10_runs = tbl.cell(1, 0).text_frame.paragraphs[0].runs
        self.assertEqual([r.text for r in c10_runs], ["……"])
        self.assertEqual(_run_typefaces(c10_runs[0]), ("Microsoft YaHei", "Microsoft YaHei"))

        c11_runs = tbl.cell(1, 1).text_frame.paragraphs[0].runs
        self.assertEqual([r.text for r in c11_runs], ["Normal"])
        self.assertEqual(_run_typefaces(c11_runs[0]), ("Segoe UI", "Microsoft YaHei"))

    def test_coalesce_runs_preserves_distinct_underline_runs(self) -> None:
        base_style = {
            "fontFamily": "Inter, sans-serif",
            "fontSize": 24.0,
            "fontWeight": 400,
            "fontStyle": "normal",
            "color": "rgb(15, 23, 42)",
            "opacity": 1.0,
            "letterSpacingPx": 0.0,
        }
        runs = [
            {**base_style, "text": "Link", "underline": True},
            {**base_style, "text": " plain", "underline": False},
            {**base_style, "text": " tail"},
        ]
        merged = h2p._coalesce_runs(runs)
        self.assertEqual(len(merged), 2, msg=merged)
        self.assertEqual(merged[0]["text"], "Link")
        self.assertTrue(merged[0].get("underline"))
        self.assertEqual(merged[1]["text"], " plain tail")
        self.assertFalse(bool(merged[1].get("underline")))

        # Also verify end-to-end reflow paragraph preserves underline boundary
        prs = Presentation()
        prs.slide_width = h2p.SLIDE_W_EMU
        prs.slide_height = h2p.SLIDE_H_EMU
        slide = prs.slides.add_slide(prs.slide_layouts[6])
        box = h2p.add_native_textbox(
            slide,
            {
                "kind": "text",
                "align": "left",
                "blockWidth": 300.0,
                "lines": [
                    {
                        "x": 100,
                        "y": 100,
                        "w": 220,
                        "h": 32,
                        "runs": [{**base_style, "text": "Underlined", "underline": True}],
                    },
                    {
                        "x": 100,
                        "y": 136,
                        "w": 180,
                        "h": 32,
                        "joinFromPrev": "space",
                        "runs": [{**base_style, "text": "normal", "underline": False}],
                    },
                ],
            },
            font_profile="windows",
            wrap_mode="reflow",
        )
        p_runs = box.text_frame.paragraphs[0].runs
        self.assertEqual([r.text for r in p_runs], ["Underlined ", "normal"])
        self.assertTrue(p_runs[0].font.underline)
        self.assertNotEqual(p_runs[1].font.underline, True)


class TestIssue6RotatedText(unittest.TestCase):
    """#5a: Inverse-rotated local-axis line grouping + native box.rotation with 0° path untouched."""

    def test_rotated_minus_90_english_chinese_and_multiline_e2e_compile(self) -> None:
        with tempfile.TemporaryDirectory() as td_str:
            td = Path(td_str)
            html = """<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 1920px; height: 1080px; overflow: hidden; background: #FFFFFF; font-family: Arial, "PingFang SC", sans-serif; }
  .slide { position: relative; width: 1920px; height: 1080px; background: #FFFFFF; }
  .vert-en {
    position: absolute;
    left: 200px;
    top: 460px;
    font-size: 36px;
    font-weight: 700;
    color: #0F172A;
    white-space: nowrap;
    transform: rotate(-90deg);
    transform-origin: center center;
  }
  .vert-zh {
    position: absolute;
    left: 460px;
    top: 460px;
    font-size: 32px;
    font-weight: 700;
    color: #1D4ED8;
    white-space: nowrap;
    transform: rotate(-90deg);
    transform-origin: center center;
  }
  .vert-multi {
    position: absolute;
    left: 760px;
    top: 420px;
    font-size: 28px;
    line-height: 38px;
    color: #334155;
    transform: rotate(-90deg);
    transform-origin: center center;
  }
  .normal-0 {
    position: absolute;
    left: 1120px;
    top: 220px;
    font-size: 40px;
    color: #0F172A;
  }
</style>
</head>
<body>
  <section class="slide is-active" data-slide="1">
    <div class="vert-en">VERTICAL</div>
    <div class="vert-zh">竖排短标题</div>
    <div class="vert-multi">LINE ONE<br>LINE TWO</div>
    <div class="normal-0">Normal Horizontal Text</div>
  </section>
</body>
</html>
"""
            html_path = td / "rotated.html"
            html_path.write_text(html, encoding="utf-8")

            manifest = h2p.extract_manifest_from_html(html_path, block_external_network=True)
            h2p.validate_slide_manifest(manifest, check_sanity=True)

            text_items = [it for it in manifest["slides"][0]["items"] if it.get("kind") == "text"]
            by_text: dict[str, dict[str, Any]] = {}
            for it in text_items:
                joined = "\n".join("".join(r.get("text", "") for r in ln.get("runs", [])) for ln in it.get("lines", []))
                by_text[joined] = it

            self.assertIn("VERTICAL", by_text, msg=list(by_text.keys()))
            self.assertIn("竖排短标题", by_text, msg=list(by_text.keys()))
            self.assertIn("LINE ONE\nLINE TWO", by_text, msg=list(by_text.keys()))
            self.assertIn("Normal Horizontal Text", by_text, msg=list(by_text.keys()))

            # Verify local unrotated geometry & rotationDeg on rotated items
            v_en = by_text["VERTICAL"]
            self.assertEqual(len(v_en["lines"]), 1)
            self.assertAlmostEqual(v_en["rotationDeg"], -90.0, delta=0.5)
            self.assertGreater(v_en["lines"][0]["w"], v_en["lines"][0]["h"] * 2.0, msg=v_en["lines"][0])

            v_zh = by_text["竖排短标题"]
            self.assertEqual(len(v_zh["lines"]), 1)
            self.assertAlmostEqual(v_zh["rotationDeg"], -90.0, delta=0.5)
            self.assertGreater(v_zh["lines"][0]["w"], v_zh["lines"][0]["h"] * 2.0, msg=v_zh["lines"][0])

            v_multi = by_text["LINE ONE\nLINE TWO"]
            self.assertEqual(len(v_multi["lines"]), 2)
            self.assertAlmostEqual(v_multi["rotationDeg"], -90.0, delta=0.5)
            self.assertGreater(v_multi["lines"][1]["y"], v_multi["lines"][0]["y"] + 20.0)

            # 0° text must NOT emit rotationDeg
            norm = by_text["Normal Horizontal Text"]
            self.assertNotIn("rotationDeg", norm)

            # End-to-end compile to PPTX and inspect OOXML <a:xfrm rot="..."> & local dimensions
            out_pptx = td / "rotated.pptx"
            res = h2p.compile_html_to_pptx(html_path, out_pptx, do_audit=True, block_external_network=True)
            self.assertTrue(res["ok"], res)

            prs = Presentation(str(out_pptx))
            shapes_by_text: dict[str, Any] = {}
            for sh in prs.slides[0].shapes:
                if sh.has_text_frame and sh.text_frame.text.strip():
                    shapes_by_text[sh.text_frame.text.strip()] = sh

            self.assertIn("VERTICAL", shapes_by_text, msg=list(shapes_by_text.keys()))
            self.assertIn("竖排短标题", shapes_by_text, msg=list(shapes_by_text.keys()))
            self.assertIn("LINE ONE\nLINE TWO", shapes_by_text, msg=list(shapes_by_text.keys()))
            self.assertIn("Normal Horizontal Text", shapes_by_text, msg=list(shapes_by_text.keys()))

            sh_en = shapes_by_text["VERTICAL"]
            self.assertAlmostEqual(sh_en.rotation, 270.0, delta=0.5)
            xfrm_en = sh_en._element.spPr.find(qn("a:xfrm"))
            self.assertIsNotNone(xfrm_en)
            self.assertEqual(int(xfrm_en.get("rot")), 16_200_000)
            # Local unrotated dimensions: width (horizontal text length) > height (single line height)
            w_en_px = sh_en.width / h2p.EMU_PER_PX
            h_en_px = sh_en.height / h2p.EMU_PER_PX
            self.assertGreater(w_en_px, h_en_px * 2.0, msg=(w_en_px, h_en_px))

            sh_zh = shapes_by_text["竖排短标题"]
            self.assertAlmostEqual(sh_zh.rotation, 270.0, delta=0.5)
            self.assertGreater(sh_zh.width, sh_zh.height * 2)

            sh_multi = shapes_by_text["LINE ONE\nLINE TWO"]
            self.assertAlmostEqual(sh_multi.rotation, 270.0, delta=0.5)

            sh_norm = shapes_by_text["Normal Horizontal Text"]
            self.assertEqual(sh_norm.rotation, 0.0)
            xfrm_norm = sh_norm._element.spPr.find(qn("a:xfrm"))
            self.assertIsNone(xfrm_norm.get("rot"))

    def test_ancestor_and_oblique_rotation_preserve_order_and_anchor(self) -> None:
        with tempfile.TemporaryDirectory() as td_str:
            td = Path(td_str)
            html = """<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 1920px; height: 1080px; overflow: hidden; background: #FFFFFF; font-family: Arial, sans-serif; }
  .slide { position: relative; width: 1920px; height: 1080px; background: #FFFFFF; }
  .anc-rot {
    position: absolute;
    left: 260px;
    top: 420px;
    transform: rotate(-90deg);
  }
  .oblique {
    position: absolute;
    left: 840px;
    top: 440px;
    font-size: 32px;
    white-space: nowrap;
    transform: rotate(-45deg);
  }
</style>
</head>
<body>
  <section class="slide is-active" data-slide="1">
    <div class="anc-rot"><p style="font-size:30px;white-space:nowrap;">ANCESTOR</p></div>
    <div class="oblique">DIAGONAL</div>
  </section>
</body>
</html>
"""
            html_path = td / "oblique.html"
            html_path.write_text(html, encoding="utf-8")
            out_pptx = td / "oblique.pptx"
            res = h2p.compile_html_to_pptx(html_path, out_pptx, do_audit=True, block_external_network=True)
            self.assertTrue(res["ok"], res)

            prs = Presentation(str(out_pptx))
            shapes_by_text = {
                sh.text_frame.text.strip(): sh
                for sh in prs.slides[0].shapes
                if sh.has_text_frame and sh.text_frame.text.strip()
            }
            self.assertIn("ANCESTOR", shapes_by_text, msg=list(shapes_by_text.keys()))
            self.assertIn("DIAGONAL", shapes_by_text, msg=list(shapes_by_text.keys()))
            self.assertAlmostEqual(shapes_by_text["ANCESTOR"].rotation, 270.0, delta=0.5)
            self.assertAlmostEqual(shapes_by_text["DIAGONAL"].rotation, 315.0, delta=0.5)
            self.assertGreater(shapes_by_text["DIAGONAL"].width, shapes_by_text["DIAGONAL"].height * 2)

            # Verify anchor math for left-aligned rotated textbox via add_native_textbox directly
            prs2 = Presentation()
            prs2.slide_width = h2p.SLIDE_W_EMU
            prs2.slide_height = h2p.SLIDE_H_EMU
            s2 = prs2.slides.add_slide(prs2.slide_layouts[6])
            tb = h2p.add_native_textbox(
                s2,
                {
                    "kind": "text",
                    "align": "left",
                    "rotationDeg": -90.0,
                    "lines": [
                        {
                            "x": 450.0,
                            "y": 390.0,
                            "w": 100.0,
                            "h": 20.0,
                            "runs": [{"text": "VERTICAL", "fontSize": 20.0, "fontFamily": "Arial"}],
                        }
                    ],
                },
                font_profile="cross-platform",
            )
            self.assertAlmostEqual(tb.rotation, 270.0, delta=0.1)
            # After rotating around box center by -90deg, the local top-left (-w/2, -h/2)
            # must land at screen (cx0 - raw_h/2, cy0 + raw_w/2) = (490, 450)!
            box_cx = (tb.left + tb.width * 0.5) / h2p.EMU_PER_PX
            box_cy = (tb.top + tb.height * 0.5) / h2p.EMU_PER_PX
            hw = (tb.width * 0.5) / h2p.EMU_PER_PX
            hh = (tb.height * 0.5) / h2p.EMU_PER_PX
            theta = math.radians(-90.0)
            tl_x = box_cx + (-hw) * math.cos(theta) - (-hh) * math.sin(theta)
            tl_y = box_cy + (-hw) * math.sin(theta) + (-hh) * math.cos(theta)
            self.assertAlmostEqual(tl_x, 490.0, delta=0.5)
            self.assertAlmostEqual(tl_y, 450.0, delta=0.5)

    def test_validate_slide_manifest_rotation_deg_and_is_svg(self) -> None:
        def _base_manifest(*, text_extra: dict[str, Any] | None = None, img_extra: dict[str, Any] | None = None) -> dict[str, Any]:
            txt_item: dict[str, Any] = {
                "kind": "text",
                "align": "left",
                "lines": [
                    {
                        "x": 100,
                        "y": 100,
                        "w": 200,
                        "h": 40,
                        "runs": [{"text": "Hello", "fontSize": 24}],
                    }
                ],
            }
            if text_extra:
                txt_item.update(text_extra)
            img_item: dict[str, Any] = {
                "kind": "img",
                "src": "assets/icon.svg",
                "rect": {"x": 300, "y": 100, "w": 100, "h": 100},
                "needsCapture": True,
                "captureId": "h2p-1-1",
            }
            if img_extra:
                img_item.update(img_extra)
            return {
                "manifest_version": 1,
                "canvas": {"width": 1920, "height": 1080},
                "slides": [{"slideIdx": 1, "items": [txt_item, img_item], "captureRequests": []}],
            }

        h2p.validate_slide_manifest(_base_manifest(text_extra={"rotationDeg": -90}, img_extra={"isSvg": True}))
        h2p.validate_slide_manifest(_base_manifest(text_extra={"rotationDeg": 45.5}, img_extra={"isSvg": False}))

        for bad_rot in ("90", True, float("nan"), float("inf")):
            with self.assertRaises(ValueError):
                h2p.validate_slide_manifest(_base_manifest(text_extra={"rotationDeg": bad_rot}))

        for bad_svg in ("true", 1, []):
            with self.assertRaises(ValueError):
                h2p.validate_slide_manifest(_base_manifest(img_extra={"isSvg": bad_svg}))

    def test_validate_slide_manifest_sanity_uses_rotated_screen_aabb(self) -> None:
        # 1080x1920 portrait canvas with a long 1551px -90deg vertical sidebar label centered at (60, 960).
        # Its unrotated local x is -715.735 (< -canvas_w * 0.5 = -540), but its rotated screen AABB is
        # [40..80] x [184.265..1735.735], completely inside the 1080x1920 canvas!
        portrait_ok = {
            "manifest_version": 1,
            "canvas": {"width": 1080, "height": 1920},
            "slides": [
                {
                    "slideIdx": 1,
                    "hasVisibleText": True,
                    "items": [
                        {
                            "kind": "text",
                            "align": "left",
                            "rotationDeg": -90.0,
                            "lines": [
                                {
                                    "x": -715.735,
                                    "y": 940.0,
                                    "w": 1551.47,
                                    "h": 40.0,
                                    "runs": [{"text": "PORTRAIT VERTICAL SIDEBAR TITLE", "fontSize": 32}],
                                }
                            ],
                        }
                    ],
                    "captureRequests": [],
                }
            ],
        }
        h2p.validate_slide_manifest(portrait_ok, check_sanity=True)

        # Truly off-canvas rotated text (screen AABB entirely left of x=0) must still fail sanity check
        portrait_offscreen = {
            "manifest_version": 1,
            "canvas": {"width": 1080, "height": 1920},
            "slides": [
                {
                    "slideIdx": 1,
                    "hasVisibleText": True,
                    "items": [
                        {
                            "kind": "text",
                            "align": "left",
                            "rotationDeg": -90.0,
                            "lines": [
                                {
                                    "x": -900.0,
                                    "y": 940.0,
                                    "w": 200.0,
                                    "h": 40.0,
                                    "runs": [{"text": "OFFSCREEN", "fontSize": 32}],
                                }
                            ],
                        }
                    ],
                    "captureRequests": [],
                }
            ],
        }
        with self.assertRaises(ValueError):
            h2p.validate_slide_manifest(portrait_offscreen, check_sanity=True)


if __name__ == "__main__":
    unittest.main()
