"""Real fragment, CLI, Chromium and PowerPoint regressions for contract isolation."""
from __future__ import annotations

import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from PIL import Image
from pptx import Presentation

SCRIPTS = Path(__file__).resolve().parents[1] / "oil-slide" / "scripts"
sys.path.insert(0, str(SCRIPTS))
import deck_shell as shell
import html_to_pptx as pptx
import measure_slide_layout as layout
import verify_deck as verify


class DeckContractRegressions(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(tempfile.TemporaryDirectory())).resolve()

    def test_legacy_delivery_and_v2_blocking_cli(self):
        slides = [{"html": '<p style="font-size:40px;color:#999;position:absolute;top:200px">Legacy</p>'}]
        for config, expected in [({}, 0), ({"contract": 2}, 1)]:
            with self.subTest(config=config):
                path = self.root / f"deck{expected}.html"
                shell.compose_deck_file(slides, path, config)
                out = self.root / path.stem
                result = subprocess.run(
                    [sys.executable, str(SCRIPTS / "verify_deck.py"), "--html", str(path),
                     "--skip-pptx", "--out-dir", str(out)], capture_output=True, text=True, timeout=90,
                )
                self.assertEqual(result.returncode, expected, result.stderr + result.stdout)
                report = json.loads((out / "audit-report.json").read_text())
                self.assertEqual(report["delivery_ok"], expected == 0)
                self.assertEqual(report["structural_ok"], expected == 0)
                slide = report["html"]["slides"][0]
                self.assertEqual([hit["text"] for hit in slide["contrast_warnings"]], [] if expected else ["Legacy"])
                self.assertEqual([hit["text"] for hit in slide["contrast_issues"]], ["Legacy"] if expected else [])

    def test_contrast_thresholds_before_rounding(self):
        # Adjacent sRGB levels straddle 2.2, 3.0 and 4.5 on white.
        path = self.root / "paper.png"
        Image.new("RGB", (1920, 1080), "white").save(path)
        for contract, gray, size, expected in [
            (1, 175, 40, (1, 0)), (1, 174, 40, (0, 1)),
            (1, 149, 19, (0, 0)), (1, 149, 20, (0, 1)), (1, 148, 20, (0, 0)),
            (2, 149, 40, (1, 0)), (2, 148, 40, (0, 0)),
            (2, 119, 27, (0, 1)), (2, 119, 28, (0, 0)), (2, 118, 27, (0, 0)),
        ]:
            with self.subTest(contract=contract, gray=gray, size=size):
                box = dict(text="Ink", x=100, y=100, w=100, h=40, colorRgb=[gray] * 3, fontSize=size)
                hits = verify.evaluate_rendered_text_contrast(path, [box], contract=contract)
                self.assertEqual(tuple(map(len, hits)), expected)

    def test_polarity_and_delayed_content_with_and_without_player(self):
        slides = [
            {"html": "<p>First</p>", "bg": "#ffffff"},
            {"html": '<p class="label">Second</p><p class="label delayed">Delayed</p>',
             "bg": "#000000",
             "css": "@keyframes appear {from {opacity:0} to {opacity:1}} .delayed {animation:appear 1s 5s backwards}"},
        ]
        cfg = {"contract": 2, "global_css": """
            body[data-polarity="dark"] .label {color:white}
            body[data-polarity="light"] .label {color:black}
        """}
        for player in (True, False):
            with self.subTest(player=player):
                path = self.root / f"mixed-{player}.html"
                shell.compose_deck_file(slides, path, cfg, include_player=player)
                capture = verify.capture_html_slides(path, 2, self.root / path.stem)
                self.assertTrue(capture["ok"], capture["issues"])
                second = capture["slides"][1]
                with Image.open(second["screenshot"]) as shot:
                    self.assertEqual(shot.getpixel((960, 540))[:3], (0, 0, 0))
                boxes = second["metrics"]["visibleTextBoxes"]
                self.assertEqual([(box["text"], box["colorRgb"]) for box in boxes],
                                 [("Second", [255] * 3), ("Delayed", [255] * 3)])
                out = path.with_suffix(".pptx")
                pptx.compile_html_to_pptx(path, out, block_external_network=True)
                runs = [(run.text, str(run.font.color.rgb)) for shape in Presentation(out).slides[1].shapes
                        if shape.has_text_frame for paragraph in shape.text_frame.paragraphs for run in paragraph.runs]
                self.assertEqual(runs, [("Second", "FFFFFF"), ("Delayed", "FFFFFF")])

    def test_measured_page_anchor_with_and_without_upper_tag(self):
        path = self.root / "anchors.html"
        cfg = {"contract": 2, "chrome": {
            "tag": {"x": 1832, "y": 84, "anchor": "right"},
            "page": {"x": 1832, "y": 1008, "anchor": "right"},
        }}
        slides = [{"html": "<p>Body</p>", **meta} for meta in (
            {"tag": "North"}, {}, {"tag": "North", "chrome": ["tag"]},
        )]
        shell.compose_deck_file(slides, path, cfg, include_player=False)
        capture = verify.capture_html_slides(path, 3, self.root / "capture")
        images = []
        for index, slide in enumerate(capture["slides"], 1):
            image = self.root / f"s{index}.png"
            image.write_bytes(Path(slide["screenshot"]).read_bytes())
            images.append(image)

        def lock(paths, **options):
            return layout.measure_slides(image_paths=paths, **options)["deck_summary"]["header_lock"]

        for image in images[:2]:
            counter = lock([image])
            self.assertEqual(counter["page_num_source"], "measured")
            self.assertAlmostEqual(counter["page_num_y_px"], 1008, delta=12)
        self.assertEqual(lock(images)["page_num_sample_count"], 2)
        self.assertEqual(lock(images, contract=2)["page_num_sample_count"], 2)
        self.assertEqual(lock(images[2:], contract=2)["page_num_source"], "fallback")
        self.assertAlmostEqual(lock(images[2:], contract=1)["page_num_y_px"], 84, delta=12)

    def test_reserved_names_on_wrappers_and_escaped_selectors(self):
        selectors = [r'.slide[|data-slide="1"]', r'.slide[data\-slide="1"]', r'.o\69 l-chrome',
                     r'.slide[*|DATA-SLIDE]', r'.slide[ns|data\2d slide]', r'.\6f il-chrome']
        fragments = ['<section class=oil-chrome data-slide="1"><p>hello</p></section>',
                     '<section title="a > b" data-slide=1 class=oil&#45;chrome>hello</section>',
                     '<style class=oil-local>p {color:red}</style>']
        fragments.extend(f"<style>{selector} {{color:red}}</style>" for selector in selectors)
        for html in fragments:
            for slide in [{"html": html}, shell.parse_slide_fragment_html(html)]:
                with self.subTest(slide=slide), self.assertRaisesRegex(ValueError, "oil-|data-slide"):
                    shell.assemble_deck_html([slide], {"contract": 2})

    def test_commented_style_is_not_extracted(self):
        html = '<!-- <style>[data-slide] p {color:red}</style> --><p>ok</p>'
        css = r'p:before {content:".o\69 l-chrome [data-slide]"}'
        parsed = shell.parse_slide_fragment_html(html + f"<style>{css}</style>")
        self.assertEqual(parsed["html"], html)
        self.assertEqual(parsed["css"], css)
        for slide in [parsed, {"html": html}]:
            shell.assemble_deck_html([slide], {"contract": 2})

    def test_extreme_logo_numbers_and_computed_geometry(self):
        logo = {"src": "mark.png", "x": 2, "y": 2, "h": 44, "alpha_bounds": [0, 0, 1, 1], "source_px": [10, 10]}
        for value in (1e-320, 10**320, float("inf"), float("nan")):
            for field, data in [("h", value), ("source_px", [10, value]), ("alpha_bounds", [0, 0, 1, value])]:
                with self.subTest(field=field, value=value), self.assertRaises(ValueError):
                    cfg = {"contract": 2, "chrome": {"logo": {**logo, field: data}}}
                    shell.assemble_deck_html([{"html": "Body"}], cfg)
        for patch in ({"h": 1e308}, {"source_px": [1e308, 10]}, {"alpha_bounds": [0, 0, 1, 1e-307]}):
            with self.subTest(patch=patch), self.assertRaises(ValueError):
                cfg = {"contract": 2, "chrome": {"logo": {**logo, **patch}}}
                shell.assemble_deck_html([{"html": "Body"}], cfg)
