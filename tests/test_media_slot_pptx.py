#!/usr/bin/env python3
"""Tests for data-media-slot DOM extraction, native fitted PPTX export, and verify_deck compatibility."""
from __future__ import annotations

import io
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from PIL import Image
from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE
from pptx.oxml.ns import qn

REPO_ROOT = Path(__file__).resolve().parents[1]
SCRIPTS_DIR = REPO_ROOT / "oil-slide" / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import deck_shell as ds  # noqa: E402
import html_to_pptx as h2p  # noqa: E402
import verify_deck as vd  # noqa: E402


def _make_striped_image(path: Path, width: int, height: int, horizontal: bool = True) -> None:
    """Create a 3-band image: Red (left/top), Green (center), Blue (right/bottom)."""
    im = Image.new("RGB", (width, height), (0, 200, 0))
    px = im.load()
    for y in range(height):
        for x in range(width):
            if horizontal:
                if x < width // 3:
                    px[x, y] = (220, 30, 30)
                elif x >= (2 * width) // 3:
                    px[x, y] = (30, 60, 220)
                else:
                    px[x, y] = (30, 190, 60)
            else:
                if y < height // 3:
                    px[x, y] = (220, 30, 30)
                elif y >= (2 * height) // 3:
                    px[x, y] = (30, 60, 220)
                else:
                    px[x, y] = (30, 190, 60)
    im.save(path, "PNG")


