"""End-to-end canvas, chrome, capture and native export contracts."""
from __future__ import annotations

import json
from pathlib import Path
import re
import sys
import tempfile
import unittest

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE

SCRIPTS = Path(__file__).resolve().parents[1] / "oil-slide" / "scripts"
sys.path.insert(0, str(SCRIPTS))
import deck_shell as shell
import html_to_pptx as pptx
import measure_slide_layout as layout
import verify_deck as verify


def theme():
    return {
        "contract": 2, "ink_muted": "#374554",
        "chrome": {
            "logo": {"src": "logo.png", "x": 88, "y": 68, "h": 44,
                     "alpha_bounds": [16, 20, 164, 54], "source_px": [206, 88]},
            "tag": {"x": 1832, "y": 84, "anchor": "right", "font": "sans", "size": 26, "color": "#123456"},
            "page": {"x": 1832, "y": 1008, "anchor": "right", "font": "mono", "format": "{n:02} / {N:02}"},
            "source": {"x": 88, "y": 1008, "anchor": "left", "font": "num", "color": "ink_muted"},
        },
    }


class ContractTests(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(tempfile.TemporaryDirectory())).resolve()
        self.index = self.root / "index.html"
        logo = Image.new("RGBA", (206, 88))
        ImageDraw.Draw(logo).rectangle((16, 20, 179, 73), fill="#012345")
        logo.save(self.root / "logo.png")

    def test_canvas_zero_origin_and_reset(self):
        tags = "h1 h2 h3 h4 h5 h6 p figure ul ol blockquote".split()
        fragment = (
            '<header class="slide-header"><img src="logo.png" style="position:absolute;left:88px;top:68px"></header>'
            + "".join(f'<{tag} style="position:absolute;top:286px;left:112px;font-size:104px">X</{tag}>' for tag in tags)
        )
        shell.compose_deck_file([{"html": fragment}], self.index, {"contract": 2, "header": {"left": 125}})
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=pptx.find_chrome_binary())
            page = browser.new_page(viewport={"width": 1920, "height": 1080})
            page.goto(self.index.as_uri() + "?slide=1")
            self.assertEqual(page.locator("section.slide").bounding_box(), dict(x=0, y=0, width=1920, height=1080))
            self.assertEqual(page.locator("header").count(), 1)
            self.assertEqual(page.locator("img").evaluate("e=>[e.offsetLeft,e.offsetTop,e.offsetParent.classList.contains('slide')]"),
                             [88, 68, True])
            self.assertEqual(page.locator("header").evaluate("e=>getComputedStyle(e).position"), "static")
            self.assertEqual(page.locator("section > :not(header)").evaluate_all(
                "els=>els.map(e=>[e.offsetLeft,e.offsetTop,getComputedStyle(e).margin])"), [[112, 286, "0px"]] * len(tags))
            self.assertEqual(page.evaluate("""() => {
              const img = document.querySelector('img');
              img.style.position = 'static';
              return getComputedStyle(img).display;
            }"""), "block")
            browser.close()

    def test_projection_reorder_delete_and_fragment_round_trip(self):
        page = shell.parse_slide_fragment_html(
            """<!-- slide: {"slide_number": 8, "tag": "A & B", "source": "<data>", "chrome": true} -->
            <p data-role='page-num' data-format='Page {n} of {N}'><b>stale</b></p>
            <div class="unbound">99 / 99</div>""")
        self.assertEqual(shell.parse_slide_fragment_html(shell.serialize_slide_fragment_html(page)), page)
        blank = {"slide_number": 1, "chrome": False, "html": "<span data-role=page-num>stale</span>"}
        partial = {"slide_number": 4, "chrome": ["page"], "tag": "hidden", "html": "only"}
        first = shell.assemble_deck_html([page, blank, partial], theme())
        self.assertIn("<span data-role=page-num>01 / 03</span>", first)
        self.assertNotIn("chrome-page-num-s1", first)
        self.assertNotIn("hidden</div>", first)
        self.assertRegex(first, 'chrome-page-num-s2[^>]*>02 / 03</div>')
        self.assertRegex(first, 'chrome-page-num-s3[^>]*>03 / 03</div>')
        self.assertIn(">Page 3 of 3</p>", first)
        for token in ("font-family:var(--font-sans)", "font-family:var(--font-num)", "color:var(--ink-muted)",
                      "color:#123456", "color:var(--ink)", "font-family:var(--font-mono)"):
            self.assertIn(token, first)
        self.assertIn("A &amp; B", first)
        self.assertIn("&lt;data&gt;", first)
        self.assertEqual(first.count('data-oil-owned="chrome"'), 5)
        second = shell.assemble_deck_html([page, {**partial, "slide_number": 12}], theme())
        self.assertRegex(second, 'chrome-page-num-s1[^>]*>01 / 02</div>')
        self.assertIn(">Page 1 of 2</p>", second)
        self.assertIn(">99 / 99</div>", second)
        self.assertIn("<b>stale</b>", page["html"])
        swapped = shell.assemble_deck_html([{**page, "slide_number": 4}, blank, {**partial, "slide_number": 8}], theme())
        section = re.findall(r"<section .*?</section>", swapped, re.S)[1]
        self.assertIn(">Page 2 of 3</p>", section)
        self.assertRegex(section, 'chrome-page-num-s2[^>]*>02 / 03</div>')

    def test_reject_reserved_fragment_before_publish(self):
        self.index.write_text("previous")
        for fragment, reason in [
            ('<div CLASS="card oil-widget">x</div>', "oil-"),
            ("<img class=oil-logo>", "oil-"),
            ('<section class="slide oil-chrome">bad wrapper</section>', "oil-"),
            ('<style>.oil-chrome { left: 0 !important }</style>', "oil-"),
            ("<style>@media screen { .slide[ data-slide = '3' ] {color:red} }</style>", "data-slide"),
            ("<style>[data-slide] .x{display:none}</style>", "data-slide"),
        ]:
            for slide in [{"html": fragment}, shell.parse_slide_fragment_html(fragment)]:
                with self.subTest(fragment=fragment, slide=slide), self.assertRaisesRegex(ValueError, reason):
                    shell.compose_deck_file([slide], self.index, theme())
                self.assertEqual(self.index.read_text(), "previous")
        shell.assemble_deck_html([{"html": "<p>oil-paint</p>", "css": '/* [data-slide] */ p:before{content:"[data-slide]"}'}], theme())

    def test_legacy_canvas_preserves_existing_semantics(self):
        slide = {"html": '<h1 class="oil-local">Title</h1><p data-role="page-num">99</p>',
                 "css": '[data-slide="1"] p {color:blue}'}
        original = shell.assemble_deck_html([slide])
        self.assertIn(".slide-header {\n      position: absolute;\n      top: 56px;\n      left: 112px;", original)
        self.assertIn(slide["html"], original)
        self.assertNotIn(".slide :where(", original)
        for config in [{}, {"contract": 1}, {"contract": "2"}]:
            self.assertEqual(shell.assemble_deck_html([slide], {**config, "chrome": theme()["chrome"]}), original)
        custom = shell.assemble_deck_html([slide], {"header": {"top": 17, "brand_name": "Example"}})
        self.assertIn("top: 17px", custom)
        self.assertIn('<span class="brand-name">Example</span>', custom)

    def test_player_switch_and_plain_logo(self):
        cfg = theme()
        cfg["chrome"]["logo"] = {"src": "logo.png", "x": 11, "y": 7, "h": 44}
        cfg["chrome"]["page"].update(x=900, y=1200, format="P{n:03}")
        cfg["ratio"] = "3:4"
        slides = self.root / "slides"
        slides.mkdir()
        (slides / "s1.html").write_text("<p>Hello</p>")
        path = self.root / "theme.json"
        path.write_text(json.dumps(cfg))
        summary = shell.assemble_from_slides_dir(slides, self.index, theme_path=path, include_player=False)
        self.assertEqual(summary["warnings"], [])
        bare = self.index.read_text()
        full = shell.assemble_deck_html([{"html": "<p>Hello</p>"}], cfg)
        for token in ("<script", "<nav", 'id="deck-tapzones"', "window.deckApi"):
            self.assertIn(token, full)
            self.assertNotIn(token, bare)
        self.assertIn('left:11px;top:7px;width:auto;height:44px;', bare)
        self.assertIn('right:180px;top:1200px;text-align:right;', bare)
        self.assertIn(">P001</div>", bare)
        self.assertEqual(re.findall(r"<section .*?</section>", full, re.S), re.findall(r"<section .*?</section>", bare, re.S))
        with self.assertRaisesRegex(ValueError, "script"):
            shell.assemble_deck_html([{"html": "<script>alert(1)</script>"}], cfg, include_player=False)

    def test_invalid_geometry_and_unsafe_format(self):
        for key, field, value in [
            ("logo", "alpha_bounds", [1, 2, 3, 0]), ("logo", "source_px", [13, 45]),
            ("page", "format", "{n.__class__}"), ("page", "format", "{n:1000000}"),
            ("page", "anchor", "centre"),
        ]:
            cfg = theme()
            cfg["chrome"][key][field] = value
            with self.subTest(field=field, value=value), self.assertRaises(ValueError):
                shell.assemble_deck_html([{"html": "x"}], cfg)

    def test_header_measurement_provenance(self):
        image = Image.new("RGB", (1920, 1080), "white")
        first, second = self.root / "s1.png", self.root / "s2.png"
        image.save(first)
        lock = layout.measure_slides(image_paths=[first])["deck_summary"]["header_lock"]
        self.assertEqual((lock["source"], lock["sample_count"]), ("fallback", 0))
        ImageDraw.Draw(image).rectangle((112, 56, 212, 85), fill="black")
        image.save(second)
        lock = layout.measure_slides(image_paths=[first, second])["deck_summary"]["header_lock"]
        self.assertEqual((lock["source"], lock["sample_count"]), ("measured", 1))
        self.assertEqual(lock["page_num_source"], "fallback")

    def test_probe_collapsed_header_actual_counter_and_contrast(self):
        slides = [
            {"html": """
              <header style="position:absolute;left:70px;top:41px;height:0;width:700px">
                <span data-oid="label" data-role="tag" style="position:absolute;left:12px;top:20px;width:100px;height:30px">Text</span>
                <span data-role="page-num" style="position:absolute;left:300px;top:28px;width:90px;height:30px">99 / 12</span>
                <div style="position:absolute;width:500px;height:200px;opacity:0"></div>
              </header>
              <p style="position:absolute;top:200px;color:#999;font-size:40px">Error</p>
              <p style="position:absolute;top:300px;color:#888;font-size:22px">Warning</p>
              <p style="position:absolute;top:400px;color:#888;font-size:28px">Pass</p>
              <p style="position:absolute;top:500px;color:white;font-size:22px;background:linear-gradient(white,#fafafa)">Gradient</p>
            """},
            {"bg_image": "logo.png", "html": '<p style="font-size:22px;color:white">On image</p>'},
            {"html": '<img src="logo.png" style="pointer-events:none;position:absolute;inset:0;width:100%;height:100%">'
                     '<p style="position:absolute;top:180px;color:white;font-size:24px">On photo layer</p>'},
        ]
        shell.compose_deck_file(slides, self.index, {"contract": 2})
        self.index.write_text(self.index.read_text().replace(">01 / 03</span>", ">99 / 12</span>"))
        first, second, third = verify.capture_html_slides(self.index, 3, self.root / "verify")["slides"]
        m = first["metrics"]
        self.assertEqual(m["headerRect"], dict(selector="header", x=82, y=61, w=378, h=38))
        self.assertEqual(m["pageNumRect"]["text"], "99 / 12")
        tag, counter = m["roleElements"]
        self.assertEqual(tag["offsetParent"]["rect"]["h"], 0)
        self.assertFalse(tag["offsetParent"]["isSlide"])
        self.assertEqual((tag["oid"], tag["role"], tag["text"], tag["rect"]["x"]), ("label", "tag", "Text", 82))
        self.assertEqual(counter["text"], "99 / 12")
        self.assertEqual([hit["text"] for hit in first["contrast_issues"]], ["Error"])
        self.assertEqual([hit["text"] for hit in first["contrast_warnings"]], ["Warning"])
        self.assertEqual(third["contrast_issues"], [])
        for item in (first, second, third):
            self.assertEqual([hit["reason"] for hit in item["contrast_skipped"]], ["image_or_gradient"])
        self.assertEqual(second["contrast_issues"], [])

    def test_logo_with_transparent_padding_outside_canvas_stays_native(self):
        cfg = theme()
        cfg["chrome"]["logo"].update(x=4, y=5)
        shell.compose_deck_file([{"html": "<p>Editable</p>"}], self.index, cfg)
        out = self.root / "edge.pptx"
        pptx.compile_html_to_pptx(self.index, out, block_external_network=True)
        pictures = [shape for shape in Presentation(out).slides[0].shapes if shape.shape_type == MSO_SHAPE_TYPE.PICTURE]
        self.assertEqual(len(pictures), 1)
        logo = pictures[0]
        self.assertEqual(logo.image.blob, (self.root / "logo.png").read_bytes())
        self.assertAlmostEqual(logo.left / 6350, 4 - 16 * 44 / 54, delta=0.03)
        self.assertAlmostEqual(logo.top / 6350, 5 - 20 * 44 / 54, delta=0.03)

    def test_chrome_dom_manifest_and_native_pptx(self):
        slides = [{"html": "<h1>Cover</h1>", "chrome": False},
                  {"html": "<p>Second</p>", "tag": "Field notes", "source": "Archives",
                   "css": "div { width: 100%; transform: translateX(90px) } img { max-width: 8px }"}]
        shell.compose_deck_file(slides, self.index, theme(), include_player=False)
        report = verify.capture_html_slides(self.index, 2, self.root / "verify")
        self.assertTrue(report["ok"], report["issues"])
        rows = report["slides"][1]["metrics"]["roleElements"]
        self.assertEqual([r["role"] for r in rows], ["logo", "tag", "page-num", "source"])
        self.assertTrue(all(r["owned"] == "chrome" and r["offsetParent"]["isSlide"] for r in rows))
        self.assertEqual(rows[0]["src"], "logo.png")
        self.assertEqual(rows[2]["text"], "02 / 02")
        rect = rows[0]["rect"]
        self.assertAlmostEqual(rect["x"] + 16 * rect["w"] / 206, 88, delta=0.03)
        self.assertAlmostEqual(rect["y"] + 20 * rect["h"] / 88, 68, delta=0.03)
        self.assertAlmostEqual(rect["h"] * 54 / 88, 44, delta=0.03)
        for row in rows[1:3]:
            self.assertEqual(row["textAlign"], "right")
            self.assertAlmostEqual(row["rect"]["x"] + row["rect"]["w"], 1832, delta=0.03)
        self.assertEqual(rows[3]["rect"]["x"], 88)
        manifest = pptx.extract_manifest_from_html(self.index, block_external_network=True)
        items = manifest["slides"][1]["items"]
        chrome = [item for item in items if "chrome" in item]
        self.assertEqual(len(chrome), 4)
        self.assertEqual(sorted(item["kind"] for item in chrome), ["img", "text", "text", "text"])
        self.assertTrue(all(item["motion"]["isHeader"] for item in chrome))
        pptx.validate_slide_manifest(manifest, check_sanity=True)
        chrome[1]["chrome"]["rect"]["x"] = float("nan")
        with self.assertRaisesRegex(ValueError, "chrome geometry"):
            pptx.validate_slide_manifest(manifest)
        out = self.root / "result.pptx"
        result = pptx.compile_html_to_pptx(self.index, out, block_external_network=True)
        self.assertTrue(result["ok"], result)
        deck = Presentation(out)
        self.assertEqual(len(deck.slides[0].shapes), 1)
        self.assertEqual(len(deck.slides[1].shapes), 5)
        by_name = {shape.name: shape for shape in deck.slides[1].shapes}
        for row in rows:
            shape = by_name[row["oid"]]
            if row["role"] == "logo":
                self.assertEqual(shape.shape_type, MSO_SHAPE_TYPE.PICTURE)
                self.assertEqual(shape.image.blob, (self.root / "logo.png").read_bytes())
            else:
                self.assertTrue(shape.has_text_frame)
                self.assertEqual(shape.text, row["text"])
            for key, val in zip("xywh", (shape.left, shape.top, shape.width, shape.height)):
                self.assertAlmostEqual(val / 6350, row["rect"][key], delta=0.03)


if __name__ == "__main__":
    unittest.main()
