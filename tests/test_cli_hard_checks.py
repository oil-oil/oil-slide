"""CLI receipts from actual Chromium, fragments, notes and raster files."""
from pathlib import Path
import json
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

from PIL import Image

SCRIPTS = Path(__file__).resolve().parents[1] / "oil-slide/scripts"
sys.path.insert(0, str(SCRIPTS))
import deck_shell
import fill_media_slot
import manage_slides
import _chrome_checks


class CliTest(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(tempfile.TemporaryDirectory())).resolve()
        self.web = self.root / "web"
        self.slides = self.web / "slides"
        self.slides.mkdir(parents=True)
        self.index = self.web / "index.html"
        self.theme = self.web / "theme.json"
        self.verify = self.root / "verify"
        self.verify.mkdir()

    def cli(self, name, *args, code=0):
        run = subprocess.run([sys.executable, str(SCRIPTS / f"{name}.py"), *args, "--json"],
                             capture_output=True, text=True, timeout=60)
        self.assertEqual(run.returncode, code, run.stderr + run.stdout[:900])
        return json.loads(run.stdout)

    def assemble(self, code=0):
        return self.cli("deck_shell", "--slides-dir", self.slides, "--theme", self.theme,
                        "--out", self.index, code=code)

    def check(self, *args, code=0):
        return self.cli("verify_deck", "--html", self.index, "--out-dir", self.verify, "--skip-pptx",
                        *args, code=code)

    def manage(self, *args, code=0, layer="slides"):
        return self.cli("manage_slides", "--deck", self.root, "--layer", layer, *args, code=code)

    def snapshot(self):
        return {p.relative_to(self.root): (p.stat().st_mtime_ns, p.read_bytes() if p.is_file() else None)
                for p in self.root.rglob("*")}

    def test_theme_strict_and_legacy(self):
        (self.slides/"s02.html").write_text('<p>Light</p>')
        (self.slides/"s01.html").write_text('<!-- slide: {"bg":"#101010"} --><p>Dark</p>')
        for path in ["font_title", "soft", "chrome.bad", "chrome.logo.height",
                     "chrome.tag.value", "chrome.source.format", "chrome.page.size_px"]:
            cfg = obj = {}
            for key in path.split("."):
                obj[key] = {}
                obj = obj[key]
            self.theme.write_text(json.dumps(cfg))
            self.assertEqual(self.assemble()["effective_tokens"]["--bg"], "#101010")
            before = self.index.read_bytes()
            self.theme.write_text(json.dumps(dict(cfg, contract=2)))
            failed = self.assemble(code=1)
            self.assertEqual(failed["path"], "theme."+path)
            self.assertTrue(failed["allowed_keys"])
            self.assertEqual(self.index.read_bytes(), before)

    def test_effective_tokens_from_first_fragment(self):
        (self.slides/"s01.html").write_text('<!-- slide: {"bg":"#101010"} --><p>Dark</p>')
        self.theme.write_text(json.dumps({"contract": 2, "tokens": {"my-fill": "peachpuff", "--accent": "#ade"}}))
        values = self.assemble()["effective_tokens"]
        self.assertEqual(values["--ink"], "#F4F7FB")
        self.assertEqual(values["--bg"], "#101010")
        self.assertEqual(values["--my-fill"], "peachpuff")
        self.assertEqual(values["--accent"], "#ade")
        for key, value in values.items():
            self.assertIn(f"{key}: {value};", self.index.read_text())

    def test_chrome_real_dom_and_incremental_repair(self):
        Image.new("RGB", (140, 65), "navy").save(self.web/"mark.png")
        cfg = {"contract": 2, "chrome": {"tag": {"x": 1810, "y": 50, "anchor": "right"}}}
        self.theme.write_text(json.dumps(cfg))
        skeleton = {"deck_summary": {"header_lock": {"source": "measured", "left_px": 100,
                                                     "top_px": 60, "logo_height_px": 65}}}
        (self.verify/"layout-skeleton.json").write_text(json.dumps(skeleton))

        def page(n, left, broken):
            logo = f'<img data-role="logo" src="mark.png" style="position:absolute;left:{left}px;top:60px;z-index:4;pointer-events:none">'
            wrapper = ('<header class="slide-header" style="position:absolute;left:88px;top:88px;width:900px;height:70px">'
                       '<b style="position:absolute;left:40px;top:50px">Nested</b></header>') if broken else ""
            body = (f'<b data-role="title" style="position:absolute;left:{350*n}px;top:350px">Heading</b>'
                    '<div class="hdr" style="position:absolute;left:60px;top:200px;width:1100px;height:140px">'
                    '<b style="position:absolute;left:55px;top:26px">Normal container</b></div>'
                    '<p style="position:absolute;left:900px;top:500px">9 / 10</p>'
                    f'<p style="position:absolute;left:{left+10}px;top:{70 if broken else 700}px">Body</p>')
            return {"tag": "Longer tag" if n == 1 else "B", "html": logo + body + wrapper}

        deck_shell.compose_deck_file([page(1, 124, False), page(2, 126, False)], self.index, cfg)
        failed = self.check(code=1)
        self.assertEqual([e["code"] for e in failed["html"]["chrome_issues"]], ["REF_ANCHOR_DRIFT"])
        deck_shell.compose_deck_file([page(1, 124, False), page(2, 155, True)], self.index, cfg)
        failed = self.check("--slides", "2", code=1)
        self.assertEqual(failed["verdict"], "fail")
        self.assertFalse(failed["structural_ok"])
        self.assertEqual(failed["verified_slides"], [2])
        self.assertCountEqual([i["code"] for i in failed["html"]["chrome_issues"]],
                              ["NESTED_OFFSET", "CHROME_DRIFT", "REF_ANCHOR_DRIFT", "CHROME_TEXT_OCCLUSION"])
        deck_shell.compose_deck_file([page(1, 124, False), page(2, 122, False)], self.index, cfg)
        passed = self.check("--slides", "2")
        self.assertEqual(passed["verdict"], "pass")
        self.assertEqual(passed["html"]["chrome_issues"], [])

    def test_counter_evidence_and_collapsed_parent(self):
        slides = [{"html": '<div style="position:absolute;left:900px;top:500px">9 / 10</div>'},
                  {"html": '<div style="position:absolute;left:1740px;top:1000px">2 / 17</div>'},
                  {"html": '<div style="position:absolute;left:90px;top:100px;height:0;width:900px">'
                           '<span data-role="page-num" style="position:absolute;left:200px;top:60px">8 / 3</span></div>'}]
        deck_shell.compose_deck_file(slides, self.index)
        report = self.check(code=1)
        self.assertIsNone(report["html"]["slides"][0]["metrics"]["pageNumRect"])
        issues = report["html"]["chrome_issues"]
        self.assertEqual([i["actual"] for i in issues if i["code"] == "PAGE_NUMBER_MISMATCH"], ["2 / 17", "8 / 3"])
        self.assertIn("NESTED_OFFSET", [i["code"] for i in issues])

    def test_legacy_content_hash_threshold(self):
        frames = []
        for i in range(3):
            path = self.web/f"mark{i}.png"
            Image.new("RGB", (4, 4), "navy").save(path)
            frames.append(dict(slide=i+1, offsets=[], occlusions=[], counters=[], roles=[],
                               images=[dict(src=path.name, rect=dict(x=i*3, y=40, h=50))]))
        self.assertFalse(_chrome_checks.audit(self.index, self.verify, frames[:2], 2))
        self.assertEqual(_chrome_checks.audit(self.index, self.verify, frames, 3)[0]["code"], "CHROME_DRIFT")

    def test_raster_scale_limits_and_object_fit(self):
        Image.new("RGB", (146, 44), "navy").save(self.web/"brand.png")
        Image.new("RGB", (200, 100), "purple").save(self.web/"shot.png")
        (self.web/"vector.svg").write_text(
            '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="2"><rect width="4" height="2"/></svg>')

        def img(oid, src, x, y, css, role=""):
            return (f'<img data-oid="{oid}" {role} src="{src}" '
                    f'style="position:absolute;left:{x}px;top:{y}px;{css}">')

        body = "".join([
            img("mark", "brand.png", 30, 40, "width:272px;height:82px", 'data-role="logo"'),
            img("wide", "shot.png", 40, 260, "width:251px;height:100px"),
            img("cover", "shot.png", 360, 260, "object-fit:cover;width:200px;height:150px"),
            img("contain", "shot.png", 610, 260, "object-fit:contain;width:200px;height:360px"),
            img("edge", "shot.png", 920, 260, "width:250px;height:125px"),
            img("mark-edge", "shot.png", 1250, 260, "width:210px;height:105px", 'class="logo"'),
            img("scaled", "shot.png", 1500, 260, "transform:scale(1.3)"),
            img("rotation", "shot.png", 200, 650, "transform:rotate(45deg)"),
            img("vector", "vector.svg?v=3", 640, 650, "width:300px", 'class="logo"'),
            img("invisible", "shot.png", 920, 650, "width:600px;display:none"),
            img("small-mark", "shot.png", 1200, 650, "width:212px", 'class="logo"'),
        ])
        deck_shell.compose_deck_file([{"html": body}], self.index)
        report = self.check(code=1)
        self.assertEqual(report["verdict"], "fail")
        self.assertFalse(report["delivery_ok"])
        issues = {e["oid"]: e for e in report["html"]["chrome_issues"] if e["code"] == "IMAGE_UPSCALED"}
        self.assertEqual(set(issues), {"mark", "small-mark", "wide", "cover", "scaled"})
        self.assertEqual(issues["mark"]["natural"], [146, 44])
        self.assertEqual(issues["mark"]["rendered"], [272, 82])
        self.assertEqual(issues["small-mark"]["limit"], 1.05)
        self.assertEqual(issues["wide"]["limit"], 1.25)
        self.assertEqual(issues["cover"]["rendered"], [300, 150])
        self.assertAlmostEqual(issues["scaled"]["scale"], 1.3)
        Image.new("RGB", (292, 88), "navy").save(self.web/"brand.png")
        Image.new("RGB", (400, 200), "purple").save(self.web/"shot.png")
        # Explicit dimensions prevent intrinsic-size changes in the repaired deck.
        body = body.replace("transform:scale(1.3)", "width:200px;transform:scale(1.3)")
        deck_shell.compose_deck_file([{"html": body}], self.index)
        self.assertEqual(self.check("--slides", "1")["verdict"], "pass")

    def test_polarity_guidance(self):
        for file in ("SKILL.md", "references/art-directions.md", "references/brand-and-canvas.md"):
            with self.subTest(file=file):
                text = (SCRIPTS.parent/file).read_text()
                self.assertIn("除非用户明确要求深浅混搭", text)
                self.assertIn("整套统一浅底或统一深底", text)
                self.assertIn("禁止夹入孤立的黑底或深色反白页", text)
                self.assertNotIn("中段极性转场章节页", text)
                self.assertNotIn("1–2 页深浅极性对比", text)

    def test_player_controls_bottom_center(self):
        from playwright.sync_api import sync_playwright
        from html_to_pptx import find_chrome_binary

        theme = {"contract": 2, "chrome": {"page": {"x": 1850, "y": 1000, "anchor": "right"}}}
        deck_shell.compose_deck_file([{"html": "<p>Slide</p>"}] * 5, self.index, theme)
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=find_chrome_binary())
            page = browser.new_page()
            page.goto(self.index.as_uri())
            page.evaluate("deckApi.goTo(5)")
            for width, height in [(1920, 1080), (920, 560)]:
                page.set_viewport_size({"width": width, "height": height})
                page.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")
                rect = page.locator("body > #deck-controls").bounding_box()
                counter = page.locator('.is-active [data-role="page-num"]').bounding_box()
                self.assertEqual(page.locator("#deck-counter").inner_text(), "05 / 05")
                self.assertAlmostEqual(rect["x"] + rect["width"]/2, width/2, delta=1)
                self.assertAlmostEqual(rect["y"] + rect["height"], height-20, delta=1)
                self.assertLess(rect["x"] + rect["width"], counter["x"])
            page.locator("#deck-prev").click()
            self.assertEqual(page.locator("#deck-counter").inner_text(), "04 / 05")
            browser.close()

    def test_canvas_keys_before_dimension_resolution(self):
        (self.slides/"s01.html").write_text("<h1>First</h1>")
        bad = {"widht": 1080, "height": "invalid"}
        self.theme.write_text(json.dumps({"contract":2, "canvas":bad}))
        result = self.assemble(code=1)
        self.assertEqual(result["code"], "INVALID_THEME")
        self.assertEqual(result["path"], "theme.canvas.widht")
        self.assertEqual(result["allowed_keys"], ["height", "ratio", "width"])
        self.assertFalse(self.index.exists())
        for canvas in ["3:4", {"ratio":"3:4"}, {"width":1080, "height":1440}]:
            self.theme.write_text(json.dumps({"contract":2, "canvas":canvas, "tokens":{"custom":"red"}}))
            result = self.assemble()
            self.assertEqual(result["canvas"]["height"], 1440)
            self.assertEqual(result["effective_tokens"]["--custom"], "red")
        self.theme.write_text(json.dumps({"canvas":bad}))
        self.assertEqual(self.assemble()["canvas"]["width"], 1920)

    def test_combined_page_text_and_compact_format(self):
        center = '<p style="position:absolute;left:880px;top:520px">9 / 10</p>'
        nested = ('<span class="page-num" style="position:absolute;right:70px;bottom:50px">'
                  '<b>09</b> / <i>99</i><span style="display:none">1</span></span>')
        wrapped = nested.replace('class="page-num"', 'class="page-num" data-role="page-num"')
        deck_shell.compose_deck_file([{"html":center+counter} for counter in (nested, wrapped)], self.index)
        report = self.check(code=1)
        self.assertEqual([(e["code"], e["actual"]) for e in report["html"]["chrome_issues"]],
                         [("PAGE_NUMBER_MISMATCH", "09 / 99")] * 2)
        self.assertEqual([len(f["counters"]) for f in report["html"]["chrome_frames"]], [1, 1])
        cfg = {"contract":2, "chrome":{"page":{"format":"{n:02}{N:02}", "x":1720, "y":980}}}
        deck_shell.compose_deck_file([{"html":center}], self.index, cfg)
        good = self.check()
        self.assertEqual(good["html"]["chrome_frames"][0]["counters"][0]["text"], "0101")
        self.index.write_text(self.index.read_text().replace(">0101<", ">1<"))
        self.assertEqual(self.check(code=1)["html"]["chrome_issues"][0]["code"], "PAGE_NUMBER_MISMATCH")

    def test_space_padded_page_format(self):
        cfg = {"contract":2, "chrome":{"page":{"format":"{n:2} / {N:2}", "x":1720, "y":980}}}
        deck_shell.compose_deck_file([{"html":"<p>First</p>"}], self.index, cfg)
        self.assertEqual(self.check()["html"]["chrome_frames"][0]["counters"][0]["text"], "1 / 1")

    def test_hidden_ancestor_raster(self):
        Image.new("RGB", (200, 100), "navy").save(self.web/"shot.png")
        for state, code in (("hidden", 0), ("visible", 1)):
            body = (f'<p>Header</p><div style="content-visibility:{state};width:600px;height:300px;'
                    'position:absolute;top:400px;left:80px"><div><img data-oid="hidden" '
                    'src="shot.png" style="width:600px"></div></div>')
            deck_shell.compose_deck_file([{"html":body}], self.index)
            report = self.check(code=code)
            self.assertEqual(report["delivery_ok"], not code)
            self.assertEqual([issue["code"] for issue in report["html"]["chrome_issues"]],
                             ["IMAGE_UPSCALED"] if code else [])

    def test_not_run(self):
        self.assertEqual(self.check(code=2)["verdict"], "not_run")

    def pages(self):
        self.theme.write_text('{"contract":2,"chrome":{"page":{"x":1700,"y":980}}}')
        for n in [1, 2, 3]:
            (self.slides/f"s{n:02}.html").write_text(
                f'<h1>Page {n}</h1><div data-oid="odd-{n}">0{n} / 03</div>'
                '<span data-role="page-num" data-format="Page {n}"></span>')
        notes = self.root/"notes/speaker-notes.md"
        notes.parent.mkdir()
        notes.write_text("# Notes\n## Slide 01: Start\nApple\n## 第 2 页\nOrange\n## P3\nPear")
        self.assemble()
        return notes

    def test_manage_reorder_delete(self):
        notes = self.pages()
        result = self.manage("--action", "reorder", "--order", "3,1,2")
        self.assertEqual(result["page_numbers"]["projected"], 6)
        self.assertEqual(notes.read_text(), "# Notes\n## P1\nPear\n## Slide 02: Start\nApple\n## 第 3 页\nOrange\n")
        result = self.manage("--action", "delete", "--slides", "2")
        self.assertEqual(result["deleted"], [2])
        self.assertEqual(result["page_numbers"]["projected"], 4)
        self.assertEqual(result["page_numbers"]["unbound"][0], {"oid": "odd-3", "slide": 1, "text": "03 / 03"})
        self.assertNotIn("Apple", notes.read_text())
        self.assertIn("第 2 页", notes.read_text())
        self.assertIn("Page 3", (self.slides/"s01.html").read_text())
        self.assertFalse((self.slides/"s03.html").exists())
        self.assertIn(">02 / 02<", self.index.read_text())
        self.assertIn(">Page 1</span>", self.index.read_text())

    def test_manage_orphans_links_and_legacy(self):
        self.theme.write_text(json.dumps({"global_css": "[data-slide='1']{color:red}[data-slide='2']{color:blue}"}))
        (self.slides/"s01.html").write_text("<p>Old</p>")
        (self.slides/"s02.html").write_text('<a href="#slide-2">Link</a><div class="slide-counter">02 / 02</div>')
        result = self.manage("--action", "delete", "--slides", "1")
        self.assertEqual(result["orphaned_rules"], 1)
        self.assertEqual(result["page_numbers"], {"projected": 1, "unbound": []})
        self.assertIn('href="#slide-1"', self.index.read_text())
        self.assertIn(">01 / 01<", self.index.read_text())
        self.assertIn("[data-slide='-1']", self.theme.read_text())
        again = self.manage("--action", "reorder", "--order", "1")
        self.assertEqual(again["orphaned_rules"], 1)

    def test_nested_counters_and_notes_subheadings(self):
        (self.slides/"s01.html").write_text("<p>Start</p>")
        (self.slides/"s02.html").write_text(
            '<span class="page-num"><b>02</b> / <i>02</i></span>'
            '<span class="page-number">Volume <b>3</b></span>')
        notes = self.root/"notes/speaker-notes.md"
        notes.parent.mkdir()
        notes.write_text("## Slide 1\nStart\n## Slide 2\n### 第 1 章\nStory\n")
        result = self.manage("--action", "delete", "--slides", "1")
        self.assertEqual(result["page_numbers"], {"projected": 1, "unbound": [
            {"slide": 1, "oid": None, "text": "Volume 3"}]})
        self.assertIn("<b>01</b> / <i>01</i>", self.index.read_text())
        self.assertIn("Volume <b>3</b>", self.index.read_text())
        self.assertEqual(notes.read_text(), "## Slide 1\n### 第 1 章\nStory\n")

    def test_invalid_scope_zero_writes(self):
        self.pages()
        before = self.snapshot()
        for action, values in [("delete", []), ("delete", ["1", "1"]), ("delete", ["0"]),
                               ("delete", ["1", "--slides", "2"]), ("delete", ["-2"]), ("delete", ["4"]), ("delete", ["1,2,3"]),
                               ("reorder", ["1", "2"]), ("reorder", ["1,2,2"]), ("reorder", ["1,,2"])]:
            flag = "--order" if action == "reorder" else "--slides"
            res = self.manage("--action", action, flag, *values, code=1)
            self.assertEqual(res["code"], "INVALID_SCOPE")
            self.assertEqual(self.snapshot(), before)

    def test_failed_assembly_and_publish_restore(self):
        self.pages()
        self.theme.write_text('{"contract":2,"soft":"red"}')
        before = self.snapshot()
        self.manage("--action", "delete", "--slides", "2", code=1)
        self.assertEqual(self.snapshot(), before)
        self.theme.write_text("{}")
        old = {k:v for k,v in self.snapshot().items() if v[1] is not None}
        original = Path.replace

        def fail_index(src, dst):
            if dst == self.index:
                raise OSError("index busy")
            return original(src, dst)

        with patch.object(Path, "replace", fail_index), self.assertRaisesRegex(OSError, "index busy"):
            manage_slides.manage(self.root, "slides", "delete", [2])
        self.assertEqual({k:v for k,v in self.snapshot().items() if v[1] is not None}, old)

    def test_drafts_archive_refresh(self):
        refs = self.root/"assets/reference"
        refs.mkdir(parents=True)
        for n in [1, 2, 3]:
            Image.new("RGB", (160, 90), (n*50, 0, 0)).save(refs/f"s{n}.png")
        before = self.snapshot()
        self.manage("--action", "delete", "--slides", "4", code=1, layer="draft")
        self.assertEqual(before, self.snapshot())
        self.manage("--action", "reorder", "--order", "3", "2", "1", layer="draft")
        result = self.manage("--action", "delete", "--slides", "2", layer="draft")
        self.assertTrue((self.root/result["archived"][0]).is_relative_to(refs/"_archive"))
        for name, red in [("s1.png", 150), ("s2.png", 50), ("deck-2x2.png", 150), (self.root/result["archived"][0], 100)]:
            with Image.open(refs/name) as img:
                self.assertEqual(img.getpixel((70, 70))[0], red)

    def test_logo_candidates(self):
        path = self.root/"real.png"
        Image.new("RGB", (60, 30), "navy").save(path)
        (self.root/"blank.svg").write_text('<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"/>')
        Image.new("RGBA", (20, 20), (1, 2, 3, 0)).save(self.root/"transparent.png")
        bad = self.root/"bad.png"
        bad.write_text("not an image")
        for logo in [bad, self.root/"missing.svg"]:
            result = self.cli("brand_ref", "--logo", logo, "--name", "Name", "--colors", "#333333:Ink",
                              "--out-card", self.root/"out.png", code=1)
            self.assertEqual(result["candidates"], [str(path)])
            self.assertFalse((self.root/"out.png").exists())

    def test_crop_bounds(self):
        path, out = self.root/"source.png", self.root/"crop.png"
        Image.new("RGB", (120, 90), "navy").save(path)
        args = ("--src", path, "--bbox", "50,0,60,100", "--coord-space", "pct", "--out", out)
        result = self.cli("crop_asset", *args, code=1)
        self.assertFalse(out.exists())
        self.assertEqual(result["requested_crop_px"], [60, 0, 132, 90])
        self.assertEqual(result["actual_crop_px"], [60, 0, 120, 90])
        result = self.cli("crop_asset", *args, "--clamp")
        self.assertTrue(result["clamped"])
        self.assertEqual(result["size"], [60, 90])
        for raw, actual in [("-10,0,20,100", [0, 0, 12, 90]), ("150,0,20,100", None)]:
            modified = (*args[:3], raw, *args[4:])
            self.assertEqual(self.cli("crop_asset", *modified, code=1)["actual_crop_px"], actual)
            clamped = self.cli("crop_asset", *modified, "--clamp", code=int(actual is None))
            self.assertEqual(clamped["actual_crop_px"], actual)

    def test_slots_exclude_chrome(self):
        self.index.write_text('<section class="slide"><div data-oil-owned="chrome"><div data-media-slot></div></div>'
                              '<div data-media-slot><img data-oil-owned="chrome"></div>'
                              '<div data-media-slot data-slot-id="body"></div></section>')
        slots = fill_media_slot.list_slots(self.root)["slots"]
        self.assertEqual([(s["slot"], s["slot_id"]) for s in slots], [(1, "body")])