class TestMediaSlotPptx(unittest.TestCase):
    def test_cover_object_position_crops_accurately_without_distortion(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            td = Path(tmp)
            # Wide 900x300 (3:1) image with Red left / Green center / Blue right
            src = td / "wide.png"
            _make_striped_image(src, 900, 300, horizontal=True)

            # Target box is square 400x400 (1:1), so crop window is 300x300
            for label, pos_x, expected_dom in (
                ("left", 0.0, "R"),
                ("center", 0.5, "G"),
                ("right", 1.0, "B"),
            ):
                out_p, px, py, pw, ph = h2p._prepare_fitted_picture(
                    src,
                    100.0,
                    200.0,
                    400.0,
                    400.0,
                    object_fit="cover",
                    pos_x=pos_x,
                    pos_y=0.5,
                    radius_px=0.0,
                    tmp_dir=td / f"out-{label}",
                )
                self.assertEqual((px, py, pw, ph), (100.0, 200.0, 400.0, 400.0))
                with Image.open(out_p) as im:
                    self.assertEqual(im.size, (300, 300))
                    r, g, b = im.convert("RGB").getpixel((150, 150))
                    if expected_dom == "R":
                        self.assertGreater(r, 180)
                        self.assertLess(g, 80)
                    elif expected_dom == "G":
                        self.assertGreater(g, 150)
                        self.assertLess(r, 80)
                    else:
                        self.assertGreater(b, 180)
                        self.assertLess(r, 80)

    def test_contain_preserves_aspect_ratio_for_wide_and_portrait_images(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            td = Path(tmp)
            wide = td / "wide.png"
            portrait = td / "portrait.png"
            Image.new("RGB", (1200, 400), (40, 120, 220)).save(wide, "PNG")  # 3:1
            Image.new("RGB", (360, 640), (220, 120, 40)).save(portrait, "PNG")  # 9:16

            # 16:9 slot (800x450) at (100, 120)
            _, wx, wy, ww, wh = h2p._prepare_fitted_picture(
                wide,
                100.0,
                120.0,
                800.0,
                450.0,
                object_fit="contain",
                pos_x=0.5,
                pos_y=0.5,
                radius_px=0.0,
                tmp_dir=td,
            )
            self.assertAlmostEqual(ww / wh, 3.0, places=3)
            self.assertAlmostEqual(ww, 800.0, places=2)
            self.assertAlmostEqual(wx, 100.0, places=2)
            self.assertAlmostEqual(wy, 120.0 + (450.0 - wh) / 2.0, places=2)

            # Portrait 9:16 image inside 800x450 slot, right-aligned (pos_x=1.0)
            _, px, py, pw, ph = h2p._prepare_fitted_picture(
                portrait,
                100.0,
                120.0,
                800.0,
                450.0,
                object_fit="contain",
                pos_x=1.0,
                pos_y=0.5,
                radius_px=0.0,
                tmp_dir=td,
            )
            self.assertAlmostEqual(pw / ph, 360.0 / 640.0, places=3)
            self.assertAlmostEqual(ph, 450.0, places=2)
            self.assertAlmostEqual(px + pw, 900.0, places=2)
            self.assertAlmostEqual(py, 120.0, places=2)

    def test_parent_slot_inherited_radius_and_empty_vs_filled_pptx_export(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            td = Path(tmp)
            assets_dir = td / "assets" / "media"
            web_dir = td / "web"
            dist_dir = td / "dist"
            assets_dir.mkdir(parents=True)
            web_dir.mkdir(parents=True)
            dist_dir.mkdir(parents=True)

            shot = assets_dir / "demo-shot.png"
            _make_striped_image(shot, 1200, 675, horizontal=True)  # 16:9

            html_text = ds.assemble_deck_html(
                slides=[
                    {
                        "slide_number": 1,
                        "bg": "#F7F8FA",
                        "css": (
                            ".title { position:absolute; left:120px; top:96px; font-size:64px; font-weight:400; color:#141C27; margin:0; }"
                            ".slot-empty { position:absolute; left:120px; top:240px; width:1280px; height:720px; "
                            "display:flex; align-items:center; justify-content:center; overflow:hidden; "
                            "border-radius:16px; background:#FFFFFF; border:1px solid #E5E8EE; "
                            "box-shadow:0 12px 32px rgba(20, 23, 31, 0.08); }"
                            ".media-slot-placeholder { font-size:30px; font-weight:400; color:#98A2B3; text-align:center; }"
                        ),
                        "html": (
                            '<h1 class="title">空槽位留白页</h1>'
                            '<div class="media-slot slot-empty" data-media-slot="16:9" data-slot-fit="contain" data-slot-label="点击或拖入产品截图">'
                            '  <span class="media-slot-placeholder">点击或拖入产品截图</span>'
                            "</div>"
                        ),
                    },
                    {
                        "slide_number": 2,
                        "bg": "#F7F8FA",
                        "css": (
                            ".title { position:absolute; left:120px; top:96px; font-size:64px; font-weight:400; color:#141C27; margin:0; }"
                            ".slot-filled { position:absolute; left:120px; top:240px; width:1280px; height:720px; "
                            "overflow:hidden; border-radius:20px; background:#FFFFFF; border:1px solid #E5E8EE; "
                            "box-shadow:0 16px 36px rgba(20, 23, 31, 0.12); }"
                            ".slot-filled img { width:100%; height:100%; object-fit:cover; object-position:100% 50%; display:block; }"
                        ),
                        "html": (
                            '<h1 class="title">已填图槽位页</h1>'
                            '<div class="media-slot slot-filled" data-media-slot="16:9" data-slot-fit="cover" data-slot-filled="1">'
                            '  <img src="../assets/media/demo-shot.png" alt="Demo screenshot" />'
                            "</div>"
                        ),
                    },
                ],
                theme={"title": "Media Slot Contract Test", "bg": "#F7F8FA"},
            )
            html_path = web_dir / "index.html"
            html_path.write_text(html_text, encoding="utf-8")

            manifest = h2p.extract_manifest_from_html(html_path)
            s1, s2 = manifest["slides"][0], manifest["slides"][1]

            # Slide 1: empty slot box has boxShadow, placeholder text has isSlotPlaceholder=True
            s1_boxes = [it for it in s1["items"] if it.get("kind") == "box" and it.get("isMediaSlot")]
            self.assertEqual(len(s1_boxes), 1, msg=s1["items"])
            self.assertIsInstance(s1_boxes[0].get("boxShadow"), dict, msg=s1_boxes[0])
            s1_placeholders = [it for it in s1["items"] if it.get("kind") == "text" and it.get("isSlotPlaceholder")]
            self.assertEqual(len(s1_placeholders), 1, msg=s1["items"])

            # Slide 2: child <img> inherits parent border-radius (19px after 1px border), objectFit & posX
            s2_imgs = [it for it in s2["items"] if it.get("kind") == "img"]
            self.assertEqual(len(s2_imgs), 1, msg=s2["items"])
            img_it = s2_imgs[0]
            self.assertFalse(img_it["needsCapture"], msg=img_it)
            self.assertEqual(img_it.get("objectFit"), "cover")
            self.assertAlmostEqual(float(img_it.get("posX", -1)), 1.0, places=2)
            self.assertAlmostEqual(float(img_it.get("posY", -1)), 0.5, places=2)
            self.assertGreaterEqual(float(img_it.get("radiusPx", 0)), 18.0)
            self.assertIsInstance(img_it.get("slotShadow"), dict)
            self.assertTrue(img_it.get("shadowOwnedByParentBox"))

            # Compile to PPTX with audit
            pptx_path = dist_dir / "slot-test.pptx"
            res = h2p.compile_html_to_pptx(html_path, pptx_path, do_audit=True)
            self.assertTrue(res["ok"], msg=res)
            audit = res["audit"]
            self.assertEqual(audit["issues"], [], msg=audit)
            wrap_warns = [w for w in audit.get("warnings", []) if w.get("kind") == "wrap_none_centered"]
            self.assertEqual(wrap_warns, [], msg=wrap_warns)

            # Inspect PPTX XML: Slide 1 rounded shape has <a:outerShdw>, Slide 2 picture has transparent rounded corners
            prs = Presentation(str(pptx_path))
            self.assertEqual(len(prs.slides), 2)

            s1_shadows = prs.slides[0]._element.findall(f".//{qn('a:outerShdw')}")
            self.assertGreaterEqual(len(s1_shadows), 1, msg="Empty media-slot box should emit <a:outerShdw>")

            s2_pics = [sh for sh in prs.slides[1].shapes if sh.shape_type == MSO_SHAPE_TYPE.PICTURE]
            self.assertEqual(len(s2_pics), 1)
            pic_blob = s2_pics[0].image.blob
            with Image.open(io.BytesIO(pic_blob)) as emb:
                rgba = emb.convert("RGBA")
                ew, eh = rgba.size
                # Corners must be transparent due to inherited parent border-radius
                self.assertLess(rgba.getpixel((0, 0))[3], 25)
                self.assertLess(rgba.getpixel((ew - 1, 0))[3], 25)
                self.assertLess(rgba.getpixel((0, eh - 1))[3], 25)
                self.assertLess(rgba.getpixel((ew - 1, eh - 1))[3], 25)
                # Center must be opaque
                self.assertEqual(rgba.getpixel((ew // 2, eh // 2))[3], 255)

            # Verify verify_deck.py --skip-pptx and full PPTX audit pass cleanly
            out_verify = td / "verify"
            cmd = [
                sys.executable,
                str(SCRIPTS_DIR / "verify_deck.py"),
                "--html",
                str(html_path),
                "--pptx",
                str(pptx_path),
                "--out-dir",
                str(out_verify),
                "--no-render",
                "--json",
            ]
            proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
            self.assertEqual(proc.returncode, 0, msg=f"stdout={proc.stdout}\nstderr={proc.stderr}")
            vrep = json.loads(proc.stdout)
            self.assertTrue(vrep["verification_ok"], msg=vrep)

    def test_from_manifest_no_browser_cover_contain_and_rounded_corners(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            td = Path(tmp)
            assets_dir = td / "assets"
            assets_dir.mkdir(parents=True)

            wide = assets_dir / "wide.png"
            portrait = assets_dir / "portrait.png"
            _make_striped_image(wide, 900, 300, horizontal=True)
            _make_striped_image(portrait, 360, 640, horizontal=False)

            manifest = {
                "manifest_version": 1,
                "canvas": {"width": 1920, "height": 1080},
                "slides": [
                    {
                        "slideIdx": 1,
                        "backgroundColor": "rgb(247, 248, 250)",
                        "hasBackgroundImage": False,
                        "backgroundImageCss": "",
                        "hasVisibleText": True,
                        "items": [
                            {
                                "kind": "text",
                                "align": "left",
                                "lines": [
                                    {
                                        "x": 100,
                                        "y": 60,
                                        "w": 500,
                                        "h": 64,
                                        "runs": [
                                            {
                                                "text": "Manifest Slot Export",
                                                "fontFamily": "PingFang SC",
                                                "fontSize": 56,
                                                "fontWeight": 400,
                                                "color": "rgb(20, 28, 39)",
                                            }
                                        ],
                                    }
                                ],
                            },
                            {
                                "kind": "img",
                                "src": "assets/wide.png",
                                "objectFit": "cover",
                                "posX": 0.0,
                                "posY": 0.5,
                                "radiusPx": 24,
                                "slotShadow": {
                                    "color": "rgba(20, 23, 31, 0.14)",
                                    "offsetX": 0,
                                    "offsetY": 12,
                                    "blur": 28,
                                    "alpha": 0.14,
                                },
                                "rect": {"x": 100, "y": 200, "w": 600, "h": 600},
                                "needsCapture": False,
                            },
                            {
                                "kind": "img",
                                "src": "assets/portrait.png",
                                "objectFit": "contain",
                                "posX": 0.5,
                                "posY": 0.5,
                                "radiusPx": 0,
                                "rect": {"x": 820, "y": 200, "w": 960, "h": 540},
                                "needsCapture": False,
                            },
                        ],
                        "captureRequests": [],
                    }
                ],
            }
            manifest_path = td / "manifest.json"
            manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
            pptx_path = td / "manifest-out.pptx"

            proc = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPTS_DIR / "html_to_pptx.py"),
                    "--from-manifest",
                    str(manifest_path),
                    "--assets-dir",
                    str(td),
                    "--out",
                    str(pptx_path),
                    "--audit",
                    "--json",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(proc.returncode, 0, msg=f"stdout={proc.stdout}\nstderr={proc.stderr}")
            res = json.loads(proc.stdout)
            self.assertTrue(res["ok"], msg=res)
            self.assertEqual(res["audit"]["issues"], [], msg=res["audit"])

            prs = Presentation(str(pptx_path))
            pics = [sh for sh in prs.slides[0].shapes if sh.shape_type == MSO_SHAPE_TYPE.PICTURE]
            self.assertEqual(len(pics), 2)

            # Pic 0: cover posX=0.0 (red band) with 24px transparent rounded corners and outer shadow
            with Image.open(io.BytesIO(pics[0].image.blob)) as im0:
                rgba0 = im0.convert("RGBA")
                w0, h0 = rgba0.size
                self.assertEqual(w0, h0)
                self.assertLess(rgba0.getpixel((0, 0))[3], 25)
                r0, g0, b0, a0 = rgba0.getpixel((w0 // 2, h0 // 2))
                self.assertEqual(a0, 255)
                self.assertGreater(r0, 180)
            self.assertGreaterEqual(len(pics[0]._element.findall(f".//{qn('a:outerShdw')}")), 1)

            # Pic 1: contain portrait 9:16 inside 960x540 keeps 9:16 aspect ratio
            pic1_ratio = pics[1].width / float(pics[1].height)
            self.assertAlmostEqual(pic1_ratio, 360.0 / 640.0, places=2)


if __name__ == "__main__":
    unittest.main()
