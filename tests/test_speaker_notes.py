#!/usr/bin/env python3
"""Unit & end-to-end tests for PPTX speaker notes parsing and native notes_slide writing."""
from __future__ import annotations

import json
import subprocess
import sys
import tempfile
import unittest
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

from pptx import Presentation

REPO_ROOT = Path(__file__).resolve().parent.parent
SCRIPTS_DIR = REPO_ROOT / "oil-slide" / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import html_to_pptx  # noqa: E402


def _minimal_manifest(slide_count: int = 3) -> dict:
    slides = []
    for i in range(1, slide_count + 1):
        slides.append(
            {
                "slideIdx": i,
                "backgroundColor": "#F7F8FA",
                "hasBackgroundImage": False,
                "backgroundImageCss": "",
                "motionPreset": "none",
                "transition": "none",
                "items": [
                    {
                        "kind": "text",
                        "rect": {"x": 120, "y": 100, "w": 1200, "h": 120},
                        "lines": [
                            {
                                "text": f"Slide {i} Title",
                                "x": 120,
                                "y": 100,
                                "w": 1200,
                                "h": 96,
                                "align": "left",
                                "runs": [
                                    {
                                        "text": f"Slide {i} Title",
                                        "fontFamily": "Arial",
                                        "fontSize": 64,
                                        "fontWeight": 700,
                                        "fontStyle": "normal",
                                        "color": "#14171F",
                                    }
                                ],
                            }
                        ],
                    }
                ],
            }
        )
    return {
        "manifest_version": 1,
        "title": "Speaker Notes Test Deck",
        "canvas": {"width": 1920, "height": 1080},
        "slides": slides,
    }


def _minimal_html_deck(slide_count: int = 3) -> str:
    sections = []
    for i in range(1, slide_count + 1):
        cls = "slide is-active" if i == 1 else "slide"
        sections.append(
            f'<section class="{cls}" data-slide="{i}" data-bg="#F7F8FA">'
            f'<h1 style="position:absolute;left:120px;top:120px;font-size:64px;color:#14171F;font-family:sans-serif;">'
            f"Slide {i} Headline</h1></section>"
        )
    return (
        "<!doctype html><html lang='zh-CN'><head><meta charset='utf-8'>"
        "<title>Speaker Notes HTML Deck</title>"
        "<style>"
        "html,body{margin:0;padding:0;width:1920px;height:1080px;overflow:hidden;background:#F7F8FA;}"
        ".slide{display:none;position:relative;width:1920px;height:1080px;background:#F7F8FA;}"
        ".slide.is-active{display:block;}"
        "</style></head><body>"
        + "".join(sections)
        + "<script>"
        "const q = new URLSearchParams(location.search);"
        "const n = parseInt(q.get('slide') || '1', 10) || 1;"
        "document.querySelectorAll('.slide').forEach(el => {"
        "  el.classList.toggle('is-active', parseInt(el.dataset.slide, 10) === n);"
        "});"
        "</script></body></html>"
    )


def _inspect_presentation_notes_master(pptx_path: Path) -> dict:
    """Inspect ppt/presentation.xml and ppt/_rels/presentation.xml.rels for Keynote notesMaster compatibility."""
    ns_p = "http://schemas.openxmlformats.org/presentationml/2006/main"
    ns_r = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
    ns_rel = "http://schemas.openxmlformats.org/package/2006/relationships"
    with zipfile.ZipFile(pptx_path, "r") as zf:
        pres_root = ET.fromstring(zf.read("ppt/presentation.xml"))
        rels_root = ET.fromstring(zf.read("ppt/_rels/presentation.xml.rels"))

    child_tags = [el.tag for el in list(pres_root)]
    notes_master_rel_ids = [
        rel.attrib["Id"]
        for rel in rels_root.findall(f"{{{ns_rel}}}Relationship")
        if rel.attrib.get("Type", "").endswith("/notesMaster")
        and "notesMaster1.xml" in rel.attrib.get("Target", "")
    ]
    notes_lst = pres_root.find(f"{{{ns_p}}}notesMasterIdLst")
    notes_ids = (
        [
            el.attrib.get(f"{{{ns_r}}}id")
            for el in notes_lst.findall(f"{{{ns_p}}}notesMasterId")
        ]
        if notes_lst is not None
        else []
    )
    return {
        "child_tags": child_tags,
        "notes_master_rel_ids": notes_master_rel_ids,
        "has_notes_master_id_lst": notes_lst is not None,
        "notes_master_ids": notes_ids,
        "sld_master_idx": child_tags.index(f"{{{ns_p}}}sldMasterIdLst")
        if f"{{{ns_p}}}sldMasterIdLst" in child_tags
        else -1,
        "notes_master_idx": child_tags.index(f"{{{ns_p}}}notesMasterIdLst")
        if f"{{{ns_p}}}notesMasterIdLst" in child_tags
        else -1,
        "sld_id_idx": child_tags.index(f"{{{ns_p}}}sldIdLst")
        if f"{{{ns_p}}}sldIdLst" in child_tags
        else -1,
    }


