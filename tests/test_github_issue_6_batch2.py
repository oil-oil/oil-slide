"""Regression tests for GitHub Issue #6 Batch 2:
- #1 Deterministic cross-platform centered single-line width + wrap="square"
- #2 Flex/Grid centering, inline text flex merge, segmented nav-bar tabs & negative guards
- #3 MSO_ANCHOR.MIDDLE & font_profile-scoped baseline calibration (windows / macos / cross-platform)
- #5 Horizontal sibling padding collision clamping (non-mutating) + manifest container validation
"""
from __future__ import annotations

import base64
import copy
import io
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from PIL import Image
from pptx import Presentation
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml.ns import qn

REPO_ROOT = Path(__file__).resolve().parents[1]
SCRIPTS_DIR = REPO_ROOT / "oil-slide" / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import html_to_pptx as h2p


def _make_run(txt: str, fs: float = 24.0, fw: int = 400, ff: str = "'Inter', sans-serif") -> dict:
    return {
        "text": txt,
        "fontFamily": ff,
        "fontSize": fs,
        "fontWeight": fw,
        "fontStyle": "normal",
        "color": "rgb(15, 23, 42)",
        "opacity": 1.0,
        "letterSpacingPx": 0.0,
    }


class TestIssue6Batch2WidthAndProfiles(unittest.TestCase):
    """Issue #6 (#1 & #3): Deterministic no-TTF width floor, wrap="square", profile-scoped baseline."""

    def test_deterministic_width_floor_without_local_ttf_and_upper_bound_reinforcement(self) -> None:
        runs = [_make_run("DataLake Tracking 中文标签", fs=22.0, fw=700)]
        floor_w = h2p._estimate_deterministic_line_width_px(runs)
        self.assertGreater(floor_w, 200.0)

        # Simulate Linux/macOS environment with zero local TTF files
        with patch.object(h2p, "_get_pil_font", return_value=None):
            self.assertEqual(h2p._measure_ttf_line_width_px(runs, font_profile="cross-platform"), 0.0)
            self.assertEqual(h2p._measure_safe_line_width_px(runs, font_profile="cross-platform"), floor_w)

        # Local TTF can only reinforce upward, NEVER shrink below deterministic floor
        with patch.object(h2p, "_measure_ttf_line_width_px", return_value=floor_w * 0.7):
            self.assertEqual(h2p._measure_safe_line_width_px(runs, font_profile="windows"), floor_w)
        with patch.object(h2p, "_measure_ttf_line_width_px", return_value=floor_w * 1.15):
            self.assertAlmostEqual(
                h2p._measure_safe_line_width_px(runs, font_profile="windows"),
                floor_w * 1.15,
                places=3,
            )

    def test_font_profile_scoped_vertical_calibration_and_symmetric_middle_anchor(self) -> None:
        def _build_box(tb: dict, profile: str):
            prs = Presentation()
            prs.slide_width = h2p.SLIDE_W_EMU
            prs.slide_height = h2p.SLIDE_H_EMU
            slide = prs.slides.add_slide(prs.slide_layouts[6])
            return h2p.add_native_textbox(slide, tb, canvas_w=1920.0, font_profile=profile, wrap_mode="reflow")

        # 1) Single-line centered pill with descender ('Tracking'):
        #    cross-platform & macos MUST be strictly neutral (box center == container center),
        #    while windows applies descender optical lift (< 0).
        pill_tb = {
            "align": "center",
            "container": {
                "rect": {"x": 100.0, "y": 200.0, "w": 180.0, "h": 48.0},
                "singleInPill": True,
                "inSegmentedBar": False,
                "vertCentered": True,
            },
            "lines": [{"x": 140.0, "y": 211.0, "w": 100.0, "h": 26.0, "runs": [_make_run("Tracking", fs=22.0, fw=700)]}],
        }
        cont_cy = 200.0 + 24.0
        for neutral_prof in ("cross-platform", "macos"):
            bx = _build_box(pill_tb, neutral_prof)
            self.assertEqual(bx.text_frame.vertical_anchor, MSO_ANCHOR.MIDDLE)
            self.assertTrue(bx.text_frame.word_wrap)
            box_cy = (bx.top + bx.height * 0.5) / h2p.EMU_PER_PX
            self.assertAlmostEqual(box_cy, cont_cy, delta=0.05, msg=f"{neutral_prof} should be neutral")

        bx_win = _build_box(pill_tb, "windows")
        self.assertEqual(bx_win.text_frame.vertical_anchor, MSO_ANCHOR.MIDDLE)
        win_cy = (bx_win.top + bx_win.height * 0.5) / h2p.EMU_PER_PX
        self.assertLess(win_cy, cont_cy - 1.0)

        # 2) Standalone single-line text: symmetric MIDDLE expansion on cross-platform & macos
        single_tb = {
            "align": "left",
            "lines": [{"x": 120.0, "y": 300.0, "w": 220.0, "h": 30.0, "runs": [_make_run("Headline", fs=28.0)]}],
        }
        for neutral_prof in ("cross-platform", "macos"):
            bx = _build_box(single_tb, neutral_prof)
            self.assertEqual(bx.text_frame.vertical_anchor, MSO_ANCHOR.MIDDLE)
            self.assertFalse(bx.text_frame.word_wrap)
            box_cy = (bx.top + bx.height * 0.5) / h2p.EMU_PER_PX
            self.assertAlmostEqual(box_cy, 315.0, delta=0.05)

        # 3) Multi-line >=64px display title: Keynote -4% y_nudge applies ONLY to macos, NOT windows/cross-platform
        big_multi_tb = {
            "align": "left",
            "lines": [
                {"x": 100.0, "y": 100.0, "w": 600.0, "h": 80.0, "runs": [_make_run("Big Line 1", fs=72.0, fw=800)]},
                {"x": 100.0, "y": 184.0, "w": 520.0, "h": 80.0, "joinFromPrev": "hard", "runs": [_make_run("Big Line 2", fs=72.0, fw=800)]},
            ],
        }
        bx_mac = _build_box(big_multi_tb, "macos")
        bx_cp = _build_box(big_multi_tb, "cross-platform")
        bx_w = _build_box(big_multi_tb, "windows")
        self.assertEqual(bx_mac.text_frame.vertical_anchor, MSO_ANCHOR.TOP)
        self.assertAlmostEqual(bx_mac.top / h2p.EMU_PER_PX, 100.0 - 72.0 * 0.04, delta=0.2)
        self.assertAlmostEqual(bx_cp.top / h2p.EMU_PER_PX, 100.0, delta=0.2)
        self.assertAlmostEqual(bx_w.top / h2p.EMU_PER_PX, 100.0, delta=0.2)

    def test_offslide_centered_and_exact_mode_preserved(self) -> None:
        prs = Presentation()
        prs.slide_width = h2p.SLIDE_W_EMU
        prs.slide_height = h2p.SLIDE_H_EMU
        slide = prs.slides.add_slide(prs.slide_layouts[6])

        off_single = {
            "align": "center",
            "lines": [{"x": -60.0, "y": 180.0, "w": 140.0, "h": 28.0, "runs": [_make_run("OffCenter", fs=22.0)]}],
        }
        bx = h2p.add_native_textbox(slide, off_single, canvas_w=1920.0, font_profile="cross-platform", wrap_mode="exact")
        center_px = (bx.left + bx.width * 0.5) / h2p.EMU_PER_PX
        self.assertAlmostEqual(center_px, 10.0, delta=0.5)
        self.assertTrue(bx.text_frame.word_wrap)

        # Multi-line centered in exact mode preserves 2 separate paragraphs AND sets wrap="square"
        exact_centered = {
            "align": "center",
            "lines": [
                {"x": 400.0, "y": 400.0, "w": 200.0, "h": 28.0, "runs": [_make_run("First Line", fs=22.0)]},
                {"x": 410.0, "y": 434.0, "w": 180.0, "h": 28.0, "joinFromPrev": "space", "runs": [_make_run("Second Line", fs=22.0)]},
            ],
        }
        bx2 = h2p.add_native_textbox(slide, exact_centered, canvas_w=1920.0, font_profile="cross-platform", wrap_mode="exact")
        self.assertEqual(len(bx2.text_frame.paragraphs), 2)
        self.assertTrue(bx2.text_frame.word_wrap)


