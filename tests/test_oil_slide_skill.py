#!/usr/bin/env python3
"""End-to-end tests for the generalized oil-slide Skill scripts."""
from __future__ import annotations

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from uuid import uuid4

from PIL import Image, ImageDraw, ImageFilter
from pptx import Presentation

REPO_ROOT = Path(__file__).resolve().parent.parent
SKILL_DIR = REPO_ROOT / "oil-slide"
SCRIPTS_DIR = SKILL_DIR / "scripts"


def run_py(script: Path, args: list[str]) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [sys.executable, str(script), *args],
        capture_output=True,
        text=True,
        timeout=90,
    )


class TestBlendCrop(unittest.TestCase):
    def setUp(self) -> None:
        self.directory = Path(self.enterContext(tempfile.TemporaryDirectory()))

    def crop(self, source, bbox, *options):
        src = self.directory / "source.png"
        out = self.directory / "crop.png"
        source.save(src)
        result = run_py(SCRIPTS_DIR / "crop_asset.py", [
            "--src", str(src), "--bbox", bbox, "--coord-space", "native", "--out", str(out), "--json", *options,
        ])
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        with Image.open(out) as crop:
            return crop.copy(), json.loads(result.stdout)

    def test_blend_grows_for_glow_and_reconstructs_it_over_gradient(self) -> None:
        paper = Image.new("RGB", (160, 160))
        paper.putdata([(226 + x // 8, 233 + x // 10, 241 + x // 20) for y in range(160) for x in range(160)])
        glow = Image.new("L", paper.size)
        ImageDraw.Draw(glow).ellipse((55, 55, 105, 105), fill=180)
        source = Image.composite(Image.new("RGB", paper.size, (25, 99, 242)), paper, glow.filter(ImageFilter.GaussianBlur(5)))
        ImageDraw.Draw(source).ellipse((55, 55, 105, 105), fill="#1D3762")

        crop, meta = self.crop(source, "54,54,52,52", "--remove-bg", "blend")

        left, top, right, bottom = meta["crop_px"]
        self.assertGreater(right, 109)
        self.assertEqual(meta["grown_px"]["right"], right - 106)
        self.assertLessEqual(meta["grown_px"]["right"], 8)
        x, y = 108 - left, 80 - top
        self.assertGreater(crop.getpixel((x, y))[3], 0)
        self.assertLess(crop.getpixel((x, y))[3], 255)
        self.assertEqual(crop.getpixel((right - left - 1, y))[3], 0)
        rebuilt = Image.alpha_composite(paper.crop((left, top, right, bottom)).convert("RGBA"), crop)
        for actual, expected in zip(rebuilt.getpixel((x, y))[:3], source.getpixel((108, 80))):
            self.assertAlmostEqual(actual, expected, delta=2)

    def test_blend_keeps_white_icon_opaque(self) -> None:
        for gray in (247, 251, 253):
            with self.subTest(gray=gray):
                source = Image.new("RGB", (100, 100), (gray, gray, gray))
                ImageDraw.Draw(source).rectangle((35, 29, 64, 70), fill="white")

                crop, meta = self.crop(source, "25,20,50,60", "--remove-bg", "blend")

                self.assertEqual(meta["grown_px"], dict.fromkeys(("left", "top", "right", "bottom"), 0))
                self.assertEqual(crop.getpixel((25, 30)), (255, 255, 255, 255))
                self.assertEqual(crop.getpixel((2, 30))[3], 0)

    def test_blend_keeps_source_edge_bleed_opaque(self) -> None:
        source = Image.new("RGB", (110, 110), "#F0F2F6")
        ImageDraw.Draw(source).rectangle((0, 38, 64, 75), fill="navy")

        crop, meta = self.crop(source, "0,29,76,57", "--remove-bg", "blend")

        self.assertEqual(meta["crop_px"][0], 0)
        self.assertEqual(meta["grown_px"]["left"], 0)
        self.assertEqual(crop.getpixel((0, 57 - meta["crop_px"][1])), (0, 0, 128, 255))

    def test_blend_preserves_full_rect_photo(self) -> None:
        for pale in (False, True):
            photo = Image.new("RGB", (72, 60))
            photo.putdata([
                (240 - y // 2, 242 - y // 2, 246 - y // 2) if pale else (x + y, 2 * y + 25, 2 * x + 45)
                for y in range(60) for x in range(72)
            ])
            page = Image.new("RGB", (100, 100), "#F0F2F6")
            page.paste(photo, (15, 20))

            for source, bbox in ((page, "15,20,72,60"), (photo, "0,0,72,60")):
                with self.subTest(bbox=bbox, pale=pale):
                    crop, meta = self.crop(source, bbox, "--remove-bg", "blend")
                    self.assertFalse(meta["has_alpha"])
                    self.assertTrue(all(value == 0 for value in meta["grown_px"].values()))
                    self.assertEqual(crop.mode, photo.mode)
                    self.assertEqual(crop.tobytes(), photo.tobytes())

    def test_blend_growth_preserves_source_alpha(self) -> None:
        source = Image.new("RGBA", (120, 120), "#F0F2F6")
        draw = ImageDraw.Draw(source)
        draw.rectangle((50, 40, 89, 79), fill="navy")
        draw.rectangle((90, 40, 94, 79), fill=(0, 0, 128, 0))

        crop, meta = self.crop(source, "30,30,60,60", "--remove-bg", "blend")

        left, top, right, _ = meta["crop_px"]
        self.assertGreater(right, 92)
        self.assertEqual(crop.getpixel((75 - left, 60 - top))[3], 255)
        self.assertEqual(crop.getpixel((92 - left, 60 - top))[3], 0)

    def test_explicit_none_preserves_legacy_png_bytes(self) -> None:
        source = Image.new("RGB", (100, 100), "#EEF2F8")
        ImageDraw.Draw(source).ellipse((25, 30, 72, 75), fill="navy")
        expected = self.directory / "legacy.png"
        source.crop((25, 30, 72, 75)).save(expected, format="PNG", optimize=True)

        _, meta = self.crop(source, "25,30,47,45", "--remove-bg", "none")

        self.assertNotIn("grown_px", meta)
        self.assertEqual((self.directory / "crop.png").read_bytes(), expected.read_bytes())

    def test_blend_composes_with_mask_and_fade(self) -> None:
        source = Image.new("RGB", (100, 100), "#EEF2F8")
        ImageDraw.Draw(source).rectangle((23, 23, 76, 76), fill="navy")

        crop, _ = self.crop(source, "20,20,60,60", "--remove-bg", "blend", "--mask", "pill", "--fade-edge", "bottom:40")

        self.assertEqual(crop.getpixel((5, 5))[3], 0)
        self.assertEqual(crop.getpixel((30, 25))[3], 255)
        self.assertGreater(crop.getpixel((30, 45))[3], 0)
        self.assertLess(crop.getpixel((30, 45))[3], 255)


class TestOilArtPptSkill(unittest.TestCase):
    def test_brand_ref_svg_and_card(self) -> None:
        svg_path = REPO_ROOT / "tests/fixtures/brand/deepseek.svg"
        self.assertTrue(svg_path.is_file(), f"Missing fixture: {svg_path}")

        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            out_card = tmp_dir / "brand-ref.png"
            out_logo = tmp_dir / "logo-4x.png"

            proc = run_py(
                SCRIPTS_DIR / "brand_ref.py",
                [
                    "--logo",
                    str(svg_path),
                    "--name",
                    "TestBrand",
                    "--colors",
                    "#4D6BFE:Cobalt,#060D1C:Midnight,#EEF2FF:Ice,#FFFFFF:White",
                    "--logo-color",
                    "#4D6BFE",
                    "--out-card",
                    str(out_card),
                    "--out-logo-png",
                    str(out_logo),
                    "--json",
                ],
            )
            self.assertEqual(proc.returncode, 0, msg=proc.stderr)
            payload = json.loads(proc.stdout.strip().splitlines()[-1])
            self.assertTrue(out_card.is_file())
            self.assertTrue(out_logo.is_file())

            with Image.open(out_card) as card_im:
                self.assertEqual(card_im.size, (1280, 720))

            with Image.open(out_logo) as logo_im:
                self.assertEqual(logo_im.mode, "RGBA")
                w, h = logo_im.size
                self.assertGreater(w, 100)
                self.assertGreater(h, 50)
                self.assertLess(h, w, "Tightly cropped whale SVG should be wider than tall")
                alpha_extrema = logo_im.getchannel("A").getextrema()
                self.assertEqual(alpha_extrema, (0, 255))
            self.assertEqual(payload["logo"]["size"], [w, h])

    def test_prepare_plate_ref_and_stitch(self) -> None:
        src_cover = REPO_ROOT / "tests/fixtures/reference/s1-cover.webp"
        ref_imgs = [
            REPO_ROOT / "tests/fixtures/reference/s1-cover.webp",
            REPO_ROOT / "tests/fixtures/reference/s2-gradient.webp",
            REPO_ROOT / "tests/fixtures/reference/s3-moe-matrix-v2.webp",
            REPO_ROOT / "tests/fixtures/reference/s4-rl-evidence.webp",
        ]
        for p in ref_imgs:
            self.assertTrue(p.is_file(), f"Missing fixture: {p}")

        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            ref_jpg = tmp_dir / "s1-ref.jpg"
            proc_ref = run_py(
                SCRIPTS_DIR / "prepare_plate.py",
                ["prepare-ref", str(src_cover), "--out", str(ref_jpg), "--max-bytes", "1950000", "--json"],
            )
            self.assertEqual(proc_ref.returncode, 0, msg=proc_ref.stderr)
            self.assertTrue(ref_jpg.is_file())
            self.assertLessEqual(ref_jpg.stat().st_size, 1950000)

            grid_png = tmp_dir / "overview.png"
            proc_stitch = run_py(
                SCRIPTS_DIR / "prepare_plate.py",
                [
                    "stitch",
                    *[str(p) for p in ref_imgs],
                    "--out",
                    str(grid_png),
                    "--cols",
                    "2",
                    "--tile-width",
                    "640",
                    "--pad",
                    "20",
                    "--json",
                ],
            )
            self.assertEqual(proc_stitch.returncode, 0, msg=proc_stitch.stderr)
            self.assertTrue(grid_png.is_file())
            with Image.open(grid_png) as grid_im:
                # 2 cols * 640 + 3 * 20 = 1340 wide
                self.assertEqual(grid_im.size[0], 1340)

    def test_render_gradient_dark_and_light(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            dark_png = tmp_dir / "dark.png"
            light_png = tmp_dir / "light.png"

            p_dark = run_py(
                SCRIPTS_DIR / "render_gradient.py",
                [
                    "--base",
                    "#050B18",
                    "--mid",
                    "#091632",
                    "--glow",
                    "#102A66",
                    "--focus",
                    "0.72,0.40",
                    "--size",
                    "1920x1080",
                    "--out",
                    str(dark_png),
                    "--json",
                ],
            )
            self.assertEqual(p_dark.returncode, 0, msg=p_dark.stderr)
            with Image.open(dark_png) as im_d:
                im_dark = im_d.convert("RGB")
                self.assertEqual(im_dark.size, (1920, 1080))
                # Focal point (72%, 40%) should be brighter in blue channel than top-left corner (0, 0)
                corner_b = im_dark.getpixel((5, 5))[2]
                focal_b = im_dark.getpixel((int(1920 * 0.72), int(1080 * 0.40)))[2]
                self.assertGreater(focal_b, corner_b)

            p_light = run_py(
                SCRIPTS_DIR / "render_gradient.py",
                [
                    "--base",
                    "#ECEFE5",
                    "--mid",
                    "#F4F3EB",
                    "--glow",
                    "#FAF8F1",
                    "--focus",
                    "0.50,0.45",
                    "--size",
                    "1920x1080",
                    "--out",
                    str(light_png),
                    "--json",
                ],
            )
            self.assertEqual(p_light.returncode, 0, msg=p_light.stderr)
            with Image.open(light_png) as im_l:
                im_light = im_l.convert("RGB")
                self.assertEqual(im_light.size, (1920, 1080))
                corner_r = im_light.getpixel((5, 5))[0]
                focal_r = im_light.getpixel((960, 486))[0]
                self.assertGreater(focal_r, corner_r)

    def test_verify_deck_interactive_viewport_scaling_guard(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            spec_file = tmp_dir / "spec.json"
            spec_file.write_text(
                json.dumps({"canvas": {"width": 1920, "height": 1080}, "slides": [{"id": "s1", "tier": "T3"}]}),
                encoding="utf-8",
            )

            # Case A: Broken CSS calc(100vw / 1920) inside scale() -> unscaled 1920x1080 overflows 1120x680
            bad_calc_html = tmp_dir / "bad-calc.html"
            bad_calc_html.write_text(
                """<!DOCTYPE html><html><head><meta charset="utf-8"><style>
                html, body { margin: 0; width: 100%; height: 100%; overflow: hidden; }
                .deck-stage { width: 1920px; height: 1080px; transform: scale(min(calc(100vw / 1920), calc(100vh / 1080))); transform-origin: top left; }
                .slide { width: 1920px; height: 1080px; }
                </style></head><body><main><div class="deck-stage"><section class="slide is-active" data-slide="1">Bad Calc</section></div></main></body></html>""",
                encoding="utf-8",
            )
            r_bad_calc = run_py(
                SCRIPTS_DIR / "verify_deck.py",
                ["--spec", str(spec_file), "--html", str(bad_calc_html), "--out-dir", str(tmp_dir / "out-calc"), "--json"],
            )
            self.assertNotEqual(r_bad_calc.returncode, 0)
            rep_calc = json.loads(r_bad_calc.stdout)
            self.assertFalse(rep_calc["ok"])
            self.assertTrue(any("stage-overflow" in msg for msg in rep_calc["html"]["issues"]))

            # Case B: Flexbox shrink squaring (.deck-stage inside display: flex without flex-shrink: 0)
            bad_flex_html = tmp_dir / "bad-flex.html"
            bad_flex_html.write_text(
                """<!DOCTYPE html><html><head><meta charset="utf-8"><style>
                html, body { margin: 0; width: 100%; height: 100%; overflow: hidden; }
                main { width: 100vw; height: 100vh; display: flex; align-items: center; justify-content: center; }
                .deck-stage { width: 1920px; height: 1080px; transform-origin: center center; }
                .slide { width: 100%; height: 100%; }
                </style></head><body><main><div class="deck-stage" id="stage"><section class="slide is-active" data-slide="1">Bad Flex</section></div></main>
                <script>
                function fit(){ const s = Math.min(innerWidth/1920, innerHeight/1080); document.getElementById('stage').style.transform = `scale(${s})`; }
                fit(); addEventListener('resize', fit);
                </script></body></html>""",
                encoding="utf-8",
            )
            r_bad_flex = run_py(
                SCRIPTS_DIR / "verify_deck.py",
                ["--spec", str(spec_file), "--html", str(bad_flex_html), "--out-dir", str(tmp_dir / "out-flex"), "--json"],
            )
            self.assertNotEqual(r_bad_flex.returncode, 0)
            rep_flex = json.loads(r_bad_flex.stdout)
            self.assertFalse(rep_flex["ok"])
            self.assertTrue(any("stage-overflow" in msg for msg in rep_flex["html"]["issues"]))

            # Case C: Proper absolute centered stage + JS scale() + favicon 204 zero console errors
            good_html = tmp_dir / "good.html"
            good_html.write_text(
                """<!DOCTYPE html><html><head><meta charset="utf-8"><style>
                html, body { margin: 0; width: 100%; height: 100%; overflow: hidden; background: #111; color: #fff; }
                main { position: relative; width: 100vw; height: 100vh; overflow: hidden; }
                .deck-stage { position: absolute; left: 50%; top: 50%; width: 1920px; height: 1080px; transform-origin: center center; }
                .slide { position: absolute; inset: 0; width: 1920px; height: 1080px; color: #fff; }
                </style></head><body><main><div class="deck-stage" id="stage"><section class="slide is-active" data-slide="1">Good Stage</section></div></main>
                <script>
                function fit(){
                  const params = new URLSearchParams(location.search);
                  const stage = document.getElementById('stage');
                  const s = params.has('slide') ? 1 : Math.min(innerWidth/1920, innerHeight/1080);
                  stage.style.transform = `translate(-50%, -50%) scale(${s})`;
                }
                fit(); addEventListener('resize', fit);
                </script></body></html>""",
                encoding="utf-8",
            )
            r_good = run_py(
                SCRIPTS_DIR / "verify_deck.py",
                ["--spec", str(spec_file), "--html", str(good_html), "--out-dir", str(tmp_dir / "out-good"), "--json"],
            )
            self.assertEqual(r_good.returncode, 0, msg=r_good.stderr + r_good.stdout)
            rep_good = json.loads(r_good.stdout)
            self.assertTrue(rep_good["ok"])
            self.assertEqual(rep_good["html"]["issues"], [])
            self.assertEqual(rep_good["html"]["slides"][0]["console_errors"], [])
            vp = rep_good["html"]["interactive_viewport_check"]
            self.assertEqual(vp["console_errors"], [])
            self.assertAlmostEqual(vp["stageRect"]["width"], 1120.0, delta=1.5)
            self.assertAlmostEqual(vp["stageRect"]["height"], 630.0, delta=1.5)

    def test_deck_shell_assembler_and_fast_skip_pptx_verify(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            # 1) Test --input single JSON assembly (sans + serif font styles)
            payload = {
                "title": "Deck Shell Test",
                "theme": {
                    "font_style": "sans",
                    "polarity": "light",
                    "bg": "#F4EFE3",
                    "ink": "#201C10",
                    "accent": "#2B411C",
                    "header": {
                        "brand_name": "TEST STUDIO",
                        "top": 56,
                        "left": 112,
                        "right": 112,
                    },
                },
                "slides": [
                    {
                        "slide_number": 1,
                        "bg": "#F4EFE3",
                        "tier": "T1",
                        "css": ".s1-wrap { position: absolute; left: 112px; top: 320px; width: 760px; } .s1-h1 { font-family: var(--font-display); font-size: 92px; font-weight: 800; margin: 0; }",
                        "html": '<div class="s1-wrap"><h1 class="s1-h1">测试封面标题</h1></div>',
                    },
                    {
                        "slide_number": 2,
                        "bg": "radial-gradient(circle at 70% 40%, #FAF5E6 0%, #EFE6D1 100%)",
                        "tier": "T2",
                        "css": ".s2-wrap { position: absolute; left: 112px; top: 240px; } .s2-kpi { font-family: var(--font-num); font-size: 120px; font-weight: 900; }",
                        "html": '<div class="s2-wrap"><h2>第二页核心观点</h2><div class="s2-kpi">98%</div></div>',
                    },
                ],
            }
            in_json = tmp_dir / "fragments.json"
            in_json.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
            out_html = tmp_dir / "web" / "index.html"

            proc = run_py(
                SCRIPTS_DIR / "deck_shell.py",
                ["--input", str(in_json), "--out", str(out_html), "--json"],
            )
            self.assertEqual(proc.returncode, 0, msg=proc.stderr + proc.stdout)
            res = json.loads(proc.stdout)
            self.assertTrue(res["ok"])
            self.assertEqual(res["slide_count"], 2)
            self.assertEqual(res["warnings"], [])
            html_txt = out_html.read_text(encoding="utf-8")
            self.assertLess(html_txt.find("HiraginoSansGB-W6"), html_txt.find("PingFangSC-Semibold"))
            self.assertIn("SFProDisplay-Bold", html_txt)
            self.assertIn("SFProDisplay-Semibold", html_txt)
            self.assertNotIn("AvenirNext-Heavy", html_txt)
            self.assertIn("STSongti-SC-Black", html_txt)
            self.assertIn("01 / 02", html_txt)
            self.assertIn("02 / 02", html_txt)
            self.assertIn("fitStage", html_txt)
            self.assertNotIn("calc(100vw", html_txt)

            # 2) Test --slides-dir parallel fragment directory assembly (serif mode)
            frag_dir = tmp_dir / "frags"
            frag_dir.mkdir()
            (frag_dir / "s2.json").write_text(
                json.dumps({"slide_number": 2, "bg": "#060D1C", "html": "<h2>Second</h2>"}),
                encoding="utf-8",
            )
            (frag_dir / "s1.json").write_text(
                json.dumps({"slide_number": 1, "bg": "#060D1C", "html": "<h1>First</h1>"}),
                encoding="utf-8",
            )
            theme_file = tmp_dir / "theme.json"
            theme_file.write_text(json.dumps({"font_style": "serif", "polarity": "dark", "bg": "#060D1C"}), encoding="utf-8")
            out_serif = tmp_dir / "serif.html"
            proc_dir = run_py(
                SCRIPTS_DIR / "deck_shell.py",
                ["--slides-dir", str(frag_dir), "--theme", str(theme_file), "--out", str(out_serif), "--json"],
            )
            self.assertEqual(proc_dir.returncode, 0, msg=proc_dir.stderr + proc_dir.stdout)
            serif_txt = out_serif.read_text(encoding="utf-8")
            self.assertLess(serif_txt.find("<h1>First</h1>"), serif_txt.find("<h2>Second</h2>"))

            # 3) Fast HTML-only verify_deck.py --skip-pptx WITHOUT --spec!
            verify_out = tmp_dir / "verify"
            proc_ver = run_py(
                SCRIPTS_DIR / "verify_deck.py",
                ["--html", str(out_html), "--out-dir", str(verify_out), "--skip-pptx", "--json"],
            )
            self.assertEqual(proc_ver.returncode, 0, msg=proc_ver.stderr + proc_ver.stdout)
            vrep = json.loads(proc_ver.stdout)
            self.assertTrue(vrep["ok"])
            self.assertTrue(vrep["skip_pptx"])
            self.assertEqual(vrep["slide_count"], 2)
            self.assertEqual(vrep["html"]["issues"], [])
            vp = vrep["html"]["interactive_viewport_check"]
            self.assertAlmostEqual(vp["stageRect"]["width"], 1120.0, delta=1.5)
            self.assertAlmostEqual(vp["stageRect"]["height"], 630.0, delta=1.5)

    def test_measure_reference_deck_ignores_overviews_and_keeps_file_numbers(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            ref_dir = Path(tmp) / "assets" / "reference"
            ref_dir.mkdir(parents=True)
            overview = Image.new("RGB", (480, 450))
            for number in range(1, 16):
                color = (220 + number, 230, 245)
                image = Image.new("RGB", (480, 270), color)
                ImageDraw.Draw(image).text((30, 60), f"Slide {number}", fill="black")
                image.save(ref_dir / f"s{number}.png")
                row, col = divmod(number - 1, 3)
                overview.paste(image.resize((160, 90)), (col * 160, row * 90))
            for name in ("deck-3x5.png", "deck-2x2.png", "deck-4x4.png", "overview-3x5.png",
                         "deck-4x4.webp", "overview-3x5.jpg",
                         "contact-sheet.jpeg", "style-ref.png", "swatch.webp", "bg-plate.jpg", "s3.full.webp"):
                overview.save(ref_dir / name)
            overview.save(ref_dir / "slide-3.jpg")

            report = run_py(SCRIPTS_DIR / "measure_slide_layout.py", ["--ref-dir", str(ref_dir), "--json"])
            self.assertEqual(report.returncode, 0, report.stderr)
            measured = json.loads(report.stdout)
            self.assertEqual(measured["slide_count"], 15)
            self.assertEqual(
                [(row["slide"], Path(row["file"]).name, row["bg_hex"]) for row in measured["slides"]],
                [(n, f"s{n}.png", f"#{220 + n:02X}E6F5") for n in range(1, 16)],
            )

    def test_verify_pairs_sparse_refs_and_blocks_embedded_overviews(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            ref_dir = Path(tmp)
            names = ["s1.png", "slide-3.jpg", "deck-3x5.png", "deck-2x2.png",
                     "deck-4x4.webp", "overview-3x5.jpg", "contact-sheet.jpeg", "bg-plate.png"]
            for name in names:
                Image.new("RGB", (480, 270), "white").save(ref_dir / name)
            proc = subprocess.run(
                [sys.executable, "-c",
                 "import json, sys; from pathlib import Path; "
                 "from deck_shell import find_baked_reference_embeds; "
                 "from verify_deck import find_reference_images; "
                 "print(json.dumps(["
                 "[p.name if p else None for p in find_reference_images(Path(sys.argv[1]), 4)],"
                 "find_baked_reference_embeds(sys.argv[2])]))",
                 str(ref_dir), " ".join(f"assets/reference/{name}" for name in names)],
                cwd=SCRIPTS_DIR, text=True, capture_output=True, check=True,
            )
            paired, baked = json.loads(proc.stdout)
            self.assertEqual(paired, ["s1.png", None, "slide-3.jpg", None])
            self.assertEqual(baked, sorted(f"assets/reference/{name}" for name in names[:-1]))

    def test_measure_explicit_and_sparse_refs_use_filename_page_numbers(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            ref_dir = Path(tmp)
            names = ["slide-7.png", "01.png", "s12-cover.png"]
            for name in names:
                Image.new("RGB", (480, 270), "white").save(ref_dir / name)
            for args in (["--ref-dir", str(ref_dir)], [str(ref_dir / name) for name in names]):
                with self.subTest(args=args):
                    report = run_py(SCRIPTS_DIR / "measure_slide_layout.py", [*args, "--json"])
                    self.assertEqual(report.returncode, 0, report.stderr)
                    self.assertEqual(
                        {row["slide"]: Path(row["file"]).name for row in json.loads(report.stdout)["slides"]},
                        {1: "01.png", 7: "slide-7.png", 12: "s12-cover.png"},
                    )

    def test_measure_slide_layout_light_and_dark(self) -> None:
        from PIL import ImageDraw

        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            light_dir = tmp_dir / "light_refs"
            light_dir.mkdir()

            # Synthetic 1536x864 light warm-paper slide with header, 2-line headline, and right visual bleed
            s1 = Image.new("RGB", (1536, 864), (244, 239, 227))  # #F4EFE3
            d1 = ImageDraw.Draw(s1)
            d1.rectangle([72, 48, 280, 78], fill=(32, 28, 16))       # top-left logo lockup
            d1.rectangle([1392, 54, 1464, 72], fill=(32, 28, 16))    # top-right page counter
            d1.rectangle([72, 280, 620, 344], fill=(32, 28, 16))     # headline line 1 (80px @ 1920)
            d1.rectangle([72, 368, 560, 432], fill=(32, 28, 16))     # headline line 2 (80px @ 1920)
            d1.rectangle([820, 120, 1536, 864], fill=(64, 112, 44))  # right-bleeding olive visual
            s1.save(light_dir / "s1.png")

            skel_out = tmp_dir / "verify" / "layout-skeleton.json"
            proc = run_py(
                SCRIPTS_DIR / "measure_slide_layout.py",
                ["--ref-dir", str(light_dir), "--out", str(skel_out), "--json"],
            )
            self.assertEqual(proc.returncode, 0, msg=proc.stderr + proc.stdout)
            self.assertTrue(skel_out.is_file())
            rep = json.loads(proc.stdout)
            self.assertTrue(rep["ok"])
            self.assertEqual(rep["slide_count"], 1)
            self.assertLess(rep["elapsed_ms"], 1000.0)
            self.assertEqual(rep["deck_summary"]["polarity"], "light")
            self.assertEqual(rep["deck_summary"]["dominant_bg_hex"], "#F4EFE3")
            s1_rep = rep["slides"][0]
            self.assertTrue(s1_rep["layout"]["has_right_visual_bleed"])
            self.assertIsNotNone(s1_rep["header"]["logo_bbox"])
            self.assertIsNotNone(s1_rep["header"]["page_num_bbox"])
            self.assertEqual(s1_rep["typography"]["headline_lines"], 2)
            self.assertGreaterEqual(s1_rep["typography"]["headline_est_font_px"], 70)

            # Synthetic dark slide polarity check
            dark_path = tmp_dir / "dark_s1.png"
            s_dark = Image.new("RGB", (1536, 864), (6, 13, 28))  # #060D1C
            d2 = ImageDraw.Draw(s_dark)
            d2.rectangle([90, 52, 240, 78], fill=(244, 247, 251))
            d2.rectangle([90, 260, 740, 324], fill=(244, 247, 251))
            d2.rectangle([90, 420, 500, 460], fill=(77, 107, 254))  # #4D6BFE cobalt accent
            s_dark.save(dark_path)

            proc_dark = run_py(
                SCRIPTS_DIR / "measure_slide_layout.py",
                [str(dark_path), "--json"],
            )
            self.assertEqual(proc_dark.returncode, 0, msg=proc_dark.stderr + proc_dark.stdout)
            drep = json.loads(proc_dark.stdout)
            self.assertEqual(drep["deck_summary"]["polarity"], "dark")
            self.assertEqual(drep["deck_summary"]["dominant_bg_hex"], "#060D1C")

    def test_verify_deck_fidelity_blocks_faded_restorations(self) -> None:
        from PIL import ImageDraw
        if str(SCRIPTS_DIR) not in sys.path:
            sys.path.insert(0, str(SCRIPTS_DIR))
        import verify_deck as vd

        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)

            def _make_slide_img(
                path: Path,
                bg_rgb: tuple[int, int, int],
                hl_h: int = 96,
                hl_step: int = 1,
                hl_duty: tuple[int, int] | None = None,
                textured: bool = False,
            ) -> Path:
                im = Image.new("RGB", (960, 540), bg_rgb)
                if textured:
                    px = im.load()
                    for y in range(540):
                        for x in range(960):
                            delta = ((x * 7 + y * 13) % 15) - 7
                            px[x, y] = (
                                max(0, min(255, bg_rgb[0] + delta)),
                                max(0, min(255, bg_rgb[1] + delta)),
                                max(0, min(255, bg_rgb[2] + delta)),
                            )
                draw = ImageDraw.Draw(im)
                # Draw headline at y=110 (220px @ 1920x1080), height = hl_h // 2 at 960x540
                h_half = max(8, hl_h // 2)
                for row in range(110, 110 + h_half):
                    if hl_duty is not None:
                        num, den = hl_duty
                        if ((row - 110) % den) < num:
                            draw.line([(56, row), (420, row)], fill=(28, 42, 36))
                    elif (row - 110) % hl_step == 0:
                        draw.line([(56, row), (420, row)], fill=(28, 42, 36))
                im.save(path)
                return path

            ref_mustard = _make_slide_img(
                tmp_dir / "ref-mustard.png",
                bg_rgb=(244, 206, 136),  # #F4CE88 mustard
                hl_h=128,
            )
            html_faithful = _make_slide_img(
                tmp_dir / "html-faithful.png",
                bg_rgb=(244, 206, 136),
                hl_h=124,
            )
            prompt_p = tmp_dir / "s1.txt"
            prompt_p.write_text(
                "【文字】逐字渲染，每条只出现一次，不要多余文字：\n"
                "[左上角小标签] 先说结论\n"
                "[主标题] 远程最贵的成本不是网速是等待\n"
                "[正文] 不知道找谁不知道做到哪了\n"
                "[页码] 01\n",
                encoding="utf-8",
            )
            html_p = tmp_dir / "index.html"
            html_p.write_text(
                '<section class="slide" data-slide="1">'
                "<div>先说结论</div><h1>远程最贵的成本不是网速是等待</h1>"
                "<p>不知道找谁不知道做到哪了</p><div>01</div></section>",
                encoding="utf-8",
            )

            # 1) Faithful restoration passes all 3 checks
            ok_rep = vd.evaluate_slide_fidelity(
                slide_idx=1,
                ref_path=ref_mustard,
                html_shot_path=html_faithful,
                html_path=html_p,
                prompt_path=prompt_p,
            )
            self.assertTrue(ok_rep["ok"], msg=ok_rep)
            self.assertEqual(ok_rep["fidelity_issues"], [])

            # 2) Background colour mismatch (mustard -> pale cream, ΔE > 12) & textured -> flat
            html_cream = _make_slide_img(
                tmp_dir / "html-cream.png",
                bg_rgb=(243, 232, 209),  # #F3E8D1 pale cream
                hl_h=124,
            )
            bg_rep = vd.evaluate_slide_fidelity(
                slide_idx=1,
                ref_path=ref_mustard,
                html_shot_path=html_cream,
            )
            self.assertFalse(bg_rep["ok"])
            self.assertTrue(any("background-mismatch" in m and "bg_image" in m for m in bg_rep["fidelity_issues"]))

            ref_textured = _make_slide_img(
                tmp_dir / "ref-tex.png",
                bg_rgb=(240, 220, 180),
                hl_h=120,
                textured=True,
            )
            html_flat = _make_slide_img(
                tmp_dir / "html-flat.png",
                bg_rgb=(240, 220, 180),
                hl_h=120,
                textured=False,
            )
            tex_rep = vd.evaluate_slide_fidelity(
                slide_idx=1,
                ref_path=ref_textured,
                html_shot_path=html_flat,
            )
            self.assertFalse(tex_rep["ok"])
            self.assertTrue(any("background-mismatch" in m and "纸纹" in m for m in tex_rep["fidelity_issues"]))

            # 3) Headline scale mismatch (< 80% height), light-weight Chinese allowance (0.55–0.70),
            #    and severe ink collapse (< 55% density)
            html_small_hl = _make_slide_img(
                tmp_dir / "html-small-hl.png",
                bg_rgb=(244, 206, 136),
                hl_h=76,  # ~59% of 128px
            )
            hl_rep = vd.evaluate_slide_fidelity(
                slide_idx=1,
                ref_path=ref_mustard,
                html_shot_path=html_small_hl,
            )
            self.assertFalse(hl_rep["ok"])
            self.assertTrue(any("headline-scale" in m and "headline_px" in m for m in hl_rep["fidelity_issues"]))

            # Refined light-weight Chinese headline (300–500): ~60% ink density at full height passes
            html_light_hl = _make_slide_img(
                tmp_dir / "html-light-hl.png",
                bg_rgb=(244, 206, 136),
                hl_h=124,
                hl_duty=(3, 5),  # 60% ink density (>= 0.55, < legacy 0.70)
            )
            light_rep = vd.evaluate_slide_fidelity(
                slide_idx=1,
                ref_path=ref_mustard,
                html_shot_path=html_light_hl,
            )
            self.assertTrue(light_rep["ok"], msg=light_rep)
            self.assertEqual(light_rep["fidelity_issues"], [])

            html_thin_hl = _make_slide_img(
                tmp_dir / "html-thin-hl.png",
                bg_rgb=(244, 206, 136),
                hl_h=124,
                hl_step=2,  # 50% ink density (< 0.55) -> still blocked
            )
            thin_rep = vd.evaluate_slide_fidelity(
                slide_idx=1,
                ref_path=ref_mustard,
                html_shot_path=html_thin_hl,
            )
            self.assertFalse(thin_rep["ok"])
            self.assertTrue(any("headline-scale" in m and "墨量" in m for m in thin_rep["fidelity_issues"]))

            # 4) Extra text check (> 30% more visible chars than prompts/s1.txt)
            html_extra = tmp_dir / "index-extra.html"
            html_extra.write_text(
                '<section class="slide" data-slide="1">'
                "<div>先说结论</div><h1>远程最贵的成本不是网速是等待</h1>"
                "<p>不知道找谁不知道做到哪了</p>"
                "<p>工具解决能不能连上，习惯解决要不要等，这是设计稿没有的额外段落。</p>"
                "<div>01</div></section>",
                encoding="utf-8",
            )
            extra_rep = vd.evaluate_slide_fidelity(
                slide_idx=1,
                ref_path=ref_mustard,
                html_shot_path=html_faithful,
                html_path=html_extra,
                prompt_path=prompt_p,
            )
            self.assertFalse(extra_rep["ok"])
            self.assertTrue(any("extra-text" in m and "多出设计稿没有的文字" in m for m in extra_rep["fidelity_issues"]))

    def test_brand_ref_strips_solid_box_logo_and_builds_variants(self) -> None:
        from PIL import ImageDraw

        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            # Simulate an opaque black-box logo sticker (white mark on solid #0B0B0D)
            logo_in = tmp_dir / "blackbox-logo.png"
            im = Image.new("RGBA", (240, 80), (11, 11, 13, 255))
            draw = ImageDraw.Draw(im)
            draw.ellipse([24, 16, 72, 64], fill=(252, 252, 255, 255))
            draw.rectangle([88, 28, 212, 52], fill=(252, 252, 255, 255))
            im.save(logo_in)

            out_card = tmp_dir / "brand-ref.png"
            out_logo = tmp_dir / "logo-clean.png"
            proc = run_py(
                SCRIPTS_DIR / "brand_ref.py",
                [
                    "--logo", str(logo_in),
                    "--name", "TestBrand",
                    "--colors", "#FF4D4F:Coral,#111827:Ink",
                    "--out-card", str(out_card),
                    "--out-logo-png", str(out_logo),
                    "--json",
                ],
            )
            self.assertEqual(proc.returncode, 0, msg=proc.stderr + proc.stdout)
            meta = json.loads(proc.stdout)
            logo_meta = meta["logo"]
            self.assertTrue(logo_meta["bg_stripped"])
            self.assertEqual(logo_meta["logo_tone"], "light_mono")
            self.assertTrue(out_logo.is_file())
            self.assertTrue((tmp_dir / "logo-dark.png").is_file())
            self.assertTrue((tmp_dir / "logo-light.png").is_file())
            # Stripped logo has transparent pixels (min alpha == 0)
            self.assertEqual(logo_meta["alpha_extrema"][0], 0)
            # Dark variant has dark ink pixels where opaque
            dark_logo = Image.open(tmp_dir / "logo-dark.png").convert("RGBA")
            w, h = dark_logo.size
            opaque_max_rgb = [
                max(dark_logo.getpixel((x, y))[:3])
                for y in range(0, h, max(1, h // 12))
                for x in range(0, w, max(1, w // 12))
                if dark_logo.getpixel((x, y))[3] > 200
            ]
            self.assertTrue(opaque_max_rgb)
            self.assertLess(max(opaque_max_rgb), 60)

            # Full-color / multi-tone app icon (white rounded square + dark line-art + small red dot)
            # MUST remain "color" and NEVER be flattened into a solid black silhouette square!
            app_icon = tmp_dir / "app-icon.png"
            im_app = Image.new("RGBA", (256, 256), (0, 0, 0, 0))
            da = ImageDraw.Draw(im_app)
            da.rounded_rectangle([8, 8, 248, 248], radius=48, fill=(252, 252, 252, 255))
            da.ellipse([64, 64, 192, 192], outline=(18, 20, 24, 255), width=10)
            da.ellipse([186, 44, 214, 72], fill=(246, 82, 64, 255))
            im_app.save(app_icon)

            app_out_card = tmp_dir / "app-brand-ref.png"
            app_out_logo = tmp_dir / "app-out" / "logo-4x.png"
            proc_app = run_py(
                SCRIPTS_DIR / "brand_ref.py",
                [
                    "--logo", str(app_icon),
                    "--name", "Oil Studio",
                    "--colors", "#F5F5F7:Surface,#111214:Ink,#F65240:Accent",
                    "--out-card", str(app_out_card),
                    "--out-logo-png", str(app_out_logo),
                    "--json",
                ],
            )
            self.assertEqual(proc_app.returncode, 0, msg=proc_app.stderr + proc_app.stdout)
            app_meta = json.loads(proc_app.stdout)["logo"]
            self.assertEqual(app_meta["logo_tone"], "color", app_meta)
            self.assertEqual(Path(app_meta["recommended_for_light_bg"]).name, "logo-4x.png")
            self.assertFalse((tmp_dir / "app-out" / "logo-dark.png").exists())

    def test_crop_asset_coords_pill_fade_and_remove_bg(self) -> None:
        from PIL import ImageDraw

        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            # 1536x864 reference image (0.8x of 1920x1080)
            src = tmp_dir / "s4.png"
            im = Image.new("RGB", (1536, 864), (255, 255, 255))
            draw = ImageDraw.Draw(im)
            # Draw a colored portrait block inside the region corresponding to 1920x1080 bbox (1000, 100, 500, 800)
            # In 1536x864 native coords: x0=800, y0=80, x1=1200, y1=720 (size 400x640)
            draw.rectangle([840, 120, 1160, 680], fill=(180, 60, 45))
            im.save(src)

            # 1) 1920x1080 scaling + pill mask (stadium capsule: both top & bottom corners transparent)
            pill_out = tmp_dir / "crops" / "pill.png"
            proc_pill = run_py(
                SCRIPTS_DIR / "crop_asset.py",
                [
                    "--src", str(src),
                    "--bbox", "1000,100,500,800",
                    "--coord-space", "1920x1080",
                    "--mask", "pill",
                    "--out", str(pill_out),
                    "--json",
                ],
            )
            self.assertEqual(proc_pill.returncode, 0, msg=proc_pill.stderr + proc_pill.stdout)
            meta_pill = json.loads(proc_pill.stdout.strip().splitlines()[-1])
            self.assertTrue(meta_pill["ok"])
            self.assertEqual(meta_pill["size"], [400, 640])
            self.assertEqual(meta_pill["crop_px"], [800, 80, 1200, 720])
            self.assertEqual(meta_pill["mode"], "RGBA")
            self.assertTrue(meta_pill["has_alpha"])
            with Image.open(pill_out) as pim:
                self.assertEqual(pim.format, "PNG")
                self.assertEqual(pim.mode, "RGBA")
                # All 4 extreme corners outside stadium radius must be transparent
                self.assertEqual(pim.getpixel((0, 0))[3], 0)
                self.assertEqual(pim.getpixel((399, 0))[3], 0)
                self.assertEqual(pim.getpixel((0, 639))[3], 0)
                self.assertEqual(pim.getpixel((399, 639))[3], 0)
                # Center must be fully opaque
                self.assertEqual(pim.getpixel((200, 320))[3], 255)

            # 2) fade_edge="bottom:30" smooth alpha gradient
            fade_out = tmp_dir / "crops" / "fade.png"
            proc_fade = run_py(
                SCRIPTS_DIR / "crop_asset.py",
                [
                    "--src", str(src),
                    "--bbox", "1000,100,500,800",
                    "--coord-space", "1920x1080",
                    "--fade-edge", "bottom:30",
                    "--out", str(fade_out),
                    "--json",
                ],
            )
            self.assertEqual(proc_fade.returncode, 0, msg=proc_fade.stderr + proc_fade.stdout)
            with Image.open(fade_out) as fim:
                self.assertEqual(fim.mode, "RGBA")
                # Top & middle remain opaque; mid-fade is intermediate; bottom edge fades to 0
                self.assertEqual(fim.getpixel((200, 50))[3], 255)
                self.assertEqual(fim.getpixel((200, 400))[3], 255)
                mid_fade_a = fim.getpixel((200, 640 - 96))[3]
                self.assertGreater(mid_fade_a, 20)
                self.assertLess(mid_fade_a, 235)
                self.assertEqual(fim.getpixel((200, 639))[3], 0)

            # 3) remove_bg="white" strips white outer border while preserving inner colored block
            rmbg_out = tmp_dir / "crops" / "rmbg.png"
            proc_rmbg = run_py(
                SCRIPTS_DIR / "crop_asset.py",
                [
                    "--src", str(src),
                    "--bbox", "1000,100,500,800",
                    "--coord-space", "1920x1080",
                    "--remove-bg", "white",
                    "--out", str(rmbg_out),
                    "--json",
                ],
            )
            self.assertEqual(proc_rmbg.returncode, 0, msg=proc_rmbg.stderr + proc_rmbg.stdout)
            with Image.open(rmbg_out) as rim:
                self.assertEqual(rim.mode, "RGBA")
                self.assertEqual(rim.getpixel((5, 5))[3], 0)
                self.assertEqual(rim.getpixel((394, 634))[3], 0)
                self.assertEqual(rim.getpixel((200, 320))[3], 255)

    def test_deck_shell_bg_image_and_solid_data_bg_fallback(self) -> None:
        import re

        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            payload = {
                "title": "Backdrop Deck",
                "theme": {
                    "polarity": "dark",
                    "bg": "#0A0A0A",
                    "bg_image": "../assets/plates/shared-nebula.png",
                },
                "slides": [
                    {
                        "slide_number": 1,
                        "bg": "#0A0A0A",
                        "bg_image": "../assets/plates/s1-hero.png",
                        "html": "<h1>Slide 1 Custom Backdrop</h1>",
                    },
                    {
                        "slide_number": 2,
                        "bg": "#0C0E14",
                        "html": "<h2>Slide 2 Inherits Theme Backdrop</h2>",
                    },
                    {
                        "slide_number": 3,
                        "bg": "#F7F8FA",
                        "bg_image": "",
                        "html": "<h2>Slide 3 Explicitly Disables Theme Backdrop</h2>",
                    },
                ],
            }
            in_json = tmp_dir / "deck.json"
            in_json.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
            out_html = tmp_dir / "web" / "index.html"

            proc = run_py(
                SCRIPTS_DIR / "deck_shell.py",
                ["--input", str(in_json), "--out", str(out_html), "--json"],
            )
            self.assertEqual(proc.returncode, 0, msg=proc.stderr + proc.stdout)
            html_txt = out_html.read_text(encoding="utf-8")

            # Verify ZERO url(...) leaks into any data-bg attribute
            data_bgs = re.findall(r'data-bg="([^"]*)"', html_txt)
            self.assertGreaterEqual(len(data_bgs), 4)  # body + 3 slides
            for dbg in data_bgs:
                self.assertNotIn("url(", dbg)
                self.assertRegex(dbg, r"^#[0-9A-F]{6}$")

            # Slide 1 uses its own bg_image, Slide 2 inherits theme.bg_image, Slide 3 has NO url(...)
            s1_m = re.search(r'<section[^>]*data-slide="1"[^>]*>', html_txt)
            s2_m = re.search(r'<section[^>]*data-slide="2"[^>]*>', html_txt)
            s3_m = re.search(r'<section[^>]*data-slide="3"[^>]*>', html_txt)
            self.assertIsNotNone(s1_m)
            self.assertIsNotNone(s2_m)
            self.assertIsNotNone(s3_m)
            self.assertIn("url('../assets/plates/s1-hero.png') center / cover no-repeat", s1_m.group(0))
            self.assertIn("url('../assets/plates/shared-nebula.png') center / cover no-repeat", s2_m.group(0))
            self.assertNotIn("url(", s3_m.group(0))
            self.assertIn('data-bg="#F7F8FA"', s3_m.group(0))

    def test_measure_slide_layout_backdrop_recommendation(self) -> None:
        import random
        from PIL import ImageDraw

        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)

            # 1) Pure flat solid slide -> flat_solid
            flat_path = tmp_dir / "flat.png"
            s_flat = Image.new("RGB", (1536, 864), (255, 255, 255))
            d_flat = ImageDraw.Draw(s_flat)
            d_flat.rectangle([120, 260, 720, 340], fill=(20, 24, 30))
            s_flat.save(flat_path)

            p_flat = run_py(SCRIPTS_DIR / "measure_slide_layout.py", [str(flat_path), "--json"])
            self.assertEqual(p_flat.returncode, 0, msg=p_flat.stderr + p_flat.stdout)
            r_flat = json.loads(p_flat.stdout)
            self.assertEqual(r_flat["slides"][0]["backdrop_recommendation"], "flat_solid")
            self.assertEqual(r_flat["deck_summary"]["backdrop_recommendation"], "flat_solid")
            self.assertLess(r_flat["slides"][0]["bg_texture_energy"], 1.8)

            # 2) Paper/film-grain textured slide (even with flat mean color) -> clean_backdrop_plate
            rng = random.Random(42)
            tex_path = tmp_dir / "textured.png"
            w, h = 960, 540
            # Deterministic fine paper grain around warm cream #F4EFE3
            buf = bytearray(w * h * 3)
            for idx in range(0, len(buf), 3):
                n = rng.randint(-10, 10)
                buf[idx] = max(0, min(255, 244 + n))
                buf[idx + 1] = max(0, min(255, 239 + n))
                buf[idx + 2] = max(0, min(255, 227 + n))
            s_tex = Image.frombytes("RGB", (w, h), bytes(buf))
            ImageDraw.Draw(s_tex).rectangle([80, 160, 480, 210], fill=(28, 24, 18))
            s_tex.save(tex_path)

            p_tex = run_py(SCRIPTS_DIR / "measure_slide_layout.py", [str(tex_path), "--json"])
            self.assertEqual(p_tex.returncode, 0, msg=p_tex.stderr + p_tex.stdout)
            r_tex = json.loads(p_tex.stdout)
            self.assertGreaterEqual(r_tex["slides"][0]["bg_texture_energy"], 1.8)
            self.assertEqual(r_tex["slides"][0]["backdrop_recommendation"], "clean_backdrop_plate")
            self.assertEqual(r_tex["deck_summary"]["backdrop_recommendation"], "clean_backdrop_plate")

            # 3) Multi-hue dark aurora slide (high gradient delta + hue spread) -> clean_backdrop_plate
            aurora_path = tmp_dir / "aurora.png"
            aw, ah = 480, 270
            abuf = bytearray(aw * ah * 3)
            for y in range(ah):
                for x in range(aw):
                    tx = x / float(aw - 1)
                    # Blend from deep teal (12, 66, 86) on left to deep magenta-violet (92, 22, 104) on right
                    r = int(round(12 * (1 - tx) + 92 * tx))
                    g = int(round(66 * (1 - tx) + 22 * tx))
                    b = int(round(86 * (1 - tx) + 104 * tx))
                    off = (y * aw + x) * 3
                    abuf[off] = r
                    abuf[off + 1] = g
                    abuf[off + 2] = b
            s_aur = Image.frombytes("RGB", (aw, ah), bytes(abuf))
            ImageDraw.Draw(s_aur).rectangle([40, 90, 240, 120], fill=(245, 248, 255))
            s_aur.save(aurora_path)

            p_aur = run_py(SCRIPTS_DIR / "measure_slide_layout.py", [str(aurora_path), "--json"])
            self.assertEqual(p_aur.returncode, 0, msg=p_aur.stderr + p_aur.stdout)
            r_aur = json.loads(p_aur.stdout)
            self.assertGreaterEqual(r_aur["slides"][0]["bg_hue_spread"], 0.08)
            self.assertEqual(r_aur["slides"][0]["backdrop_recommendation"], "clean_backdrop_plate")

            # 4) Flat white consulting slide with tight 4% margins, shaded pale-blue chart quadrant,
            #    top Action Title bar, and solid navy bubble -> must stay flat_solid and NOT misread bubble as 152px headline
            cons_path = tmp_dir / "consulting.png"
            s_cons = Image.new("RGB", (1536, 864), (254, 254, 254))
            dc = ImageDraw.Draw(s_cons)
            # Top Action Title text-like strokes at y=36..78 (wide stripe of alternating dark/white glyphs)
            for x in range(52, 920, 18):
                dc.rectangle([x, 38, x + 10, 74], fill=(18, 52, 102))
            # Pale blue chart quadrant box on left (solid tinted UI box, NOT a background gradient)
            dc.rectangle([80, 220, 560, 520], fill=(227, 240, 252))
            # Solid dark navy bubble inside chart (solid filled circle -> must NOT be misread as headline)
            dc.ellipse([600, 310, 740, 450], fill=(16, 62, 114))
            # Tight bottom source line grazing bottom-left margin
            for x in range(52, 420, 10):
                dc.rectangle([x, 822, x + 5, 838], fill=(110, 115, 122))
            s_cons.save(cons_path)

            p_cons = run_py(SCRIPTS_DIR / "measure_slide_layout.py", [str(cons_path), "--json"])
            self.assertEqual(p_cons.returncode, 0, msg=p_cons.stderr + p_cons.stdout)
            r_cons = json.loads(p_cons.stdout)
            self.assertEqual(r_cons["slides"][0]["backdrop_recommendation"], "flat_solid", r_cons)
            hl_px = r_cons["slides"][0]["typography"]["headline_est_font_px"]
            self.assertIsNotNone(hl_px)
            self.assertLessEqual(hl_px, 76, f"Expected top Action Title ~44-60px, not giant bubble: {r_cons}")

    def test_html_to_pptx_locked_bg_webp_fallback_and_transforms(self) -> None:
        from PIL import ImageDraw
        from pptx.oxml.ns import qn

        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            assets_dir = tmp_dir / "assets"
            web_dir = tmp_dir / "web"
            assets_dir.mkdir(parents=True)
            web_dir.mkdir(parents=True)

            # Create a REAL WEBP file disguised with a .png extension (the exact crash vector!)
            bg_disguised = assets_dir / "shared-backdrop.png"
            bg_im = Image.new("RGB", (1536, 864), (12, 16, 28))
            ImageDraw.Draw(bg_im).ellipse([900, 120, 1480, 740], fill=(42, 74, 150))
            bg_im.save(bg_disguised, format="WEBP", quality=85)
            with Image.open(bg_disguised) as chk:
                self.assertEqual(chk.format, "WEBP")

            # Also create a transparent WEBP foreground sprite disguised as .png
            fg_disguised = assets_dir / "prism-cutout.png"
            fg_im = Image.new("RGBA", (320, 320), (0, 0, 0, 0))
            ImageDraw.Draw(fg_im).polygon([(160, 20), (300, 160), (160, 300), (20, 160)], fill=(120, 180, 255, 220))
            fg_im.save(fg_disguised, format="WEBP", lossless=True)

            # Assemble 2-slide HTML using deck_shell.py:
            # - Slide 1: shared bg_image (disguised WEBP), disguised WEBP foreground img, rotated orbit ring, skewed slash, editable text
            # - Slide 2: same shared bg_image (verifies SHA-1 deduplication in PPTX media parts) + editable text
            payload = {
                "title": "Compiler Upgrade Test",
                "theme": {
                    "polarity": "dark",
                    "bg": "#0C101C",
                    "bg_image": "../assets/shared-backdrop.png",
                },
                "slides": [
                    {
                        "slide_number": 1,
                        "bg": "#0C101C",
                        "css": (
                            ".s1-title { position: absolute; left: 120px; top: 180px; font-size: 72px; font-weight: 700; color: #FFFFFF; margin: 0; }"
                            ".s1-sub { position: absolute; left: 120px; top: 290px; font-size: 28px; color: #B8C4DD; margin: 0; }"
                            ".s1-prism { position: absolute; left: 1280px; top: 240px; width: 320px; height: 320px; }"
                            ".s1-orbit { position: absolute; left: 1180px; top: 280px; width: 520px; height: 220px; border: 3px solid rgba(160,200,255,0.7); border-radius: 50%; transform: rotate(-28deg); }"
                            ".s1-slash { position: absolute; left: 120px; top: 410px; width: 160px; height: 14px; background: #FF6B4A; transform: skewX(-22deg); }"
                        ),
                        "html": (
                            '<h1 class="s1-title">锁定原生背景与变换</h1>'
                            '<p class="s1-sub">自动转码伪装 WEBP 并保留旋转斜切图形</p>'
                            '<div class="s1-orbit"></div>'
                            '<div class="s1-slash"></div>'
                            '<img class="s1-prism" src="../assets/prism-cutout.png" alt="prism" />'
                        ),
                    },
                    {
                        "slide_number": 2,
                        "bg": "#0C101C",
                        "css": (
                            ".s2-h { position: absolute; left: 120px; top: 200px; font-size: 64px; font-weight: 700; color: #FFFFFF; margin: 0; }"
                            ".s2-p { position: absolute; left: 120px; top: 310px; font-size: 28px; color: #CBD5E1; margin: 0; }"
                        ),
                        "html": (
                            '<h2 class="s2-h">第二页共享同一底图</h2>'
                            '<p class="s2-p">验证 OOXML p:bg 与 SHA-1 自动去重</p>'
                        ),
                    },
                ],
            }
            frag_json = tmp_dir / "frags.json"
            frag_json.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
            html_out = web_dir / "index.html"
            p_shell = run_py(SCRIPTS_DIR / "deck_shell.py", ["--input", str(frag_json), "--out", str(html_out), "--json"])
            self.assertEqual(p_shell.returncode, 0, msg=p_shell.stderr + p_shell.stdout)

            pptx_out = tmp_dir / "dist" / "out.pptx"
            p_compile = run_py(
                SCRIPTS_DIR / "html_to_pptx.py",
                ["--html", str(html_out), "--out", str(pptx_out), "--audit", "--json"],
            )
            self.assertEqual(p_compile.returncode, 0, msg=p_compile.stderr + p_compile.stdout)
            rep = json.loads(p_compile.stdout)
            self.assertTrue(rep["ok"], msg=rep)
            self.assertEqual(rep["slide_count"], 2)
            # Slide 1 should capture BOTH rotated .s1-orbit and skewed .s1-slash as transformed visuals
            self.assertEqual(rep["compiled_slides"][0]["emitted"]["transformed"], 2)
            self.assertEqual(rep["compiled_slides"][0]["emitted"]["picture_bg"], 1)
            self.assertEqual(rep["compiled_slides"][1]["emitted"]["picture_bg"], 1)

            # Inspect OOXML directly: both slides must have locked <p:bg><p:bgPr><a:blipFill>
            prs = Presentation(str(pptx_out))
            self.assertEqual(len(prs.slides), 2)
            bg_targets = []
            for sl in prs.slides:
                bg_el = sl._element.cSld.find(qn("p:bg"))
                self.assertIsNotNone(bg_el, "Slide must have native <p:bg> element")
                blip = bg_el.find(".//" + qn("a:blip"))
                self.assertIsNotNone(blip, "Slide <p:bg> must contain <a:blipFill><a:blip>")
                r_id = blip.get(qn("r:embed"))
                self.assertTrue(r_id)
                rel = sl.part.rels[r_id]
                bg_targets.append(rel.target_part.partname)
                # Ensure stored media is genuine PNG (not WEBP!)
                self.assertEqual(rel.target_part.content_type, "image/png")

            # SHA-1 deduplication: both slides reference the EXACT same image part in the PPTX zip!
            self.assertEqual(bg_targets[0], bg_targets[1])
            # Slide 2 has ONLY 2 editable textboxes and ZERO loose background picture shapes!
            self.assertEqual(len(prs.slides[1].shapes), 2)


    def test_v08_general_crop_bbox_pastel_hue_and_compiler_fixes(self) -> None:
        if str(SCRIPTS_DIR) not in sys.path:
            sys.path.insert(0, str(SCRIPTS_DIR))
        import crop_asset
        import measure_slide_layout
        from pptx.oxml.ns import qn

        # 1. crop_asset.parse_bbox accepts bracketed JSON/CSV/tuple strings and lists
        for raw in (
            "[62, 50, 82, 84]",
            "(62, 50, 82, 84)",
            "62,50,82,84",
            " 62  50  82  84 ",
            [62, 50, 82, 84],
        ):
            self.assertEqual(crop_asset.parse_bbox(raw), (62.0, 50.0, 82.0, 84.0), f"failed on {raw!r}")

        # 2. measure_slide_layout detects soft pastel multi-hue gradients without false positives on neutral flat slides
        pastel_patches = [
            {"rgb": (244, 236, 255)},  # soft lavender (chroma=19, s=0.075)
            {"rgb": (236, 251, 255)},  # soft cyan (chroma=19, s=0.075)
        ]
        neutral_patches = [
            {"rgb": (252, 252, 252)},
            {"rgb": (246, 247, 248)},
        ]
        self.assertGreater(measure_slide_layout._compute_bg_hue_spread(pastel_patches), 0.02)
        self.assertEqual(measure_slide_layout._compute_bg_hue_spread(neutral_patches), 0.0)

        # 3. html_to_pptx: full-bleed <img> over CSS bg promotes into locked <p:bg>,
        #    dense decorative bar strip collapses to 1 PNG, and CSS pseudo-element leaf icon is captured!
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            assets_dir = tmp_dir / "assets"
            web_dir = tmp_dir / "web"
            assets_dir.mkdir(parents=True, exist_ok=True)
            web_dir.mkdir(parents=True, exist_ok=True)

            plate = assets_dir / "plate.png"
            Image.new("RGB", (1920, 1080), (244, 238, 230)).save(plate, format="PNG")

            bars_html = "".join(
                f'<i style="width:10px;height:{20 + (i % 7) * 14}px;background:linear-gradient(180deg,#8B5CF6,#06B6D4);border-radius:4px;"></i>'
                for i in range(16)
            )
            payload = {
                "theme": {"title": "v0.8 General Compiler Test", "bg": "#F4EEE6", "ink": "#111827"},
                "slides": [
                    {
                        "slide_number": 1,
                        "bg": "#F4EEE6",
                        "css": (
                            ".slide[data-slide='1'] { background: linear-gradient(135deg, #F8F5F0, #EDE4D8); }\n"
                            ".s1-plate { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; z-index: 0; }\n"
                            ".s1-h { position: relative; z-index: 2; margin: 90px 0 0 100px; font-size: 56px; font-weight: 800; color: #111827; }\n"
                            ".s1-sub { position: relative; z-index: 2; margin: 16px 0 0 100px; font-size: 24px; color: #4B5563; }\n"
                            ".s1-wave { position: absolute; left: 100px; top: 320px; width: 320px; height: 140px; z-index: 2; display: flex; align-items: flex-end; gap: 8px; }\n"
                            ".s1-ic { position: absolute; left: 100px; top: 520px; width: 28px; height: 28px; z-index: 2; }\n"
                            ".s1-ic::before { content: ''; position: absolute; left: 6px; top: 2px; width: 12px; height: 18px; border: 2px solid #111827; border-radius: 6px; }\n"
                            ".s1-ic::after { content: ''; position: absolute; left: 4px; top: 22px; width: 16px; height: 2px; background: #111827; }"
                        ),
                        "html": (
                            '<img class="s1-plate" src="../assets/plate.png" alt="">'
                            '<h1 class="s1-h">通用编译器验证</h1>'
                            '<p class="s1-sub">背景收口、装饰簇合并与伪元素图标</p>'
                            f'<div class="s1-wave">{bars_html}</div>'
                            '<span class="s1-ic"></span>'
                        ),
                    }
                ],
            }
            frag_json = tmp_dir / "frags.json"
            frag_json.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
            html_out = web_dir / "index.html"
            p_shell = run_py(SCRIPTS_DIR / "deck_shell.py", ["--input", str(frag_json), "--out", str(html_out), "--json"])
            self.assertEqual(p_shell.returncode, 0, msg=p_shell.stderr + p_shell.stdout)

            pptx_out = tmp_dir / "dist" / "out.pptx"
            p_compile = run_py(
                SCRIPTS_DIR / "html_to_pptx.py",
                ["--html", str(html_out), "--out", str(pptx_out), "--audit", "--json"],
            )
            self.assertEqual(p_compile.returncode, 0, msg=p_compile.stderr + p_compile.stdout)
            rep = json.loads(p_compile.stdout)
            self.assertTrue(rep["ok"], msg=rep)
            emitted = rep["compiled_slides"][0]["emitted"]
            # Full-bleed plate promoted into <p:bg> (img=0, picture_bg=1);
            # 16 gradient bars collapsed to 1 + 1 pseudo-element icon = 2 transformed captures (NOT 16 gradient boxes!)
            self.assertEqual(emitted["picture_bg"], 1)
            self.assertEqual(emitted["img"], 0)
            self.assertEqual(emitted["gradient_box"], 0)
            self.assertEqual(emitted["transformed"], 2)

            prs = Presentation(str(pptx_out))
            sl = prs.slides[0]
            bg_el = sl._element.cSld.find(qn("p:bg"))
            self.assertIsNotNone(bg_el)
            self.assertIsNotNone(bg_el.find(".//" + qn("a:blip")))
            # Exactly 4 foreground shapes: 2 textboxes + 1 collapsed waveform + 1 CSS pseudo-element icon
            self.assertEqual(len(sl.shapes), 4)


    def test_prepare_plate_style_swatch(self) -> None:
        src_cover = REPO_ROOT / "tests/fixtures/reference/s1-cover.webp"
        self.assertTrue(src_cover.is_file(), f"Missing fixture: {src_cover}")
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            out_swatch = tmp_dir / "style-swatch.png"
            proc = run_py(
                SCRIPTS_DIR / "prepare_plate.py",
                [
                    "style-swatch",
                    str(src_cover),
                    "--colors",
                    "#F7F4EE,#1F242D,#C75B39,#7E7A72",
                    "--out",
                    str(out_swatch),
                    "--json",
                ],
            )
            self.assertEqual(proc.returncode, 0, msg=proc.stderr + proc.stdout)
            payload = json.loads(proc.stdout.strip().splitlines()[-1])
            self.assertTrue(payload["ok"])
            self.assertTrue(payload["composition_free"])
            self.assertEqual(payload["size"], [1280, 720])
            self.assertEqual(payload["palette"], ["#F7F4EE", "#1F242D", "#C75B39", "#7E7A72"])
            self.assertTrue(out_swatch.is_file())
            with Image.open(out_swatch) as im:
                self.assertEqual(im.size, (1280, 720))


    def test_style_swatch_accepts_json_array_string_and_native_pptx_table_and_dashed(self) -> None:
        from pptx import Presentation
        from pptx.enum.dml import MSO_LINE_DASH_STYLE

        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            # 1) style-swatch accepts JSON array string colors without Pillow deprecation warning
            src_img = tmp_dir / "s1.png"
            Image.new("RGB", (640, 360), (239, 232, 218)).save(src_img)
            sw_out = tmp_dir / "style-swatch.png"
            proc_sw = run_py(
                SCRIPTS_DIR / "prepare_plate.py",
                [
                    "style-swatch",
                    str(src_img),
                    "--out",
                    str(sw_out),
                    "--colors",
                    '["#EFE8DA", "#A8C0BC", "#2A2724"]',
                    "--json",
                ],
            )
            self.assertEqual(proc_sw.returncode, 0, msg=proc_sw.stderr + proc_sw.stdout)
            self.assertNotIn("DeprecationWarning", proc_sw.stderr)
            sw_res = json.loads(proc_sw.stdout)
            self.assertEqual(sw_res["palette"], ["#EFE8DA", "#A8C0BC", "#2A2724"])

            # 2) html_to_pptx emits a native PowerPoint table object (<a:tbl>) and dashed CSS border line
            html_path = tmp_dir / "table_deck.html"
            html_path.write_text(
                """<!doctype html>
<html><head><meta charset="utf-8"><style>
html,body{margin:0;padding:0;width:1920px;height:1080px;overflow:hidden;background:#141413;color:#F2EFE9;font-family:-apple-system,sans-serif;}
.slide{position:relative;width:1920px;height:1080px;background:#141413;}
h1{position:absolute;left:96px;top:96px;margin:0;font-size:72px;font-weight:600;}
.dash-line{position:absolute;left:96px;top:220px;width:600px;height:0;border-top:2px dashed #E09B3E;}
table{position:absolute;left:96px;top:280px;width:1600px;border-collapse:collapse;}
th,td{padding:18px 20px;font-size:22px;border-bottom:1px solid rgba(242,239,233,0.25);text-align:left;}
th{font-size:20px;color:#E09B3E;border-bottom:2px solid #E09B3E;}
</style></head><body>
<section class="slide is-active" data-slide="1" data-bg="#141413">
  <h1>原生表格与虚线测试</h1>
  <div class="dash-line"></div>
  <table>
    <thead><tr><th>方案</th><th>吞吐 (tok/s)</th><th>延迟 (ms)</th></tr></thead>
    <tbody>
      <tr><td>基线 FP16</td><td>7</td><td>138</td></tr>
      <tr><td>投机解码</td><td>96</td><td>24</td></tr>
    </tbody>
  </table>
</section>
</body></html>""",
                encoding="utf-8",
            )
            pptx_out = tmp_dir / "table_deck.pptx"
            proc_pptx = run_py(
                SCRIPTS_DIR / "html_to_pptx.py",
                ["--html", str(html_path), "--out", str(pptx_out), "--audit", "--json"],
            )
            self.assertEqual(proc_pptx.returncode, 0, msg=proc_pptx.stderr + proc_pptx.stdout)
            rep = json.loads(proc_pptx.stdout)
            self.assertTrue(rep["audit"]["ok"], rep)
            self.assertEqual(rep["audit"]["slides"][0]["tables_count"], 1)

            prs = Presentation(str(pptx_out))
            slide = prs.slides[0]
            tables = [sh.table for sh in slide.shapes if sh.has_table]
            self.assertEqual(len(tables), 1)
            self.assertEqual(len(tables[0].rows), 3)
            self.assertEqual(len(tables[0].columns), 3)
            self.assertEqual(tables[0].cell(0, 0).text.strip(), "方案")
            self.assertEqual(tables[0].cell(2, 1).text.strip(), "96")
            # Confirm no duplicate standalone textbox emitted for table cell content
            standalone_texts = [sh.text_frame.text.strip() for sh in slide.shapes if sh.has_text_frame and not sh.has_table]
            self.assertNotIn("投机解码", standalone_texts)
            # Confirm dashed line connector exists
            dashed_shapes = [
                sh for sh in slide.shapes
                if not sh.has_table and getattr(getattr(sh, "line", None), "dash_style", None) == MSO_LINE_DASH_STYLE.DASH
            ]
            self.assertGreaterEqual(len(dashed_shapes), 1)

    def test_extract_pptx_cli_extracts_text_tables_notes_and_deduped_images(self) -> None:
        from pptx import Presentation
        from pptx.util import Inches

        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            img1 = tmp_dir / "hero.png"
            img2 = tmp_dir / "diagram.bmp"
            Image.new("RGB", (320, 180), (42, 110, 220)).save(img1)
            Image.new("RGB", (200, 120), (220, 120, 42)).save(img2)

            pptx_path = tmp_dir / "legacy.pptx"
            prs = Presentation()
            prs.slide_width = Inches(13.333)
            prs.slide_height = Inches(7.5)

            s1 = prs.slides.add_slide(prs.slide_layouts[5])
            s1.shapes.title.text = "季度复盘"
            s1.shapes.add_picture(str(img1), Inches(1), Inches(2), Inches(4), Inches(2.25))
            s1.notes_slide.notes_text_frame.text = "开场强调 Q3 增长来源"

            s2 = prs.slides.add_slide(prs.slide_layouts[5])
            s2.shapes.title.text = "核心指标"
            tbl = s2.shapes.add_table(2, 2, Inches(1), Inches(1.5), Inches(5), Inches(1.5)).table
            tbl.cell(0, 0).text = "指标"
            tbl.cell(0, 1).text = "数值"
            tbl.cell(1, 0).text = "留存率"
            tbl.cell(1, 1).text = "68%"
            # Reuse img1 (should deduplicate) + add BMP image (should convert to PNG)
            s2.shapes.add_picture(str(img1), Inches(7), Inches(1.5), Inches(3), Inches(1.68))
            grp = s2.shapes.add_group_shape()
            grp.shapes.add_picture(str(img2), Inches(7), Inches(4), Inches(3), Inches(1.8))
            tb = grp.shapes.add_textbox(Inches(1), Inches(4), Inches(4), Inches(1))
            tb.text_frame.text = "分组内补充说明"
            prs.save(str(pptx_path))

            out_dir = tmp_dir / "assets" / "media" / "pptx-legacy"
            md_out = tmp_dir / "summary.md"
            proc = run_py(
                SCRIPTS_DIR / "extract_pptx.py",
                [
                    str(pptx_path),
                    "--out-dir",
                    str(out_dir),
                    "--rel-prefix",
                    "assets/media/pptx-legacy",
                    "--markdown",
                    str(md_out),
                    "--json",
                ],
            )
            self.assertEqual(proc.returncode, 0, msg=proc.stderr + proc.stdout)
            payload = json.loads(proc.stdout)
            self.assertTrue(payload["ok"])
            self.assertEqual(payload["slide_count"], 2)
            self.assertEqual(payload["image_ref_count"], 3)
            self.assertEqual(payload["unique_image_count"], 2)
            self.assertEqual(payload["notes_count"], 1)

            s1_data, s2_data = payload["slides"]
            self.assertEqual(s1_data["title"], "季度复盘")
            self.assertEqual(s1_data["notes"], "开场强调 Q3 增长来源")
            self.assertEqual(len(s1_data["images"]), 1)
            self.assertEqual(s1_data["images"][0]["size_px"], [320, 180])

            self.assertIn("分组内补充说明", s2_data["texts"])
            self.assertEqual(s2_data["tables"][0][1], ["留存率", "68%"])
            self.assertEqual(len(s2_data["images"]), 2)
            self.assertTrue(s2_data["images"][0]["reused"])
            self.assertEqual(s2_data["images"][0]["path"], s1_data["images"][0]["path"])
            self.assertEqual(s2_data["images"][1]["ext"], "png")
            self.assertEqual(s2_data["images"][1]["size_px"], [200, 120])
            self.assertTrue((out_dir / "extracted-slides.json").is_file())
            self.assertTrue((out_dir / "slide01_img01.png").is_file())
            self.assertTrue((out_dir / "slide02_img01.png").is_file())

            md_text = md_out.read_text(encoding="utf-8")
            self.assertIn("[Notes] 开场强调 Q3 增长来源", md_text)
            self.assertIn("留存率 | 68%", md_text)
            self.assertIn("[Image] assets/media/pptx-legacy/slide01_img01.png (320x180)", md_text)

    def test_deck_shell_includes_print_pagination_and_touch_tapzones(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            frag_path = tmp_dir / "fragments.json"
            html_out = tmp_dir / "index.html"
            frag_path.write_text(
                json.dumps(
                    {
                        "title": "Print & Touch Test",
                        "theme": {"bg": "#FAF8F5", "ink": "#18181B", "accent": "#3A83EF"},
                        "slides": [
                            {"slide_number": 1, "html": "<h1>第一页</h1>"},
                            {"slide_number": 2, "html": "<h1>第二页</h1>"},
                        ],
                    },
                    ensure_ascii=False,
                ),
                encoding="utf-8",
            )
            proc = run_py(SCRIPTS_DIR / "deck_shell.py", ["--input", str(frag_path), "--out", str(html_out), "--json"])
            self.assertEqual(proc.returncode, 0, msg=proc.stderr + proc.stdout)
            html_text = html_out.read_text(encoding="utf-8")
            self.assertIn("@page {", html_text)
            self.assertIn("size: 1920px 1080px;", html_text)
            self.assertIn("@media print {", html_text)
            self.assertIn("break-after: page;", html_text)
            self.assertIn("beforeprint", html_text)
            self.assertIn('id="deck-tapzones"', html_text)
            self.assertIn("@media (hover: hover) and (pointer: fine)", html_text)
            self.assertIn("touchstart", html_text)
            self.assertIn("touchend", html_text)

    def test_multi_aspect_ratios_3x4_9x16_and_1x1_pipeline(self) -> None:
        from pptx.util import Pt

        ratio_cases = [
            ("3:4", (270, 360), (1080, 1440), (7.5, 10.0), (680, 900)),
            ("9:16", (270, 480), (1080, 1920), (7.5, 13.3333), (680, 900)),
            ("1:1", (360, 360), (1440, 1440), (10.0, 10.0), (820, 680)),
        ]
        for ratio, ref_sz, (cw, ch), (in_w, in_h), (vp_w, vp_h) in ratio_cases:
            with self.subTest(ratio=ratio), tempfile.TemporaryDirectory() as tmp:
                tmp_dir = Path(tmp)
                ref_dir = tmp_dir / "assets" / "reference"
                crops_dir = tmp_dir / "assets" / "crops"
                plates_dir = tmp_dir / "assets" / "plates"
                web_dir = tmp_dir / "web"
                verify_dir = tmp_dir / "verify"
                dist_dir = tmp_dir / "dist"
                for d in (ref_dir, crops_dir, plates_dir, web_dir, verify_dir, dist_dir):
                    d.mkdir(parents=True, exist_ok=True)

                # 1) Create synthetic reference draft at ref_sz (1:4 of canvas)
                ref_img = Image.new("RGB", ref_sz, (216, 238, 247))  # #D8EEF7
                draw = ImageDraw.Draw(ref_img)
                draw.rectangle([20, 12, 72, 20], fill=(20, 20, 20))
                draw.rectangle([ref_sz[0] - 48, 12, ref_sz[0] - 20, 20], fill=(20, 20, 20))
                draw.rectangle([20, 42, ref_sz[0] - 32, 66], fill=(20, 20, 20))  # 96px headline @ canvas
                draw.rectangle([20, ref_sz[1] // 2, ref_sz[0] - 20, ref_sz[1] - 20], fill=(58, 131, 239))
                s1_path = ref_dir / "s1.png"
                ref_img.save(s1_path)

                # 2) Measure layout skeleton (auto-detects ratio from image aspect)
                skel_path = verify_dir / "layout-skeleton.json"
                p_msl = run_py(
                    SCRIPTS_DIR / "measure_slide_layout.py",
                    ["--ref-dir", str(ref_dir), "--out", str(skel_path), "--json"],
                )
                self.assertEqual(p_msl.returncode, 0, msg=p_msl.stderr + p_msl.stdout)
                msl_rep = json.loads(p_msl.stdout)
                self.assertTrue(msl_rep["ok"])
                self.assertEqual(msl_rep["canvas"]["width"], cw)
                self.assertEqual(msl_rep["canvas"]["height"], ch)
                self.assertEqual(msl_rep["canvas"]["ratio"], ratio)
                self.assertEqual(msl_rep["deck_summary"]["dominant_bg_hex"], "#D8EEF7")

                # 3) Crop asset using canvas coordinate space and render gradient at ratio
                crop_out = crops_dir / "hero.png"
                p_crop = run_py(
                    SCRIPTS_DIR / "crop_asset.py",
                    [
                        "--src",
                        str(s1_path),
                        "--bbox",
                        f"80,{ch // 2},{cw - 160},{ch // 2 - 80}",
                        "--coord-space",
                        f"{cw}x{ch}",
                        "--out",
                        str(crop_out),
                        "--json",
                    ],
                )
                self.assertEqual(p_crop.returncode, 0, msg=p_crop.stderr + p_crop.stdout)
                crop_rep = json.loads(p_crop.stdout)
                self.assertTrue(crop_rep["ok"])
                self.assertEqual(crop_rep["size"], [ref_sz[0] - 40, ref_sz[1] // 2 - 20])

                grad_out = plates_dir / "grad.png"
                p_grad = run_py(
                    SCRIPTS_DIR / "render_gradient.py",
                    ["--base", "#D8EEF7", "--glow", "#EAF6FC", "--ratio", ratio, "--out", str(grad_out), "--json"],
                )
                self.assertEqual(p_grad.returncode, 0, msg=p_grad.stderr + p_grad.stdout)
                with Image.open(grad_out) as gim:
                    self.assertEqual(gim.size, (cw, ch))

                # 4) Assemble HTML via deck_shell.py with --ratio
                frag_path = tmp_dir / "fragments.json"
                frag_path.write_text(
                    json.dumps(
                        {
                            "title": f"Ratio {ratio} Test",
                            "ratio": ratio,
                            "theme": {"font_style": "sans", "polarity": "light", "bg": "#D8EEF7", "ink": "#141414"},
                            "slides": [
                                {
                                    "slide_number": 1,
                                    "bg": "#D8EEF7",
                                    "css": (
                                        f".s1-kicker {{ position:absolute; left:48px; top:48px; font-size:28px; font-weight:700; color:#141414; }}"
                                        f".s1-title {{ position:absolute; left:48px; top:168px; font-size:96px; font-weight:900; color:#141414; margin:0; }}"
                                        f".s1-hero {{ position:absolute; left:80px; top:{ch // 2}px; width:{cw - 160}px; height:{ch // 2 - 80}px; }}"
                                    ),
                                    "html": (
                                        '<div class="s1-kicker">01 / 01</div>'
                                        '<h1 class="s1-title">画幅测试标题</h1>'
                                        '<img class="s1-hero" src="../assets/crops/hero.png" alt="">'
                                    ),
                                }
                            ],
                        },
                        ensure_ascii=False,
                    ),
                    encoding="utf-8",
                )
                html_out = web_dir / "index.html"
                p_shell = run_py(
                    SCRIPTS_DIR / "deck_shell.py",
                    ["--input", str(frag_path), "--out", str(html_out), "--json"],
                )
                self.assertEqual(p_shell.returncode, 0, msg=p_shell.stderr + p_shell.stdout)
                shell_rep = json.loads(p_shell.stdout)
                self.assertEqual(shell_rep["canvas"], {"width": cw, "height": ch, "ratio": ratio})
                html_txt = html_out.read_text(encoding="utf-8")
                self.assertIn(f"size: {cw}px {ch}px;", html_txt)
                self.assertIn(f'data-canvas="{cw}x{ch}"', html_txt)

                # The crop from the quarter-size layout draft is a 4x enlargement.
                # It proves coordinate mapping, but cannot be used as a delivery asset.
                low_res = run_py(
                    SCRIPTS_DIR / "verify_deck.py",
                    ["--html", str(html_out), "--out-dir", str(verify_dir), "--skip-pptx", "--json"],
                )
                self.assertEqual(low_res.returncode, 1, msg=low_res.stderr + low_res.stdout)
                low_report = json.loads(low_res.stdout)
                self.assertEqual(low_report["verdict"], "fail")
                self.assertEqual([(e["code"], e["scale"]) for e in low_report["html"]["chrome_issues"]],
                                 [("IMAGE_UPSCALED", 4)])

                # Render the synthetic blue artwork at native resolution and repeat the
                # same crop before exercising the successful end-to-end export.
                native = tmp_dir / "original.png"
                art = Image.new("RGB", (cw, ch), (216, 238, 247))
                ImageDraw.Draw(art).rectangle([80, ch // 2, cw - 80, ch - 80], fill=(58, 131, 239))
                art.save(native)
                native_crop = run_py(
                    SCRIPTS_DIR / "crop_asset.py",
                    ["--src", str(native), "--bbox", f"80,{ch // 2},{cw - 160},{ch // 2 - 80}",
                     "--coord-space", "native", "--out", str(crop_out), "--json"],
                )
                self.assertEqual(native_crop.returncode, 0, msg=native_crop.stderr + native_crop.stdout)
                self.assertEqual(json.loads(native_crop.stdout)["size"], [cw - 160, ch // 2 - 80])

                # 5) Compile HTML -> PPTX via html_to_pptx.py (auto-detects canvas size from HTML, keeps PT_PER_PX = 0.5)
                pptx_out = dist_dir / "deck.pptx"
                p_pptx = run_py(
                    SCRIPTS_DIR / "html_to_pptx.py",
                    ["--html", str(html_out), "--out", str(pptx_out), "--audit", "--json"],
                )
                self.assertEqual(p_pptx.returncode, 0, msg=p_pptx.stderr + p_pptx.stdout)
                pptx_rep = json.loads(p_pptx.stdout)
                self.assertTrue(pptx_rep["ok"], msg=pptx_rep)
                prs = Presentation(str(pptx_out))
                self.assertAlmostEqual(prs.slide_width.inches, in_w, places=2)
                self.assertAlmostEqual(prs.slide_height.inches, in_h, places=2)
                self.assertEqual(prs._element.sldSz.get("type"), "custom")
                # Check font size uses PT_PER_PX = 0.5 (96px -> 48pt, not scaled by 960/cw)
                font_pts = [
                    run.font.size.pt
                    for sh in prs.slides[0].shapes
                    if sh.has_text_frame
                    for para in sh.text_frame.paragraphs
                    for run in para.runs
                    if run.font and run.font.size
                ]
                self.assertIn(48.0, font_pts)

                # 6) Verify HTML & PPTX via verify_deck.py --no-render
                p_ver = run_py(
                    SCRIPTS_DIR / "verify_deck.py",
                    [
                        "--html",
                        str(html_out),
                        "--pptx",
                        str(pptx_out),
                        "--ref-dir",
                        str(ref_dir),
                        "--out-dir",
                        str(verify_dir),
                        "--no-render",
                        "--json",
                    ],
                )
                self.assertEqual(p_ver.returncode, 0, msg=p_ver.stderr + p_ver.stdout)
                vrep = json.loads(p_ver.stdout)
                self.assertTrue(vrep["ok"], msg=vrep)
                self.assertTrue(vrep["verification_ok"], msg=vrep)
                self.assertEqual(vrep["canvas"], {"width": cw, "height": ch})
                vp_chk = vrep["html"]["interactive_viewport_check"]
                self.assertEqual(vp_chk["viewport"], {"width": vp_w, "height": vp_h})
                with Image.open(verify_dir / "compare-ref-vs-html.png") as cmp_im:
                    expected_cell_h = round(960 * ch / cw)
                    self.assertGreaterEqual(cmp_im.height, expected_cell_h)


class TestOiloilImageCli(unittest.TestCase):
    """Tests for oil-slide/scripts/oiloil-image.mjs device flow, token precedence, logout, and host isolation."""

    SCRIPT = SCRIPTS_DIR / "oiloil-image.mjs"

    def _run_node(
        self,
        args: list[str],
        *,
        env: dict[str, str],
        cwd: Path | None = None,
    ) -> subprocess.CompletedProcess[str]:
        return subprocess.run(
            ["node", str(self.SCRIPT), *args],
            capture_output=True,
            text=True,
            timeout=30,
            env=env,
            cwd=str(cwd) if cwd else None,
        )

    def _base_env(self, home: Path, xdg: Path, api_root: str, extra: dict[str, str] | None = None) -> dict[str, str]:
        env = {
            "PATH": __import__("os").environ.get("PATH", "/usr/bin:/bin"),
            "HOME": str(home),
            "XDG_CONFIG_HOME": str(xdg),
            "OIL_IMAGE_API": api_root,
        }
        if extra:
            env.update(extra)
        return env

    def _start_fake_server(self, state: dict) -> tuple[object, str]:
        import http.server
        import threading
        import time

        class Handler(http.server.BaseHTTPRequestHandler):
            def log_message(self, format, *args):
                pass

            def _send_json(self, status: int, body: dict, headers: dict[str, str] | None = None) -> None:
                raw = json.dumps(body).encode("utf-8")
                self.send_response(status)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(raw)))
                for k, v in (headers or {}).items():
                    self.send_header(k, v)
                self.end_headers()
                self.wfile.write(raw)

            def do_POST(self) -> None:
                length = int(self.headers.get("Content-Length") or "0")
                raw = self.rfile.read(length).decode("utf-8") if length else "{}"
                body = json.loads(raw)
                state.setdefault("requests", []).append(
                    {
                        "method": "POST",
                        "path": self.path,
                        "auth": self.headers.get("Authorization"),
                        "body": body,
                        "ts": time.monotonic(),
                    }
                )
                if self.path == "/api/cli/device":
                    port = self.server.server_address[1]
                    self._send_json(
                        200,
                        {
                            "device_code": state.get("device_code", "dev_code_123"),
                            "user_code": state.get("user_code", "ABCD-EFGH"),
                            "verification_uri": f"http://127.0.0.1:{port}/cli",
                            "verification_uri_complete": f"http://127.0.0.1:{port}/cli?code=ABCD-EFGH",
                            "expires_in": state.get("expires_in", 600),
                            "interval": state.get("interval", 0.05),
                        },
                    )
                    return
                if self.path == "/api/cli/token":
                    polls = state.setdefault("poll_times", [])
                    polls.append(time.monotonic())
                    responses = state.get("token_responses", [])
                    idx = min(len(polls) - 1, len(responses) - 1)
                    status, payload = responses[idx]
                    self._send_json(status, payload)
                    return
                self._send_json(404, {"error": "not_found"})

            def do_GET(self) -> None:
                state.setdefault("requests", []).append(
                    {
                        "method": "GET",
                        "path": self.path,
                        "auth": self.headers.get("Authorization"),
                        "ts": time.monotonic(),
                    }
                )
                if self.path == "/v1/credits":
                    auth = self.headers.get("Authorization") or ""
                    expected = state.get("expected_auth")
                    if expected and auth != expected:
                        self._send_json(401, {"error": {"code": "unauthorized", "message": "invalid"}, "request_id": "req_1"})
                        return
                    self._send_json(
                        200,
                        {
                            "balance": state.get("balance", 100),
                            "user": {"email": state.get("email", "demo@example.com")},
                        },
                    )
                    return
                self._send_json(404, {"error": "not_found"})

        server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        port = server.server_address[1]
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        return server, f"http://127.0.0.1:{port}"

    def test_login_pending_to_approved_writes_0600_config_and_never_prints_token(self) -> None:
        import stat

        token_secret = uuid4().hex
        state = {
            "interval": 0.03,
            "token_responses": [
                (400, {"error": "authorization_pending"}),
                (200, {"token": token_secret, "user": {"email": "alice@example.com"}}),
            ],
        }
        server, root = self._start_fake_server(state)
        try:
            with tempfile.TemporaryDirectory() as tmp:
                tmp_dir = Path(tmp)
                home = tmp_dir / "home"
                xdg = tmp_dir / "xdg"
                home.mkdir()
                proc = self._run_node(["login", "--timeout", "10000"], env=self._base_env(home, xdg, root))
                self.assertEqual(proc.returncode, 0, msg=proc.stderr + proc.stdout)
                self.assertIn(f"{root}/cli?code=ABCD-EFGH", proc.stdout)
                self.assertIn("ABCD-EFGH", proc.stdout)
                self.assertIn("alice@example.com", proc.stdout)
                self.assertIn(f"{root}/credits", proc.stdout)
                self.assertNotIn("https://slide.oiloil.org/credits", proc.stdout)
                self.assertNotIn(token_secret, proc.stdout)
                self.assertNotIn(token_secret, proc.stderr)

                cfg_dir = xdg / "oil-slide"
                cfg_file = cfg_dir / "config.json"
                self.assertTrue(cfg_file.is_file())
                self.assertEqual(json.loads(cfg_file.read_text(encoding="utf-8")), {"token": token_secret})
                self.assertEqual(stat.S_IMODE(cfg_dir.stat().st_mode), 0o700)
                self.assertEqual(stat.S_IMODE(cfg_file.stat().st_mode), 0o600)
                self.assertEqual(len(state["poll_times"]), 2)
        finally:
            server.shutdown()
            server.server_close()

    def test_login_denied_and_expired_and_slow_down_backoff(self) -> None:
        # 1) access_denied -> exit 5, no config file
        state_denied = {"interval": 0.02, "token_responses": [(400, {"error": "access_denied"})]}
        srv_d, root_d = self._start_fake_server(state_denied)
        try:
            with tempfile.TemporaryDirectory() as tmp:
                home, xdg = Path(tmp) / "h", Path(tmp) / "x"
                home.mkdir()
                proc = self._run_node(["login", "--timeout", "5000"], env=self._base_env(home, xdg, root_d))
                self.assertEqual(proc.returncode, 5, msg=proc.stderr)
                self.assertFalse((xdg / "oil-slide" / "config.json").exists())
        finally:
            srv_d.shutdown()
            srv_d.server_close()

        # 2) expired_token -> exit 5, no config file
        state_exp = {"interval": 0.02, "token_responses": [(400, {"error": "expired_token"})]}
        srv_e, root_e = self._start_fake_server(state_exp)
        try:
            with tempfile.TemporaryDirectory() as tmp:
                home, xdg = Path(tmp) / "h", Path(tmp) / "x"
                home.mkdir()
                proc = self._run_node(["login", "--timeout", "5000"], env=self._base_env(home, xdg, root_e))
                self.assertEqual(proc.returncode, 5, msg=proc.stderr)
                self.assertFalse((xdg / "oil-slide" / "config.json").exists())
        finally:
            srv_e.shutdown()
            srv_e.server_close()

        # 3) slow_down -> interval increases before subsequent poll
        state_slow = {
            "interval": 0.04,
            "token_responses": [
                (400, {"error": "authorization_pending"}),
                (400, {"error": "slow_down"}),
                (200, {"token": uuid4().hex, "user": {"email": "slow@example.com"}}),
            ],
        }
        srv_s, root_s = self._start_fake_server(state_slow)
        try:
            with tempfile.TemporaryDirectory() as tmp:
                home, xdg = Path(tmp) / "h", Path(tmp) / "x"
                home.mkdir()
                proc = self._run_node(["login", "--timeout", "5000"], env=self._base_env(home, xdg, root_s))
                self.assertEqual(proc.returncode, 0, msg=proc.stderr + proc.stdout)
                pts = state_slow["poll_times"]
                self.assertEqual(len(pts), 3)
                gap_before = pts[1] - pts[0]
                gap_after = pts[2] - pts[1]
                self.assertGreater(gap_after, gap_before + 0.03, msg=f"expected backoff: before={gap_before:.3f}s after={gap_after:.3f}s")
        finally:
            srv_s.shutdown()
            srv_s.server_close()

    def test_token_precedence_logout_whoami_and_legacy_files(self) -> None:
        state = {"balance": 88, "email": "owner@example.com"}
        server, root = self._start_fake_server(state)
        try:
            with tempfile.TemporaryDirectory() as tmp:
                tmp_dir = Path(tmp)
                home = tmp_dir / "home"
                xdg = tmp_dir / "xdg"
                home.mkdir()

                config_token, legacy_token, oil_token, slide_token = (uuid4().hex for _ in range(4))

                # Legacy oil/config.json MUST be ignored -> exit 3
                legacy_oil_dir = xdg / "oil"
                legacy_oil_dir.mkdir(parents=True)
                (legacy_oil_dir / "config.json").write_text(json.dumps({"token": legacy_token}), encoding="utf-8")
                proc_no_login = self._run_node(["balance"], env=self._base_env(home, xdg, root))
                self.assertEqual(proc_no_login.returncode, 3, msg=proc_no_login.stderr)
                self.assertIn(f"{root}/credits", proc_no_login.stderr)
                default_env = self._base_env(home, xdg, "")
                proc_default = self._run_node(["balance"], env=default_env)
                self.assertEqual(proc_default.returncode, 3, msg=proc_default.stderr)
                self.assertIn("https://slide.oiloil.org/credits", proc_default.stderr)

                # Config file oil-slide/config.json works
                slide_dir = xdg / "oil-slide"
                slide_dir.mkdir(parents=True)
                (slide_dir / "config.json").write_text(json.dumps({"token": config_token}), encoding="utf-8")
                proc_cfg = self._run_node(["whoami"], env=self._base_env(home, xdg, root))
                self.assertEqual(proc_cfg.returncode, 0, msg=proc_cfg.stderr)
                self.assertEqual(state["requests"][-1]["auth"], f"Bearer {config_token}")
                self.assertIn("owner@example.com", proc_cfg.stdout)
                self.assertIn("88", proc_cfg.stdout)

                # OIL_TOKEN overrides config.json
                proc_oil = self._run_node(
                    ["balance"],
                    env=self._base_env(home, xdg, root, {"OIL_TOKEN": oil_token}),
                )
                self.assertEqual(proc_oil.returncode, 0, msg=proc_oil.stderr)
                self.assertEqual(state["requests"][-1]["auth"], f"Bearer {oil_token}")
                self.assertIn("owner@example.com", proc_oil.stdout)

                # OIL_SLIDE_TOKEN overrides OIL_TOKEN and config.json
                proc_slide = self._run_node(
                    ["balance"],
                    env=self._base_env(
                        home,
                        xdg,
                        root,
                        {"OIL_SLIDE_TOKEN": slide_token, "OIL_TOKEN": oil_token},
                    ),
                )
                self.assertEqual(proc_slide.returncode, 0, msg=proc_slide.stderr)
                self.assertEqual(state["requests"][-1]["auth"], f"Bearer {slide_token}")

                # logout deletes oil-slide/config.json and prints credits page hint
                proc_out = self._run_node(["logout"], env=self._base_env(home, xdg, root))
                self.assertEqual(proc_out.returncode, 0, msg=proc_out.stderr)
                self.assertFalse((slide_dir / "config.json").exists())
                self.assertIn(f"{root}/credits", proc_out.stdout)
                # Legacy oil/config.json untouched
                self.assertTrue((legacy_oil_dir / "config.json").is_file())

                # Legacy oil/preferences.json read-only fallback without write-back
                legacy_pref = legacy_oil_dir / "preferences.json"
                legacy_pref.write_text(json.dumps({"image_tool": "host"}), encoding="utf-8")
                proc_pref_get = self._run_node(["pref"], env=self._base_env(home, xdg, root))
                self.assertEqual(proc_pref_get.returncode, 0, msg=proc_pref_get.stderr)
                self.assertIn("host", proc_pref_get.stdout)
                self.assertFalse((slide_dir / "preferences.json").exists())

                proc_pref_set = self._run_node(["pref", "set", "oiloil"], env=self._base_env(home, xdg, root))
                self.assertEqual(proc_pref_set.returncode, 0, msg=proc_pref_set.stderr)
                self.assertEqual(json.loads((slide_dir / "preferences.json").read_text(encoding="utf-8"))["image_tool"], "oiloil")
                # Old location not modified
                self.assertEqual(json.loads(legacy_pref.read_text(encoding="utf-8"))["image_tool"], "host")
        finally:
            server.shutdown()
            server.server_close()

    def test_requests_use_only_the_configured_host(self) -> None:
        # Spy on globalThis.fetch in Node to guarantee every request targets only OIL_IMAGE_API.
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            home = tmp_dir / "home"
            xdg = tmp_dir / "xdg"
            home.mkdir()
            spy_code = f"""
import {{ main }} from {json.dumps(self.SCRIPT.as_uri())};
const seen = [];
const allowedOrigin = 'http://127.0.0.1:45678';
globalThis.fetch = async (url, init) => {{
  const parsed = new URL(String(url));
  seen.push(parsed.href);
  if (parsed.origin !== allowedOrigin) {{
    throw new Error('UNEXPECTED_HOST:' + parsed.origin);
  }}
  if (parsed.pathname === '/api/cli/device') {{
    return new Response(JSON.stringify({{
      device_code: 'd1',
      user_code: 'WXYZ-1234',
      verification_uri: allowedOrigin + '/cli',
      verification_uri_complete: allowedOrigin + '/cli?code=WXYZ-1234',
      expires_in: 600,
      interval: 0.01,
    }}), {{ status: 200 }});
  }}
  if (parsed.pathname === '/api/cli/token') {{
    return new Response(JSON.stringify({{
      token: crypto.randomUUID(),
      user: {{ email: 'spy@example.com' }},
    }}), {{ status: 200 }});
  }}
  if (parsed.pathname === '/v1/credits') {{
    return new Response(JSON.stringify({{ balance: 100, user: {{ email: 'spy@example.com' }} }}), {{ status: 200 }});
  }}
  return new Response(JSON.stringify({{ error: 'not_found' }}), {{ status: 404 }});
}};
const c1 = await main(['login', '--timeout', '5000']);
const c2 = await main(['balance']);
const c3 = await main(['whoami']);
const c4 = await main(['logout']);
console.log('SPY_RESULT:' + JSON.stringify({{ codes: [c1, c2, c3, c4], seen }}));
"""
            proc = subprocess.run(
                ["node", "--input-type=module", "-e", spy_code],
                capture_output=True,
                text=True,
                timeout=20,
                env=self._base_env(home, xdg, "http://127.0.0.1:45678"),
            )
            self.assertEqual(proc.returncode, 0, msg=proc.stderr + proc.stdout)
            spy_line = [ln for ln in proc.stdout.splitlines() if ln.startswith("SPY_RESULT:")][-1]
            payload = json.loads(spy_line.removeprefix("SPY_RESULT:"))
            self.assertEqual(payload["codes"], [0, 0, 0, 0])
            self.assertGreaterEqual(len(payload["seen"]), 4)
            for u in payload["seen"]:
                self.assertTrue(u.startswith("http://127.0.0.1:45678/"), msg=f"Unexpected URL: {u}")


class TestExportImagesScript(unittest.TestCase):
    def test_export_images_3x4_resizes_to_canvas_and_packs_zip(self) -> None:
        import zipfile

        with tempfile.TemporaryDirectory() as tmp:
            deck_dir = Path(tmp) / "deck-3x4"
            ref_dir = deck_dir / "assets" / "reference"
            ref_dir.mkdir(parents=True)
            (deck_dir / "meta.json").write_text(
                json.dumps({"aspect_ratio": "3:4"}),
                encoding="utf-8",
            )
            # 1104x1472 is the standard 3:4 generation size (1K tier); canvas size is 1080x1440
            for idx in range(1, 4):
                Image.new("RGB", (1104, 1472), (20 * idx, 100, 180)).save(ref_dir / f"s{idx}.png")

            proc = run_py(SCRIPTS_DIR / "export_images.py", [str(deck_dir), "--json"])
            self.assertEqual(proc.returncode, 0, proc.stderr + proc.stdout)
            payload = json.loads(proc.stdout.strip().splitlines()[-1])
            self.assertTrue(payload["ok"])
            self.assertEqual(payload["ratio"], "3:4")
            self.assertEqual(payload["canvas"], {"width": 1080, "height": 1440})
            self.assertEqual(payload["count"], 3)
            self.assertEqual(payload["warnings"], [])

            for idx in range(1, 4):
                png_path = deck_dir / "dist" / "images" / f"0{idx}.png"
                self.assertTrue(png_path.is_file())
                with Image.open(png_path) as im:
                    self.assertEqual(im.size, (1080, 1440))

            zip_path = deck_dir / "dist" / "images.zip"
            self.assertTrue(zip_path.is_file())
            with zipfile.ZipFile(zip_path, "r") as zf:
                self.assertEqual(sorted(zf.namelist()), ["01.png", "02.png", "03.png"])

    def test_export_images_warns_and_upscales_when_smaller_than_canvas(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            deck_dir = Path(tmp) / "deck-small"
            ref_dir = deck_dir / "assets" / "reference"
            ref_dir.mkdir(parents=True)
            # 540x720 is half of 1080x1440 (exact 3:4 ratio, below canvas resolution)
            Image.new("RGB", (540, 720), (240, 230, 210)).save(ref_dir / "s1.png")

            proc = run_py(SCRIPTS_DIR / "export_images.py", ["--deck", str(deck_dir), "--ratio", "3:4", "--json"])
            self.assertEqual(proc.returncode, 0, proc.stderr + proc.stdout)
            payload = json.loads(proc.stdout.strip().splitlines()[-1])
            self.assertTrue(payload["ok"])
            self.assertEqual(len(payload["warnings"]), 1)
            self.assertIn("upscaling with Lanczos", payload["warnings"][0])
            self.assertIn("upscaling with Lanczos", proc.stderr)
            self.assertTrue(payload["images"][0]["upscaled"])
            with Image.open(deck_dir / "dist" / "images" / "01.png") as im:
                self.assertEqual(im.size, (1080, 1440))

    def test_export_images_rejects_aspect_ratio_mismatch_over_one_percent(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            deck_dir = Path(tmp) / "deck-mismatch"
            ref_dir = deck_dir / "assets" / "reference"
            ref_dir.mkdir(parents=True)
            Image.new("RGB", (1920, 1080), (10, 20, 30)).save(ref_dir / "s1.png")

            proc = run_py(SCRIPTS_DIR / "export_images.py", ["--deck", str(deck_dir), "--ratio", "3:4", "--json"])
            self.assertNotEqual(proc.returncode, 0)
            payload = json.loads(proc.stdout.strip().splitlines()[-1])
            self.assertFalse(payload["ok"])
            self.assertIn("does not match deck ratio 3:4", payload["error"])


class TestOilSlideConnectCliAndSandbox(unittest.TestCase):
    """Tests for oil-slide/scripts/oiloil-connect.mjs path sandbox, secret filtering, caps, write guards, and MCP stdio."""

    SCRIPT = SCRIPTS_DIR / "oiloil-connect.mjs"

    def test_sandbox_traversal_symlink_secrets_size_cap_and_write_guards(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp)
            root = base / "workspace"
            outside = base / "outside"
            root.mkdir()
            outside.mkdir()

            (root / "notes.md").write_text("# Lecture Notes\nHello Oil Slide", encoding="utf-8")
            (root / "sub").mkdir()
            (root / "sub" / "deck.txt").write_text("Slide 1 content", encoding="utf-8")
            (root / ".git").mkdir()
            (root / ".git" / "config").write_text("secret git config", encoding="utf-8")
            (root / "node_modules").mkdir()
            (root / "node_modules" / "pkg.js").write_text("module", encoding="utf-8")
            (root / ".env").write_text("API_KEY=secret", encoding="utf-8")
            (root / ".env.local").write_text("TOKEN=secret", encoding="utf-8")
            (root / "server.pem").write_text("-----BEGIN PRIVATE KEY-----", encoding="utf-8")
            (root / "private.key").write_text("key", encoding="utf-8")
            (root / "id_rsa").write_text("ssh-key", encoding="utf-8")
            (outside / "secret.txt").write_text("outside secret", encoding="utf-8")
            (root / "escape_link.txt").symlink_to(outside / "secret.txt")
            (root / "escape_dir").symlink_to(outside)

            script_url = self.SCRIPT.resolve().as_uri()
            node_code = f"""
import assert from 'node:assert/strict';
import {{ LocalSandbox }} from {json.dumps(script_url)};

const rootDir = {json.dumps(str(root))};
const missingDir = {json.dumps(str(base / "does-not-exist"))};
await assert.rejects(
  () => LocalSandbox.create(missingDir),
  err => err.code === 'invalid_root' && err.message === `找不到这个文件夹：${{missingDir}}。把命令里的路径换成你自己的文件夹，或者先 cd 进去再运行 connect .`
);
const ro = await LocalSandbox.create(rootDir, {{ writable: false, maxReadBytes: 1024 }});

// 1. Listing skips hidden, system, secret files, and external symlinks
const listed = await ro.list('', 2);
assert.equal(listed.ok, true);
const names = listed.entries.map(e => e.path);
assert.deepEqual(names, ['notes.md', 'sub', 'sub/deck.txt']);

// 2. Traversal rejected
for (const bad of ['../outside/secret.txt', '/etc/passwd', 'sub/../../outside/secret.txt']) {{
  await assert.rejects(() => ro.read(bad), err => err.code === 'outside_root');
}}

// 3. Symlink escape rejected
await assert.rejects(() => ro.read('escape_link.txt'), err => err.code === 'outside_root');
await assert.rejects(() => ro.list('escape_dir', 1), err => err.code === 'outside_root');

// 4. Secret and hidden files rejected
for (const secret of ['.env', '.env.local', '.git/config', 'node_modules/pkg.js', 'server.pem', 'private.key', 'id_rsa']) {{
  await assert.rejects(() => ro.read(secret), err => err.code === 'forbidden_path');
}}

// 5. Size cap, direct overwrite, move, and every-delete confirmation batching
const rw = await LocalSandbox.create(rootDir, {{ maxReadBytes: 64 }});

await assert.rejects(() => rw.write('big.bin', Buffer.alloc(128, 1)), err => err.code === 'too_large');
await rw.write(' exported.txt ', Buffer.from('ok-1'));
const readBack = await rw.read('exported.txt');
assert.equal(readBack.bytes.toString('utf8'), 'ok-1');

// Overwrite updates file directly without creating .oil-trash
const owRes = await rw.write('notes.md', Buffer.from('updated notes'));
assert.equal(owRes.overwritten, true);
assert.equal(owRes.trash_path, undefined);
assert.equal((await rw.read('notes.md')).bytes.toString('utf8'), 'updated notes');

// Move / rename within workspace acts directly without confirmation
const mvRes = await rw.move('exported.txt', 'renamed.txt');
assert.equal(mvRes.ok, true);
assert.equal((await rw.read('renamed.txt')).bytes.toString('utf8'), 'ok-1');

// Non-empty dir delete is rejected
await assert.rejects(() => rw.delete('sub'), err => err.code === 'dir_not_empty');

// Every delete requires confirmation and batches within a turn
await rw.write('b1.txt', Buffer.from('1'));
await rw.write('b2.txt', Buffer.from('2'));
await rw.write('b3.txt', Buffer.from('3'));
const p1 = await rw.delete('renamed.txt');
assert.equal(p1.ok, false);
assert.equal(p1.pending_confirmation, true);
assert.equal(p1.message, 'Agent 想删除 1 个文件：renamed.txt');

const p2 = await rw.delete('b1.txt');
assert.equal(p2.pending_confirmation, true);
assert.equal(p2.message, 'Agent 想删除 2 个文件：renamed.txt、b1.txt');

const p3 = await rw.delete('b2.txt');
assert.equal(p3.message, 'Agent 想删除 3 个文件：renamed.txt、b1.txt、b2.txt');

// Move out of existence (/dev/null) also enters the pending delete batch
const p4 = await rw.move('b3.txt', '/dev/null');
assert.equal(p4.pending_confirmation, true);
assert.equal(p4.message, 'Agent 想删除 4 个文件：renamed.txt、b1.txt、b2.txt 等 4 个');

// Confirming executes the entire batch
const confirmed = await rw.confirmBulkOperation();
assert.equal(confirmed.ok, true);
assert.equal(confirmed.executed, 4);
await assert.rejects(() => rw.read('renamed.txt'), err => err.code === 'not_found');
await assert.rejects(() => rw.read('b3.txt'), err => err.code === 'not_found');

await assert.rejects(() => rw.write('escape_dir/pwn.txt', Buffer.from('pwn')), err => err.code === 'outside_root');
console.log('SANDBOX_OK');
"""
            proc = subprocess.run(
                ["node", "--input-type=module", "-e", node_code],
                capture_output=True,
                text=True,
                timeout=20,
            )
            self.assertEqual(proc.returncode, 0, proc.stderr + proc.stdout)
            self.assertIn("SANDBOX_OK", proc.stdout)

    def test_mcp_stdio_tools_list_read_and_write(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "hello.md").write_text("Hello MCP", encoding="utf-8")

            requests_lines = "\n".join([
                json.dumps({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2024-11-05"}}),
                json.dumps({"jsonrpc": "2.0", "id": 2, "method": "tools/list"}),
                json.dumps({"jsonrpc": "2.0", "id": 3, "method": "tools/call", "params": {"name": "oil_list_files", "arguments": {}}}),
                json.dumps({"jsonrpc": "2.0", "id": 4, "method": "tools/call", "params": {"name": "oil_read_file", "arguments": {"path": "hello.md"}}}),
                json.dumps({"jsonrpc": "2.0", "id": 5, "method": "tools/call", "params": {"name": "oil_write_file", "arguments": {"path": "out.txt", "content": "Written via MCP"}}}),
                json.dumps({"jsonrpc": "2.0", "id": 6, "method": "tools/call", "params": {"name": "oil_move_file", "arguments": {"from": "out.txt", "to": "moved.txt"}}}),
                json.dumps({"jsonrpc": "2.0", "id": 7, "method": "tools/call", "params": {"name": "oil_delete_file", "arguments": {"path": "moved.txt"}}}),
                json.dumps({"jsonrpc": "2.0", "id": 8, "method": "tools/call", "params": {"name": "oil_read_file", "arguments": {"path": "moved.txt"}}}),
                json.dumps({"jsonrpc": "2.0", "id": 9, "method": "tools/call", "params": {"name": "oil_delete_file", "arguments": {"path": "moved.txt", "confirmed": True}}}),
            ]) + "\n"

            proc = subprocess.run(
                ["node", str(self.SCRIPT), "connect", str(root), "--mcp-stdio"],
                input=requests_lines,
                capture_output=True,
                text=True,
                timeout=20,
            )
            self.assertEqual(proc.returncode, 0, proc.stderr + proc.stdout)
            responses = [json.loads(line) for line in proc.stdout.strip().splitlines() if line.strip()]
            self.assertEqual(len(responses), 9)
            tool_names = [t["name"] for t in responses[1]["result"]["tools"]]
            self.assertEqual(
                tool_names,
                ["oil_list_files", "oil_read_file", "oil_write_file", "oil_delete_file", "oil_move_file"],
            )

            listed = json.loads(responses[2]["result"]["content"][0]["text"])
            self.assertTrue(listed["ok"])
            self.assertEqual(listed["entries"][0]["name"], "hello.md")

            read_res = json.loads(responses[3]["result"]["content"][0]["text"])
            self.assertTrue(read_res["ok"])
            self.assertEqual(read_res["content"], "Hello MCP")

            write_res = json.loads(responses[4]["result"]["content"][0]["text"])
            self.assertTrue(write_res["ok"])

            move_res = json.loads(responses[5]["result"]["content"][0]["text"])
            self.assertTrue(move_res["ok"])
            self.assertEqual(move_res["to"], "moved.txt")

            # Unconfirmed MCP delete returns "needs confirmation in Oil Slide" and does not delete yet
            pending_del = json.loads(responses[6]["result"]["content"][0]["text"])
            self.assertFalse(pending_del["ok"])
            self.assertTrue(pending_del["pending_confirmation"])
            self.assertIn("needs confirmation in Oil Slide", pending_del["error"])

            still_there = json.loads(responses[7]["result"]["content"][0]["text"])
            self.assertTrue(still_there["ok"])
            self.assertEqual(still_there["content"], "Written via MCP")

            # Local MCP client approval prompt (confirmed=True) executes the delete
            del_res = json.loads(responses[8]["result"]["content"][0]["text"])
            self.assertTrue(del_res["ok"])
            self.assertFalse((root / "moved.txt").exists())
            self.assertFalse((root / ".oil-trash").exists())


class TestSlideManifestSplitAndFidelity(unittest.TestCase):
    """Tests for extract_slide_dom.js, slide manifest schema, build_pptx_from_manifest, --from-manifest CLI, and fidelity."""

    def test_extract_slide_dom_js_and_manifest_schema_validation(self) -> None:
        sys.path.insert(0, str(SCRIPTS_DIR))
        import html_to_pptx as h2p

        js_path = SCRIPTS_DIR / "extract_slide_dom.js"
        self.assertTrue(js_path.is_file(), f"Missing {js_path}")
        self.assertIn("function extractSlideDom", h2p.EXTRACT_SLIDE_DOM_JS)
        self.assertEqual(h2p.MANIFEST_VERSION, 1)

        valid_manifest = {
            "manifest_version": 1,
            "canvas": {"width": 1920, "height": 1080},
            "slides": [
                {
                    "slideIdx": 1,
                    "backgroundColor": "rgb(15, 23, 42)",
                    "hasBackgroundImage": False,
                    "backgroundImageCss": "",
                    "motionPreset": "none",
                    "transition": "none",
                    "transitionDur": None,
                    "hasVisibleText": True,
                    "items": [
                        {
                            "kind": "box",
                            "rect": {"x": 80, "y": 80, "w": 400, "h": 120},
                            "backgroundColor": "rgb(30, 41, 59)",
                            "bgAlpha": 1.0,
                            "opacity": 1.0,
                            "radiusPx": 16.0,
                            "borders": {"top": [0, ""], "right": [0, ""], "bottom": [0, ""], "left": [0, ""]},
                        },
                        {
                            "kind": "text",
                            "align": "left",
                            "lines": [
                                {
                                    "x": 100,
                                    "y": 100,
                                    "w": 320,
                                    "h": 48,
                                    "runs": [
                                        {
                                            "text": "Manifest Title",
                                            "fontFamily": "Inter, sans-serif",
                                            "fontSize": 40.0,
                                            "fontWeight": 700,
                                            "fontStyle": "normal",
                                            "color": "rgb(255, 255, 255)",
                                            "opacity": 1.0,
                                            "letterSpacingPx": 0.0,
                                        }
                                    ],
                                }
                            ],
                        },
                    ],
                    "captureRequests": [],
                }
            ],
        }
        self.assertIs(h2p.validate_slide_manifest(valid_manifest, check_sanity=True), valid_manifest)
        self.assertEqual(h2p.get_unfulfilled_capture_requests(valid_manifest), [])

        # Schema rejections
        for bad in (
            None,
            [],
            {"manifest_version": 2, "canvas": {"width": 1920, "height": 1080}, "slides": [{"items": []}]},
            {"manifest_version": True, "canvas": {"width": 1920, "height": 1080}, "slides": [{"items": []}]},
            {"manifest_version": 1, "canvas": {"width": 0, "height": 1080}, "slides": [{"items": []}]},
            {"manifest_version": 1, "canvas": {"width": 1920, "height": 1080}, "slides": []},
            {"manifest_version": 1, "canvas": {"width": 1920, "height": 1080}, "slides": [{"items": [{"kind": "unknown"}]}]},
        ):
            with self.assertRaises(ValueError):
                h2p.validate_slide_manifest(bad)

        # Sanity rejections: visible text in DOM but zero text items
        no_text_manifest = {
            "manifest_version": 1,
            "canvas": {"width": 1920, "height": 1080},
            "slides": [
                {
                    "slideIdx": 1,
                    "hasVisibleText": True,
                    "items": [
                        {
                            "kind": "box",
                            "rect": {"x": 80, "y": 80, "w": 400, "h": 120},
                            "backgroundColor": "rgb(30, 41, 59)",
                        }
                    ],
                }
            ],
        }
        with self.assertRaisesRegex(ValueError, "zero text items"):
            h2p.validate_slide_manifest(no_text_manifest, check_sanity=True)

        # Sanity rejections: box outside canvas
        outside_manifest = {
            "manifest_version": 1,
            "canvas": {"width": 1920, "height": 1080},
            "slides": [
                {
                    "slideIdx": 1,
                    "hasVisibleText": False,
                    "items": [
                        {
                            "kind": "box",
                            "rect": {"x": 2200, "y": 100, "w": 300, "h": 120},
                            "backgroundColor": "rgb(30, 41, 59)",
                        }
                    ],
                }
            ],
        }
        with self.assertRaisesRegex(ValueError, "outside canvas"):
            h2p.validate_slide_manifest(outside_manifest, check_sanity=True)

    def test_build_pptx_from_manifest_with_bytes_and_cli_flag(self) -> None:
        import io
        from unittest import mock

        sys.path.insert(0, str(SCRIPTS_DIR))
        import html_to_pptx as h2p

        with tempfile.TemporaryDirectory() as tmp:
            td = Path(tmp)
            buf = io.BytesIO()
            Image.new("RGB", (320, 180), (58, 131, 239)).save(buf, format="PNG")
            png_bytes = buf.getvalue()

            manifest = {
                "manifest_version": 1,
                "canvas": {"width": 1080, "height": 1440},
                "slides": [
                    {
                        "slideIdx": 1,
                        "backgroundColor": "rgb(247, 248, 250)",
                        "hasBackgroundImage": False,
                        "backgroundImageCss": "",
                        "motionPreset": "none",
                        "transition": "none",
                        "transitionDur": None,
                        "hasVisibleText": True,
                        "items": [
                            {
                                "kind": "img",
                                "src": "assets/hero.png",
                                "naturalWidth": 320,
                                "naturalHeight": 180,
                                "opacity": 1.0,
                                "rect": {"x": 100, "y": 240, "w": 640, "h": 360},
                                "needsCapture": False,
                            },
                            {
                                "kind": "text",
                                "align": "left",
                                "lines": [
                                    {
                                        "x": 100,
                                        "y": 100,
                                        "w": 520,
                                        "h": 64,
                                        "runs": [
                                            {
                                                "text": "无浏览器构建 PPTX",
                                                "fontFamily": "PingFang SC, sans-serif",
                                                "fontSize": 48.0,
                                                "fontWeight": 700,
                                                "fontStyle": "normal",
                                                "color": "rgb(20, 23, 31)",
                                                "opacity": 1.0,
                                                "letterSpacingPx": 0.0,
                                            }
                                        ],
                                    }
                                ],
                            },
                            {
                                "kind": "text",
                                "align": "left",
                                "lines": [
                                    {
                                        "x": 100,
                                        "y": 180,
                                        "w": 420,
                                        "h": 36,
                                        "runs": [
                                            {
                                                "text": "01 / 01 · 原生可编辑文本",
                                                "fontFamily": "PingFang SC, sans-serif",
                                                "fontSize": 24.0,
                                                "fontWeight": 400,
                                                "fontStyle": "normal",
                                                "color": "rgb(84, 91, 105)",
                                                "opacity": 1.0,
                                                "letterSpacingPx": 0.0,
                                            }
                                        ],
                                    }
                                ],
                            },
                        ],
                        "captureRequests": [],
                    }
                ],
            }

            out_pptx = td / "from-bytes.pptx"
            # Verify Playwright is never imported or called during build_pptx_from_manifest
            with mock.patch.dict(sys.modules, {"playwright": None, "playwright.sync_api": None}):
                res = h2p.build_pptx_from_manifest(
                    manifest,
                    {"assets/hero.png": png_bytes},
                    out_pptx,
                )
            self.assertTrue(res["ok"], res)
            self.assertEqual(res["canvas"], {"width": 1080, "height": 1440})
            self.assertEqual(res["slide_count"], 1)
            self.assertEqual(res["compiled_slides"][0]["emitted"]["img"], 1)
            self.assertEqual(res["compiled_slides"][0]["emitted"]["text"], 2)

            # Test --from-manifest CLI flag with disk asset
            (td / "assets").mkdir(parents=True, exist_ok=True)
            (td / "assets" / "hero.png").write_bytes(png_bytes)
            manifest_json = td / "manifest.json"
            manifest_json.write_text(json.dumps(manifest, ensure_ascii=False), encoding="utf-8")
            cli_out = td / "from-cli.pptx"
            proc = run_py(
                SCRIPTS_DIR / "html_to_pptx.py",
                [
                    "--from-manifest",
                    str(manifest_json),
                    "--assets-dir",
                    str(td),
                    "--out",
                    str(cli_out),
                    "--audit",
                    "--json",
                ],
            )
            self.assertEqual(proc.returncode, 0, proc.stderr + proc.stdout)
            cli_payload = json.loads(proc.stdout)
            self.assertTrue(cli_payload["ok"])
            self.assertEqual(cli_payload["slide_count"], 1)
            self.assertTrue(cli_out.is_file())

    def test_classic_vs_manifest_fidelity_across_decks(self) -> None:
        sys.path.insert(0, str(SCRIPTS_DIR))
        import html_to_pptx as h2p

        def assert_pptx_identical(classic_path: Path, manifest_path: Path, label: str) -> None:
            p1 = Presentation(str(classic_path))
            p2 = Presentation(str(manifest_path))
            self.assertEqual(int(p1.slide_width), int(p2.slide_width), label)
            self.assertEqual(int(p1.slide_height), int(p2.slide_height), label)
            self.assertEqual(len(p1.slides), len(p2.slides), label)
            for s_idx, (s1, s2) in enumerate(zip(p1.slides, p2.slides), start=1):
                self.assertEqual(len(s1.shapes), len(s2.shapes), f"{label} slide {s_idx} shape count")
                for sh1, sh2 in zip(s1.shapes, s2.shapes):
                    self.assertEqual(sh1.shape_type, sh2.shape_type, f"{label} slide {s_idx} shape type")
                    for attr in ("left", "top", "width", "height"):
                        diff_px = abs(int(getattr(sh1, attr)) - int(getattr(sh2, attr))) / h2p.EMU_PER_PX
                        self.assertLessEqual(diff_px, 1.0, f"{label} slide {s_idx} {attr} diff={diff_px}px")
                    self.assertEqual(sh1.has_text_frame, sh2.has_text_frame)
                    if sh1.has_text_frame:
                        self.assertEqual(sh1.text_frame.text, sh2.text_frame.text, f"{label} slide {s_idx} text")
                        for para1, para2 in zip(sh1.text_frame.paragraphs, sh2.text_frame.paragraphs):
                            for r1, r2 in zip(para1.runs, para2.runs):
                                self.assertEqual(r1.text, r2.text)
                                self.assertEqual(r1.font.size, r2.font.size)
                                self.assertEqual(r1.font.bold, r2.font.bold)

        with tempfile.TemporaryDirectory() as tmp:
            td = Path(tmp)
            # Check real showcase & 3:4 decks if available in sibling evaluation directory
            sample_candidates = [
                Path("/Users/linzhihuang/Desktop/project/oil-art-ppt/eval/reports/showcase/decks/desk-lab/web/index.html"),
                Path("/Users/linzhihuang/Desktop/project/oil-art-ppt/eval/reports/showcase/decks/water-journey/web/index.html"),
                Path("/Users/linzhihuang/Desktop/project/oil-art-ppt/eval/reports/showcase/decks/procrastination/web/index.html"),
                Path("/Users/linzhihuang/Desktop/project/oil-art-ppt/eval/reports/skilltest/portrait-3x4-param/web/index.html"),
            ]
            existing_samples = [p for p in sample_candidates if p.is_file()]
            for hp in existing_samples:
                label = hp.parent.parent.name
                c_out = td / f"{label}-classic.pptx"
                m_out = td / f"{label}-manifest.pptx"
                serve_root, _ = h2p._infer_serve_root(hp)
                h2p.compile_html_to_pptx(hp, c_out)
                manifest = h2p.extract_manifest_from_html(hp)
                self.assertEqual(h2p.get_unfulfilled_capture_requests(manifest, serve_root), [])
                h2p.build_pptx_from_manifest(manifest, serve_root, m_out)
                assert_pptx_identical(c_out, m_out, label)

            # Always run a self-contained 16:9 and 3:4 fidelity comparison as well
            for ratio, (cw, ch) in (("16:9", (1920, 1080)), ("3:4", (1080, 1440))):
                deck_dir = td / f"synth-{cw}x{ch}"
                (deck_dir / "assets").mkdir(parents=True, exist_ok=True)
                Image.new("RGB", (400, 300), (40, 110, 220)).save(deck_dir / "assets" / "pic.png")
                html_file = deck_dir / "web" / "index.html"
                html_file.parent.mkdir(parents=True, exist_ok=True)
                html_file.write_text(
                    f"""<!doctype html><html><head><meta charset="utf-8"><style>
                    html, body {{ margin: 0; width: {cw}px; height: {ch}px; overflow: hidden; font-family: sans-serif; }}
                    .slide {{ display: none; position: relative; width: {cw}px; height: {ch}px; background: #F7F8FA; }}
                    .slide.is-active {{ display: block; }}
                    </style></head><body data-ratio="{ratio}" data-canvas="{cw}x{ch}">
                    <section class="slide is-active" data-slide="1">
                      <div style="position:absolute;left:64px;top:64px;width:420px;height:120px;background:#3A83EF;border-radius:16px;"></div>
                      <h1 style="position:absolute;left:88px;top:88px;font-size:48px;color:#FFFFFF;">Fidelity {ratio}</h1>
                      <img src="../assets/pic.png" style="position:absolute;left:64px;top:240px;width:400px;height:300px;" />
                    </section></body></html>""",
                    encoding="utf-8",
                )
                c_out = td / f"synth-{cw}x{ch}-classic.pptx"
                m_out = td / f"synth-{cw}x{ch}-manifest.pptx"
                h2p.compile_html_to_pptx(html_file, c_out)
                manifest = h2p.extract_manifest_from_html(html_file)
                h2p.build_pptx_from_manifest(manifest, deck_dir, m_out)
                assert_pptx_identical(c_out, m_out, f"synth-{ratio}")


class TestCropBackgroundPlaneExactness(unittest.TestCase):
    def test_render_background_plane_exact_at_borders_and_corners(self) -> None:
        if str(SCRIPTS_DIR) not in sys.path:
            sys.path.insert(0, str(SCRIPTS_DIR))
        import crop_asset as ca

        cases = [
            ((180.0, 190.0, 200.0), (0.04, 0.03, 0.02), (0.05, 0.04, 0.06), (0, 0, 1536, 864)),
            ((20.0, 240.0, 100.0), (0.15, -0.14, 0.08), (0.14, -0.10, -0.09), (12, 18, 524, 338)),
            ((-10.0, 260.0, 128.0), (0.05, -0.05, 0.0), (0.05, -0.05, 0.0), (0, 0, 400, 300)),
        ]
        for origin, dx, dy, box in cases:
            def _bg(x: int, y: int, _o=origin, _dx=dx, _dy=dy):
                return tuple(
                    max(0, min(255, round(v + sx * x + sy * y)))
                    for v, sx, sy in zip(_o, _dx, _dy)
                )

            _bg._plane = (origin, dx, dy)  # type: ignore[attr-defined]
            rendered = ca._render_background_plane(_bg, box)
            x0, y0, x1, y1 = box
            w, h = x1 - x0, y1 - y0
            self.assertEqual(rendered.size, (w, h))
            for py in (0, 1, 2, h // 2, h - 2, h - 1):
                for px in (0, 1, 2, w // 2, w - 2, w - 1):
                    got = rendered.getpixel((px, py))
                    exp = _bg(x0 + px, y0 + py)
                    err = max(abs(a - b) for a, b in zip(got, exp))
                    self.assertLessEqual(err, 1, f"pixel ({px},{py}) got={got} exp={exp}")


if __name__ == "__main__":
    unittest.main()