class TestSpeakerNotesParsing(unittest.TestCase):
    def test_markdown_supports_multiple_heading_formats_and_gaps(self) -> None:
        md = """# Speaker Notes

Intro before first slide heading is ignored.

## Slide 1: Opening Hook
Welcome everyone to Oil Slide.
Pause 2 seconds before clicking next.

---

## 第 3 页：核心架构
### 重点提醒
强调双轨渲染与云端持久化。

```md
## Slide 2
not a real heading inside code fence
```

## P5 - Closing CTA
Thank you!
"""
        parsed = html_to_pptx.parse_speaker_notes_markdown(md)
        self.assertEqual(sorted(parsed.keys()), [1, 3, 5])
        self.assertNotIn(2, parsed)
        self.assertNotIn(4, parsed)
        self.assertEqual(
            parsed[1],
            "Welcome everyone to Oil Slide.\nPause 2 seconds before clicking next.",
        )
        self.assertIn("### 重点提醒", parsed[3])
        self.assertIn("强调双轨渲染与云端持久化。", parsed[3])
        self.assertIn("## Slide 2", parsed[3])
        self.assertEqual(parsed[5], "Thank you!")

    def test_markdown_rejects_false_positive_headings_and_strips_control_chars(self) -> None:
        md = """## Slide 01
Line A\x00\x07\x0bLine B

## P2P Architecture
Still inside slide 1 because P2P is not a slide number.

## Page 2
Second slide note.

## S04: Summary
Fourth slide note.
"""
        parsed = html_to_pptx.parse_speaker_notes_markdown(md)
        self.assertEqual(sorted(parsed.keys()), [1, 2, 4])
        self.assertIn("Line ALine B", parsed[1])
        self.assertIn("## P2P Architecture", parsed[1])
        self.assertEqual(parsed[2], "Second slide note.")
        self.assertEqual(parsed[4], "Fourth slide note.")

    def test_json_formats(self) -> None:
        self.assertEqual(
            html_to_pptx.parse_speaker_notes_json({"1": "First", "3": "Third", "2": "   "}),
            {1: "First", 3: "Third"},
        )
        self.assertEqual(
            html_to_pptx.parse_speaker_notes_json({"notes": {"Slide 2": "Two"}}),
            {2: "Two"},
        )
        self.assertEqual(
            html_to_pptx.parse_speaker_notes_json(
                {"slides": [{"slide": 1, "notes": "One"}, {"slide_number": 4, "text": "Four"}]}
            ),
            {1: "One", 4: "Four"},
        )


