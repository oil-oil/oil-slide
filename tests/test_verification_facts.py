"""Run the public verifier against real HTML and PPTX inputs."""
from __future__ import annotations

import contextlib
import io
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

from PIL import Image
from pptx import Presentation
from pptx.util import Inches

SKILL = Path(__file__).resolve().parents[1] / "oil-slide"
SCRIPTS = SKILL / "scripts"
sys.path.insert(0, str(SCRIPTS))
import deck_shell
import verify_deck


class TestVerificationFacts(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.index = self.root / "web" / "index.html"
        self.out = self.root / "verify"
        self.args = [str(SCRIPTS / "verify_deck.py"), "--out-dir", str(self.out), "--json"]

    def report(self, stdout):
        report = json.loads(stdout)
        self.assertEqual(report, json.loads((self.out / "audit-report.json").read_text()))
        return report

    def verify_html(self, *args):
        run = subprocess.run(
            [sys.executable, *self.args, "--html", str(self.index), "--skip-pptx", *args],
            capture_output=True, text=True, timeout=60,
        )
        self.assertEqual(run.returncode, 1, run.stderr)
        report = self.report(run.stdout)
        self.assertFalse(report["ok"])
        self.assertFalse(report["verification_ok"])
        self.assertFalse(report["html"]["ok"])
        self.assertIsNone(report["pptx_audit_ok"])
        return report

    def test_soft_only_then_incremental_hard_failure(self):
        refs = self.root / "assets" / "reference"
        refs.mkdir(parents=True)
        Image.new("RGB", (640, 360), "#03113f").save(refs / "s1.png")
        slides = [{"html": "<h1>Ocean</h1>"}, {"html": "<h1>Sky</h1>"}]
        deck_shell.compose_deck_file(slides, self.index)
        soft = self.verify_html()
        self.assertTrue(soft["html_ok"])
        self.assertTrue(soft["structural_ok"])
        self.assertTrue(soft["delivery_ok"])
        self.assertFalse(soft["fidelity_ok"])
        self.assertTrue(any("background-mismatch" in s for s in soft["soft_issues"]))
        self.assertEqual(soft["fidelity_issues"], soft["html"]["fidelity_issues"])
        self.assertIn({"check": "reference_comparison", "reason": "missing_reference", "slides": [2]},
                      soft["skipped_checks"])
        self.assertEqual(soft["degraded_checks"], [])

        slides[1]["html"] += '<img src="missing.png" width="200" height="100">'
        deck_shell.compose_deck_file(slides, self.index)
        hard = self.verify_html("--slides", "2")
        self.assertEqual(hard["verified_slides"], [2])
        self.assertFalse(hard["html_ok"])
        self.assertFalse(hard["structural_ok"])
        self.assertFalse(hard["delivery_ok"])
        self.assertTrue(any("broken images" in s for s in hard["html"]["issues"]))
        self.assertEqual(hard["fidelity_issues"], soft["fidelity_issues"])
        self.assertFalse(hard["fidelity_ok"])
        self.assertFalse(any("broken images" in s for s in hard["soft_issues"]))

    def test_render_coverage_and_legacy_exit_codes(self):
        path = self.root / "demo.pptx"
        deck = Presentation()
        deck.slide_width = Inches(16)
        deck.slide_height = Inches(9)
        deck.slides.add_slide(deck.slide_layouts[0]).shapes.title.text = "Ocean"
        deck.save(path)

        for reason, render in [
            ("--no-render", None),
            ("unavailable", {"renderer": "none", "ok": False, "images": []}),
            ("failed", {"renderer": "libreoffice", "ok": False, "images": []}),
            ("page_count_mismatch", {"renderer": "libreoffice", "ok": True, "images": []}),
        ]:
            args = [*self.args, "--pptx", str(path)]
            if render is None:
                args.append(reason)
            with self.subTest(reason=reason), patch.object(sys, "argv", args), \
                    patch.object(verify_deck, "render_pptx_to_pngs", return_value=render) as renderer, \
                    contextlib.redirect_stdout(io.StringIO()) as out:
                self.assertEqual(verify_deck.main(), 0)
                report = self.report(out.getvalue())
                self.assertEqual(renderer.call_count, int(render is not None))
                for field in ("verification_ok", "ok", "pptx_audit_ok", "structural_ok", "fidelity_ok"):
                    self.assertTrue(report[field], field)
                self.assertIsNone(report["html_ok"])
                self.assertTrue(report["pptx_audit"]["ok"])
                self.assertEqual(report["delivery_ok"], reason in ("--no-render", "unavailable"))
                self.assertEqual(report["skipped_checks"] if render else report["degraded_checks"], [])
                self.assertEqual(report["degraded_checks"] or report["skipped_checks"],
                                 [{"check": "pptx_render", "reason": reason}])

    def test_missing_pptx_is_hard(self):
        run = subprocess.run([sys.executable, *self.args, "--pptx", str(self.root / "absent.pptx")],
                             capture_output=True, text=True, timeout=15)
        self.assertEqual(run.returncode, 1, run.stderr)
        report = self.report(run.stdout)
        self.assertFalse(report["pptx_audit_ok"])
        self.assertFalse(report["structural_ok"])
        self.assertFalse(report["delivery_ok"])
        self.assertEqual(report["soft_issues"], [])
        self.assertTrue(report["fidelity_ok"])


class TestPublicInstructions(unittest.TestCase):
    def test_visibility_edit_and_verification_rules(self):
        skill = (SKILL / "SKILL.md").read_text(encoding="utf-8")
        ban = next(line for line in skill.splitlines() if "严禁出现内部核验与调研痕迹" in line)
        for token in ("正文", "角注", "页脚", "参考区", "Verified", "To confirm",
                      "Search extract", "[VERIFIED]", "[UNVERIFIED CANDIDATE]"):
            self.assertIn(token, ban)
        for token in ("直接改对应页 HTML", "视觉重做才重画单页", "不为同一软建议反复重画",
                      "structural_ok", "delivery_ok", "soft_issues", "degraded_checks", "skipped_checks"):
            self.assertIn(token, skill)

    def test_instructions_are_host_neutral(self):
        paths = [SKILL / "SKILL.md", *(SKILL / "references").glob("*.md")]
        for path in paths:
            with self.subTest(path=path.name):
                self.assertNotRegex(path.read_text(encoding="utf-8"),
                                    r"(?i)\b(?:studio[-_]app|agent[-_]core|write_(?:deck|slide)_html|"
                                    r"verify_html_deck|compile_deck_pptx|credits|billing)\b|积分|计费|充值")