class TestIssue6Batch2FlexTabsSiblingsAndManifest(unittest.TestCase):
    """Issue #6 (#2 & #5): Flex/Grid centering, segmented tabs, negative guards, sibling clamp, manifest schema."""

    def test_flex_grid_segmented_tabs_and_negative_guards_in_real_chromium(self) -> None:
        buf = io.BytesIO()
        Image.new("RGB", (32, 32), (37, 99, 235)).save(buf, format="PNG")
        dot_uri = "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")

        html_doc = f"""<!doctype html>
<html><head><meta charset="utf-8"><style>
* {{ box-sizing: border-box; margin: 0; padding: 0; }}
html, body {{ width: 1920px; height: 1080px; background: #F8FAFC; font-family: Arial, 'Microsoft YaHei', sans-serif; color: #0F172A; }}
.slide {{ position: relative; width: 1920px; height: 1080px; background: #F8FAFC; }}
nav.bar {{ position: absolute; left: 80px; top: 60px; height: 48px; display: inline-flex; align-items: center; gap: 6px; padding: 4px; background: #FFF; border: 1px solid #CBD5E1; border-radius: 24px; }}
nav.bar .t {{ height: 38px; padding: 0 20px; display: inline-flex; align-items: center; justify-content: center; gap: 6px; font-size: 18px; color: #475569; border-radius: 19px; }}
nav.bar .t.on {{ background: #1E293B; color: #FFF; font-weight: 700; }}
.flex-col-card {{ position: absolute; left: 80px; top: 160px; width: 240px; height: 90px; background: #E2E8F0; display: flex; flex-direction: column; align-items: center; justify-content: center; font-size: 20px; }}
.grid-card {{ position: absolute; left: 360px; top: 160px; width: 240px; height: 90px; background: #E2E8F0; display: grid; place-items: center; font-size: 20px; }}
/* Negative guard 1: justify-content: space-between MUST NOT merge spans or center them */
.space-between-row {{ position: absolute; left: 80px; top: 300px; width: 420px; height: 48px; padding: 0 16px; background: #FFF; border: 1px solid #CBD5E1; display: flex; align-items: center; justify-content: space-between; font-size: 20px; }}
/* Negative guard 2: margin-left: auto pushed badge MUST NOT merge */
.auto-push-row {{ position: absolute; left: 80px; top: 380px; width: 420px; height: 48px; padding: 0 16px; background: #FFF; border: 1px solid #CBD5E1; display: flex; align-items: center; font-size: 20px; }}
.auto-push-row .right-val {{ margin-left: auto; font-weight: 700; }}
/* Negative guard 3: pill with icon + text (hasMediaChild) MUST NOT promote text to singleInPill center */
.media-pill {{ position: absolute; left: 80px; top: 460px; width: 260px; height: 52px; padding: 0 16px; background: #FFF; border: 1px solid #CBD5E1; display: flex; align-items: center; gap: 12px; font-size: 20px; }}
.media-pill img {{ width: 24px; height: 24px; }}
/* Horizontal tight siblings for collision clamping */
.sib-left {{ position: absolute; left: 80px; top: 560px; font-size: 26px; font-weight: 700; }}
.sib-right {{ position: absolute; left: 196px; top: 560px; font-size: 26px; color: #2563EB; }}
/* RTL pill MUST preserve right align */
.rtl-pill {{ position: absolute; left: 80px; top: 640px; width: 260px; height: 48px; padding: 0 16px; background: #FFF; border: 1px solid #CBD5E1; direction: rtl; text-align: start; display: flex; align-items: center; font-size: 20px; }}
/* PR #9 rotated text coexistence check */
.rot-label {{ position: absolute; left: 720px; top: 260px; font-size: 22px; font-weight: 700; transform: rotate(-90deg); }}
</style></head>
<body>
<section class="slide is-active" data-slide="1">
  <nav class="bar">
    <div class="t on"><span>01</span><span>数据集成</span></div>
    <div class="t"><span>02</span><span>数据存储</span></div>
    <div class="t"><span>03</span><span>数据治理</span></div>
    <div class="t"><span>04</span><span>智能问数</span></div>
  </nav>
  <div class="flex-col-card"><span>ColCenter</span></div>
  <div class="grid-card"><span>GridCenter</span></div>
  <div class="space-between-row"><span>LeftKey</span><span>RightVal</span></div>
  <div class="auto-push-row"><span>PushKey</span><span class="right-val">99.5%</span></div>
  <div class="media-pill"><img src="{dot_uri}" /><span>IconLabel</span></div>
  <div class="sib-left">左侧指标</div>
  <div class="sib-right">紧邻数值 99.8%</div>
  <div class="rtl-pill">مرحبا</div>
  <div class="rot-label">AXIS</div>
</section>
</body></html>"""

        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            html_path = root / "index.html"
            out_pptx = root / "batch2.pptx"
            html_path.write_text(html_doc, encoding="utf-8")

            manifest = h2p.extract_manifest_from_html(html_path)
            h2p.validate_slide_manifest(manifest, check_sanity=True)

            res = h2p.compile_html_to_pptx(html_path, out_pptx, do_audit=True, font_profile="cross-platform")
            self.assertTrue(res["ok"], msg=res)
            self.assertEqual(res["audit"]["alignment_warnings"], [], msg=res["audit"])

            prs = Presentation(str(out_pptx))
            tbs = [sh for sh in prs.slides[0].shapes if sh.has_text_frame and sh.text_frame.text.strip()]

            def _find(sub: str):
                for sh in tbs:
                    if sub in sh.text_frame.text:
                        return sh
                self.fail(f"{sub!r} not found in {[s.text_frame.text for s in tbs]}")

            # 1) All 4 segmented tabs merged with space, centered, wrap="square", level vertical centers
            tab_cys = []
            for lbl in ("01 数据集成", "02 数据存储", "03 数据治理", "04 智能问数"):
                sh = _find(lbl)
                self.assertEqual(sh.text_frame.paragraphs[0].alignment, PP_ALIGN.CENTER)
                self.assertEqual(sh.text_frame.vertical_anchor, MSO_ANCHOR.MIDDLE)
                self.assertTrue(sh.text_frame.word_wrap)
                tab_cys.append((sh.top + sh.height * 0.5) / h2p.EMU_PER_PX)
            self.assertLessEqual(max(tab_cys) - min(tab_cys), 0.5, msg=f"Tab stair-step detected: {tab_cys}")

            # 2) Column flex & Grid centering
            for lbl in ("ColCenter", "GridCenter"):
                sh = _find(lbl)
                self.assertEqual(sh.text_frame.paragraphs[0].alignment, PP_ALIGN.CENTER)
                self.assertTrue(sh.text_frame.word_wrap)

            # 3) Negative guard 1: space-between stays 2 separate non-centered blocks
            lk = _find("LeftKey")
            rv = _find("RightVal")
            self.assertIsNot(lk, rv)
            self.assertNotIn("RightVal", lk.text_frame.text)
            self.assertEqual(lk.text_frame.paragraphs[0].alignment, PP_ALIGN.LEFT)

            # 4) Negative guard 2: margin-left:auto stays 2 separate blocks
            pk = _find("PushKey")
            pv = _find("99.5%")
            self.assertIsNot(pk, pv)
            self.assertNotIn("99.5%", pk.text_frame.text)

            # 5) Negative guard 3: icon + text pill stays LEFT-aligned
            il = _find("IconLabel")
            self.assertEqual(il.text_frame.paragraphs[0].alignment, PP_ALIGN.LEFT)

            # 6) Tight horizontal siblings do NOT collide
            sl = _find("左侧指标")
            sr = _find("紧邻数值")
            sl_right_px = (sl.left + sl.width) / h2p.EMU_PER_PX
            sr_left_px = sr.left / h2p.EMU_PER_PX
            self.assertLessEqual(sl_right_px, sr_left_px + 0.5, msg=f"Sibling overlap: {sl_right_px} > {sr_left_px}")

            # 7) RTL pill preserves RIGHT alignment
            rtl_sh = _find("مرحبا")
            self.assertEqual(rtl_sh.text_frame.paragraphs[0].alignment, PP_ALIGN.RIGHT)

            # 8) PR #9 rotated text unaffected
            rot_sh = _find("AXIS")
            self.assertAlmostEqual(rot_sh.rotation % 360.0, 270.0, delta=1.0)

    def test_sibling_pad_computation_does_not_mutate_manifest_and_validates_container(self) -> None:
        items = [
            {
                "kind": "text",
                "align": "left",
                "lines": [{"x": 100.0, "y": 200.0, "w": 90.0, "h": 28.0, "runs": [_make_run("Label", fs=24.0)]}],
            },
            {
                "kind": "text",
                "align": "left",
                "lines": [{"x": 198.0, "y": 200.0, "w": 110.0, "h": 28.0, "runs": [_make_run("Value", fs=24.0)]}],
            },
        ]
        snap = copy.deepcopy(items)
        pads = h2p._compute_horizontal_sibling_pads(items, font_profile="cross-platform")
        self.assertEqual(items, snap)  # zero in-place mutation
        _, pad_r_left = pads[id(items[0])]
        pad_l_right, _ = pads[id(items[1])]
        self.assertLess(pad_r_left, 10.0)
        self.assertLess(pad_l_right, 10.0)

        # Manifest validator accepts valid container & rejects malformed container
        def _mk(container_val):
            return {
                "manifest_version": 1,
                "canvas": {"width": 1920, "height": 1080},
                "slides": [
                    {
                        "slideIdx": 1,
                        "items": [
                            {
                                "kind": "text",
                                "align": "center",
                                "container": container_val,
                                "lines": [{"x": 100, "y": 100, "w": 80, "h": 26, "runs": [{"text": "OK"}]}],
                            }
                        ],
                    }
                ],
            }

        h2p.validate_slide_manifest(
            _mk({"rect": {"x": 80, "y": 90, "w": 120, "h": 46}, "singleInPill": True, "inSegmentedBar": False, "vertCentered": True})
        )
        for bad in (
            "not-a-dict",
            {"rect": {"x": 80, "y": 90, "w": 0, "h": 46}},
            {"rect": {"x": 80, "y": 90, "w": 120, "h": 46}, "singleInPill": "yes"},
        ):
            with self.assertRaises(ValueError):
                h2p.validate_slide_manifest(_mk(bad))


if __name__ == "__main__":
    unittest.main()
