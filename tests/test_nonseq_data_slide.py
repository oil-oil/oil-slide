#!/usr/bin/env python3
"""Regression tests for ISS-042: non-sequential data-slide numbering in HTML -> PPTX and verify_deck."""
from __future__ import annotations

import re
import sys
import tempfile
import unittest
from pathlib import Path

from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE

REPO_ROOT = Path(__file__).resolve().parent.parent
SCRIPTS_DIR = REPO_ROOT / "oil-slide" / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import html_to_pptx as h2p  # noqa: E402
import verify_deck as vd  # noqa: E402


def _build_deck_shell_style_html(
    slide_numbers: list[int],
    *,
    with_legacy_prefix: bool = False,
    with_header_and_counter: bool = False,
    per_slide_extra_html: dict[int, str] | None = None,
) -> str:
    total = len(slide_numbers)
    extras = per_slide_extra_html or {}
    sections: list[str] = []
    for idx, ds in enumerate(slide_numbers, start=1):
        cls = "slide is-active" if idx == 1 else "slide"
        header = (
            f'<header class="slide-header" style="position:absolute;left:80px;top:36px;width:1760px;height:44px;'
            f'display:flex;justify-content:space-between;font-size:20px;color:#475569;">'
            f"<span>Deck Header</span>"
            f'<span class="page-num">{idx:02d} / {total:02d}</span>'
            f"</header>"
            if with_header_and_counter
            else ""
        )
        sections.append(
            f'<section class="{cls}" data-slide="{ds}" data-bg="#F7F8FA">'
            f"{header}"
            f'<h1 style="position:absolute;left:96px;top:140px;font-size:56px;color:#0F172A;font-family:Arial,sans-serif;">'
            f"Marker DS-{ds}</h1>"
            f'<p style="position:absolute;left:96px;top:260px;font-size:28px;color:#334155;font-family:Arial,sans-serif;">'
            f"Slide Body {ds} Position {idx}</p>"
            f"{extras.get(ds, '')}"
            f"</section>"
        )
    legacy = (
        '<div class="legacy" style="display:none">Legacy prefix interference</div>\n'
        if with_legacy_prefix
        else ""
    )
    return (
        "<!doctype html><html lang='en'><head><meta charset='utf-8'>"
        "<title>Non-Sequential Data-Slide Deck</title>"
        "<style>"
        "*{box-sizing:border-box;margin:0;padding:0;}"
        "html,body{width:1920px;height:1080px;overflow:hidden;background:#F7F8FA;}"
        ".deck-stage{position:relative;width:1920px;height:1080px;overflow:hidden;}"
        ".slide{display:none;position:absolute;inset:0;width:1920px;height:1080px;background:#F7F8FA;}"
        ".slide.is-active{display:block;}"
        "</style></head><body>"
        f"{legacy}"
        '<main class="deck-viewport"><div class="deck-stage" id="deck-stage">'
        + "\n".join(sections)
        + "</div></main>"
        "<script>"
        "(function(){"
        "const stage=document.getElementById('deck-stage');"
        "const slides=Array.from(stage.querySelectorAll('.slide'));"
        "const p=new URLSearchParams(window.location.search).get('slide');"
        "let idx=0;"
        "if(p!==null){const n=parseInt(p,10);if(!Number.isNaN(n)&&n>=1&&n<=slides.length)idx=n-1;}"
        "slides.forEach((el,i)=>{el.classList.toggle('is-active',i===idx);});"
        "})();"
        "</script></body></html>"
    )


def _slide_text(slide) -> str:
    return "\n".join(
        sh.text_frame.text.strip()
        for sh in slide.shapes
        if getattr(sh, "has_text_frame", False) and sh.text_frame.text.strip()
    )


