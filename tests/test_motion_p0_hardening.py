#!/usr/bin/env python3
"""P0 hardening: manifest motionPreset defaults to none; verify_deck uses reduced motion."""
from __future__ import annotations

import re
import sys
import tempfile
import unittest
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
SCRIPTS_DIR = REPO_ROOT / "oil-slide" / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import html_to_pptx  # noqa: E402

_NS_P = "http://schemas.openxmlformats.org/presentationml/2006/main"


def _manifest(motion_preset_marker):
    # motion_preset_marker: _MISSING sentinel, value string, or None meaning key present with value
    slide = {
        "slideIdx": 1,
        "backgroundColor": "#F7F8FA",
        "hasBackgroundImage": False,
        "backgroundImageCss": "",
        "transition": "fade",
        "items": [
            {
                "kind": "text",
                "rect": {"x": 120, "y": 100, "w": 1200, "h": 120},
                "motion": {"anim": "fade", "animOrder": 1},
                "lines": [
                    {
                        "text": "Title",
                        "x": 120,
                        "y": 100,
                        "w": 1200,
                        "h": 96,
                        "align": "left",
                        "runs": [
                            {
                                "text": "Title",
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
    if motion_preset_marker is not _MISSING:
        slide["motionPreset"] = motion_preset_marker
    return {
        "manifest_version": 1,
        "title": "Motion P0",
        "canvas": {"width": 1920, "height": 1080},
        "slides": [slide],
    }


class _Missing:
    pass


_MISSING = _Missing()


def _build_and_count(manifest):
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        out = root / "dist" / "deck.pptx"
        res = html_to_pptx.build_pptx_from_manifest(manifest, root, out, do_audit=True, allowed_root=root)
        assert res["ok"], res
        transitions = 0
        timings = 0
        with zipfile.ZipFile(out) as zf:
            for name in zf.namelist():
                if name.startswith("ppt/slides/slide"):
                    root_el = ET.fromstring(zf.read(name))
                    transitions += len(root_el.findall(f".//{{{_NS_P}}}transition"))
                    timings += len(root_el.findall(f".//{{{_NS_P}}}timing"))
        return transitions, timings


class TestMotionP0Hardening(unittest.TestCase):
    def test_missing_motion_preset_injects_no_transition_or_timing(self) -> None:
        transitions, timings = _build_and_count(_manifest(_MISSING))
        self.assertEqual(transitions, 0)
        self.assertEqual(timings, 0)

    def test_bogus_motion_preset_injects_no_transition_or_timing(self) -> None:
        transitions, timings = _build_and_count(_manifest("bogus"))
        self.assertEqual(transitions, 0)
        self.assertEqual(timings, 0)

    def test_explicit_refined_still_injects(self) -> None:
        transitions, timings = _build_and_count(_manifest("refined"))
        self.assertGreaterEqual(transitions, 1)
        self.assertGreaterEqual(timings, 1)

    def test_verify_deck_new_contexts_use_reduced_motion(self) -> None:
        src = (SCRIPTS_DIR / "verify_deck.py").read_text(encoding="utf-8")
        calls = re.findall(r"browser\.new_context\((.*?)\)", src, flags=re.DOTALL)
        self.assertEqual(len(calls), 2, calls)
        for call in calls:
            self.assertIn('reduced_motion="reduce"', call)


if __name__ == "__main__":
    unittest.main()