class TestSpeakerNotesPptxWrite(unittest.TestCase):
    def test_manifest_build_writes_exact_notes_without_shifting_gaps(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            notes_dir = root / "notes"
            notes_dir.mkdir(parents=True, exist_ok=True)
            (notes_dir / "speaker-notes.md").write_text(
                "# Speaker Notes\n\n## Slide 1\n开场白：介绍整体目标。\n\n## 第 3 页\n总结：核心指标提升 3 倍。\n",
                encoding="utf-8",
            )
            out_pptx = root / "dist" / "deck.pptx"
            res = html_to_pptx.build_pptx_from_manifest(
                _minimal_manifest(3),
                root,
                out_pptx,
                do_audit=True,
                allowed_root=root,
            )
            self.assertTrue(res["ok"], res)
            self.assertEqual(res["notes_count"], 2)
            self.assertEqual(res["notes_slides"], [1, 3])

            prs = Presentation(str(out_pptx))
            self.assertEqual(len(prs.slides), 3)
            self.assertTrue(prs.slides[0].has_notes_slide)
            self.assertEqual(
                prs.slides[0].notes_slide.notes_text_frame.text,
                "开场白：介绍整体目标。",
            )
            self.assertFalse(prs.slides[1].has_notes_slide)
            self.assertTrue(prs.slides[2].has_notes_slide)
            self.assertEqual(
                prs.slides[2].notes_slide.notes_text_frame.text,
                "总结：核心指标提升 3 倍。",
            )

            # Keynote compatibility: <p:notesMasterIdLst> must be declared between
            # <p:sldMasterIdLst> and <p:sldIdLst> with r:id matching notesMaster1.xml.
            nm = _inspect_presentation_notes_master(out_pptx)
            self.assertEqual(len(nm["notes_master_rel_ids"]), 1, nm)
            self.assertTrue(nm["has_notes_master_id_lst"], nm)
            self.assertEqual(nm["notes_master_ids"], nm["notes_master_rel_ids"], nm)
            self.assertGreater(nm["notes_master_idx"], nm["sld_master_idx"], nm)
            self.assertLess(nm["notes_master_idx"], nm["sld_id_idx"], nm)

    def test_manifest_build_without_notes_is_backward_compatible(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            out_pptx = root / "dist" / "deck.pptx"
            res = html_to_pptx.build_pptx_from_manifest(
                _minimal_manifest(2),
                root,
                out_pptx,
                do_audit=True,
                allowed_root=root,
            )
            self.assertTrue(res["ok"], res)
            self.assertEqual(res["notes_count"], 0)
            self.assertEqual(res["notes_slides"], [])

            prs = Presentation(str(out_pptx))
            for slide in prs.slides:
                self.assertFalse(slide.has_notes_slide)
            nm = _inspect_presentation_notes_master(out_pptx)
            self.assertEqual(nm["notes_master_rel_ids"], [], nm)
            self.assertFalse(nm["has_notes_master_id_lst"], nm)

    def test_html_compile_auto_discovers_notes_and_cli_override(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "web").mkdir(parents=True, exist_ok=True)
            (root / "notes").mkdir(parents=True, exist_ok=True)
            html_path = root / "web" / "index.html"
            html_path.write_text(_minimal_html_deck(3), encoding="utf-8")
            (root / "notes" / "speaker-notes.md").write_text(
                "## Slide 1\nAuto note 1\n\n## P3\nAuto note 3\n",
                encoding="utf-8",
            )

            out_auto = root / "dist" / "auto.pptx"
            res = html_to_pptx.compile_html_to_pptx(html_path, out_auto, do_audit=True, allowed_root=root)
            self.assertTrue(res["ok"], res)
            self.assertEqual(res["notes_slides"], [1, 3])
            prs = Presentation(str(out_auto))
            self.assertEqual(prs.slides[0].notes_slide.notes_text_frame.text, "Auto note 1")
            self.assertFalse(prs.slides[1].has_notes_slide)
            self.assertEqual(prs.slides[2].notes_slide.notes_text_frame.text, "Auto note 3")
            nm_auto = _inspect_presentation_notes_master(out_auto)
            self.assertEqual(len(nm_auto["notes_master_rel_ids"]), 1, nm_auto)
            self.assertTrue(nm_auto["has_notes_master_id_lst"], nm_auto)
            self.assertEqual(nm_auto["notes_master_ids"], nm_auto["notes_master_rel_ids"], nm_auto)
            self.assertGreater(nm_auto["notes_master_idx"], nm_auto["sld_master_idx"], nm_auto)
            self.assertLess(nm_auto["notes_master_idx"], nm_auto["sld_id_idx"], nm_auto)

            # Explicit CLI --notes JSON override
            override_json = root / "custom-notes.json"
            override_json.write_text(
                json.dumps({"2": "Override Slide Two Note"}, ensure_ascii=False),
                encoding="utf-8",
            )
            out_cli = root / "dist" / "cli.pptx"
            proc = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPTS_DIR / "html_to_pptx.py"),
                    "--html",
                    str(html_path),
                    "--notes",
                    str(override_json),
                    "--out",
                    str(out_cli),
                    "--audit",
                    "--json",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(proc.returncode, 0, proc.stderr + proc.stdout)
            cli_payload = json.loads(proc.stdout)
            self.assertEqual(cli_payload["notes_slides"], [2])
            prs_cli = Presentation(str(out_cli))
            self.assertFalse(prs_cli.slides[0].has_notes_slide)
            self.assertEqual(
                prs_cli.slides[1].notes_slide.notes_text_frame.text,
                "Override Slide Two Note",
            )
            self.assertFalse(prs_cli.slides[2].has_notes_slide)

            # --no-auto-notes suppresses notes/speaker-notes.md
            out_none = root / "dist" / "none.pptx"
            res_none = html_to_pptx.compile_html_to_pptx(
                html_path,
                out_none,
                do_audit=True,
                allowed_root=root,
                auto_discover_notes=False,
            )
            self.assertTrue(res_none["ok"], res_none)
            self.assertEqual(res_none["notes_slides"], [])
            prs_none = Presentation(str(out_none))
            for slide in prs_none.slides:
                self.assertFalse(slide.has_notes_slide)


if __name__ == "__main__":
    unittest.main()