class TestNonSeqDataSlide(unittest.TestCase):
    def _assert_pptx_matches_order(self, pptx_path: Path, expected_ds: list[int]) -> None:
        prs = Presentation(str(pptx_path))
        self.assertEqual(len(prs.slides), len(expected_ds))
        seen_markers: list[int] = []
        for pos, (sl, ds) in enumerate(zip(prs.slides, expected_ds), start=1):
            txt = _slide_text(sl)
            self.assertIn(f"Marker DS-{ds}", txt, f"Slide {pos} missing Marker DS-{ds}: {txt!r}")
            self.assertIn(f"Slide Body {ds} Position {pos}", txt, f"Slide {pos} body mismatch: {txt!r}")
            found = [int(m) for m in re.findall(r"Marker DS-(\d+)", txt)]
            self.assertEqual(found, [ds], f"Slide {pos} had unexpected/duplicate markers: {found!r}")
            seen_markers.extend(found)
        self.assertEqual(seen_markers, expected_ds)

    def test_scenario_a_deleted_prefix_data_slide_5_to_14_with_legacy_node(self) -> None:
        expected_ds = list(range(5, 15))
        with tempfile.TemporaryDirectory() as td_str:
            td = Path(td_str)
            html_path = td / "index.html"
            out_pptx = td / "out.pptx"
            html_path.write_text(
                _build_deck_shell_style_html(expected_ds, with_legacy_prefix=True),
                encoding="utf-8",
            )
            res = h2p.compile_html_to_pptx(html_path, out_pptx, do_audit=True, block_external_network=True)
            self.assertTrue(res["ok"], res)
            self.assertEqual(res["audit"]["issues"], [])
            self.assertEqual(res["slide_count"], 10)
            self._assert_pptx_matches_order(out_pptx, expected_ds)

    def test_scenario_b_middle_gap_data_slide_1_2_4_5(self) -> None:
        expected_ds = [1, 2, 4, 5]
        with tempfile.TemporaryDirectory() as td_str:
            td = Path(td_str)
            html_path = td / "index.html"
            out_pptx = td / "out.pptx"
            html_path.write_text(_build_deck_shell_style_html(expected_ds), encoding="utf-8")
            res = h2p.compile_html_to_pptx(html_path, out_pptx, do_audit=True, block_external_network=True)
            self.assertTrue(res["ok"], res)
            self.assertEqual(res["audit"]["issues"], [])
            self.assertEqual(res["slide_count"], 4)
            self._assert_pptx_matches_order(out_pptx, expected_ds)

    def test_scenario_c_sequential_control_1_to_4_equivalent(self) -> None:
        expected_ds = [1, 2, 3, 4]
        with tempfile.TemporaryDirectory() as td_str:
            td = Path(td_str)
            html_path = td / "index.html"
            out_pptx = td / "out.pptx"
            html_path.write_text(_build_deck_shell_style_html(expected_ds), encoding="utf-8")
            manifest = h2p.extract_manifest_from_html(html_path, block_external_network=True)
            h2p.validate_slide_manifest(manifest, check_sanity=True)
            self.assertEqual(len(manifest["slides"]), 4)
            res = h2p.compile_html_to_pptx(html_path, out_pptx, do_audit=True, block_external_network=True)
            self.assertTrue(res["ok"], res)
            self.assertEqual(res["audit"]["issues"], [])
            self._assert_pptx_matches_order(out_pptx, expected_ds)

    def test_scenario_d1_d2_static_html_without_active_switching(self) -> None:
        expected_ds = [5, 6, 7]
        for first_has_active in (False, True):
            with tempfile.TemporaryDirectory() as td_str:
                td = Path(td_str)
                html_path = td / "static.html"
                out_pptx = td / "static.pptx"
                sections = []
                for pos, ds in enumerate(expected_ds, start=1):
                    cls = "slide is-active" if (first_has_active and pos == 1) else "slide"
                    sections.append(
                        f'<section class="{cls}" data-slide="{ds}" style="position:relative;width:1920px;height:1080px;background:#F7F8FA;">'
                        f'<h1 style="position:absolute;left:96px;top:140px;font-size:56px;color:#0F172A;font-family:Arial,sans-serif;">'
                        f"Marker DS-{ds}</h1>"
                        f'<p style="position:absolute;left:96px;top:260px;font-size:28px;color:#334155;font-family:Arial,sans-serif;">'
                        f"Slide Body {ds} Position {pos}</p>"
                        f"</section>"
                    )
                html_path.write_text(
                    "<!doctype html><html><head><meta charset='utf-8'>"
                    "<style>html,body{margin:0;padding:0;width:1920px;background:#F7F8FA;}.slide{display:block;}</style>"
                    "</head><body>" + "\n".join(sections) + "</body></html>",
                    encoding="utf-8",
                )
                res = h2p.compile_html_to_pptx(html_path, out_pptx, do_audit=True, block_external_network=True)
                self.assertTrue(res["ok"], res)
                self.assertEqual(res["audit"]["issues"], [])
                self._assert_pptx_matches_order(out_pptx, expected_ds)

    def test_scenario_d3_verify_deck_nonseq_data_slide(self) -> None:
        expected_ds = [5, 6, 7, 8]
        with tempfile.TemporaryDirectory() as td_str:
            td = Path(td_str)
            html_path = td / "index.html"
            shot_dir = td / "shots"
            html_path.write_text(
                _build_deck_shell_style_html(expected_ds, with_header_and_counter=True),
                encoding="utf-8",
            )
            for pos, ds in enumerate(expected_ds, start=1):
                segs = vd.extract_html_slide_text_segments(html_path, pos)
                joined = " ".join(segs)
                self.assertIn(f"Marker DS-{ds}", joined)
                self.assertIn(f"{pos:02d} / 04", joined)

            cap = vd.capture_html_slides(html_path, len(expected_ds), shot_dir)
            slides = cap["slides"]
            self.assertEqual(len(slides), 4)
            for pos, (entry, ds) in enumerate(zip(slides, expected_ds), start=1):
                m = entry["metrics"]
                self.assertIsNotNone(m["headerRect"], f"Slide {pos} missing headerRect")
                self.assertIsNotNone(m["pageNumRect"], f"Slide {pos} missing pageNumRect")
                self.assertEqual(m["pageNumRect"]["text"], f"{pos:02d} / 04")
                tb_texts = " ".join(tb["text"] for tb in m["visibleTextBoxes"])
                self.assertIn(f"Marker DS-{ds}", tb_texts)

    def test_scenario_d4_element_isolation_svg_and_raster_fallback_nonseq(self) -> None:
        expected_ds = [3, 4, 6]
        with tempfile.TemporaryDirectory() as td_str:
            td = Path(td_str)
            assets = td / "assets"
            assets.mkdir(parents=True, exist_ok=True)
            (assets / "badge.svg").write_text(
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">'
                '<rect width="120" height="120" rx="24" fill="#2563EB"/>'
                '<circle cx="60" cy="60" r="30" fill="#FFFFFF"/></svg>',
                encoding="utf-8",
            )
            extras = {
                6: (
                    '<img src="assets/badge.svg" style="position:absolute;left:96px;top:400px;width:120px;height:120px;" />'
                    '<div style="position:absolute;left:320px;top:400px;width:160px;height:100px;'
                    'background:#3A83EF;border-radius:12px;transform:rotate(12deg);"></div>'
                )
            }
            html_path = td / "index.html"
            out_pptx = td / "iso.pptx"
            html_path.write_text(
                _build_deck_shell_style_html(expected_ds, per_slide_extra_html=extras),
                encoding="utf-8",
            )
            res = h2p.compile_html_to_pptx(html_path, out_pptx, do_audit=True, block_external_network=True)
            self.assertTrue(res["ok"], res)
            self.assertEqual(res["audit"]["issues"], [])
            self._assert_pptx_matches_order(out_pptx, expected_ds)

            prs = Presentation(str(out_pptx))
            slide3_pics = [sh for sh in prs.slides[2].shapes if sh.shape_type == MSO_SHAPE_TYPE.PICTURE]
            self.assertEqual(len(slide3_pics), 2, f"Expected 2 captured pictures (SVG + rotated box) on slide 3, got {len(slide3_pics)}")


if __name__ == "__main__":
    unittest.main()
