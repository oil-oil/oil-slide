#!/usr/bin/env python3
"""Unit and HTTP API tests for oil-slide/scripts/fill_media_slot.py."""
from __future__ import annotations

import base64
import io
import json
import subprocess
import sys
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from pathlib import Path

from PIL import Image
from pptx import Presentation

REPO_ROOT = Path(__file__).resolve().parents[1]
SCRIPTS_DIR = REPO_ROOT / "oil-slide" / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import fill_media_slot as fms  # noqa: E402


SAMPLE_DECK_HTML = """<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<title>Slot Test Deck</title>
<style>
  html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: #F7F8FA; }
  .slide { position: relative; width: 1920px; height: 1080px; display: none; background: #F7F8FA; }
  .slide.is-active { display: block; }
  .media-slot { position: absolute; left: 900px; top: 200px; width: 880px; height: 495px; border-radius: 16px; background: #FFFFFF; border: 1px solid #E5E8EE; overflow: hidden; display: flex; align-items: center; justify-content: center; }
</style>
</head>
<body>
  <section class="slide is-active" data-slide="1">
    <h1>第一页产品演示</h1>
    <div class="media-slot" data-media-slot="16:9" data-slot-id="s1-hero" data-slot-fit="contain">
      <span class="media-slot-placeholder">16:9 · 产品实拍留位</span>
    </div>
  </section>
  <section class="slide" data-slide="2">
    <h1>第二页双槽对比</h1>
    <div class="media-slot" data-media-slot="16:9" data-slot-id="s2-left">
      <p class="slot-hint">左侧旧版界面</p>
    </div>
    <div class="media-slot" data-media-slot="16:9" data-slot-id="s2-right" data-slot-label="右侧新版界面">
      <span class="media-slot-placeholder">右侧新版界面</span>
    </div>
  </section>
  <script>
    (function () {
      const n = Number(new URLSearchParams(location.search).get('slide')) || 1;
      document.querySelectorAll('.slide').forEach((el, i) => {
        el.classList.toggle('is-active', i + 1 === n);
      });
    })();
  </script>
</body>
</html>
"""


def _make_png_bytes(width: int = 160, height: int = 90, color: tuple[int, int, int] = (58, 131, 239)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (width, height), color).save(buf, format="PNG")
    return buf.getvalue()


def _make_jpeg_bytes(width: int = 120, height: int = 80) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (width, height), (220, 80, 60)).save(buf, format="JPEG")
    return buf.getvalue()


def _make_deck(tmp_dir: Path) -> tuple[Path, Path]:
    deck_dir = tmp_dir / "deck"
    html_path = deck_dir / "web" / "index.html"
    html_path.parent.mkdir(parents=True, exist_ok=True)
    html_path.write_text(SAMPLE_DECK_HTML, encoding="utf-8")
    return deck_dir, html_path


class TestFillMediaSlotCLI(unittest.TestCase):
    def test_no_reverse_imports_in_render_scripts(self) -> None:
        for name in ("html_to_pptx.py", "extract_slide_dom.js", "verify_deck.py"):
            content = (SCRIPTS_DIR / name).read_text(encoding="utf-8")
            self.assertNotIn("fill_media_slot", content, f"{name} must not import or reference fill_media_slot")

    def test_list_json_reports_all_slots(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            deck_dir, _ = _make_deck(Path(tmp))
            proc = subprocess.run(
                [sys.executable, str(SCRIPTS_DIR / "fill_media_slot.py"), str(deck_dir), "--list", "--json"],
                capture_output=True,
                text=True,
                check=True,
            )
            payload = json.loads(proc.stdout)
            self.assertEqual(payload["slide_count"], 2)
            self.assertEqual(len(payload["slots"]), 3)
            self.assertEqual(payload["slots"][0]["slide"], 1)
            self.assertEqual(payload["slots"][0]["slot"], 1)
            self.assertEqual(payload["slots"][0]["ratio"], "16:9")
            self.assertEqual(payload["slots"][0]["label"], "16:9 · 产品实拍留位")
            self.assertEqual(payload["slots"][0]["status"], "empty")
            self.assertEqual(payload["slots"][1]["slide"], 2)
            self.assertEqual(payload["slots"][1]["slot"], 1)
            self.assertEqual(payload["slots"][1]["label"], "左侧旧版界面")
            self.assertEqual(payload["slots"][2]["slide"], 2)
            self.assertEqual(payload["slots"][2]["slot"], 2)
            self.assertEqual(payload["slots"][2]["label"], "右侧新版界面")

    def test_magic_byte_validation_accepts_rasters_and_rejects_spoofed_or_svg(self) -> None:
        self.assertEqual(fms.detect_raster_image(_make_png_bytes())[0], ".png")
        self.assertEqual(fms.detect_raster_image(_make_jpeg_bytes())[0], ".jpg")
        self.assertEqual(fms.detect_raster_image(b"GIF89a\x01\x00\x01\x00\x00\x00\x00")[0], ".gif")
        self.assertEqual(fms.detect_raster_image(b"RIFF\x24\x00\x00\x00WEBPVP8 ")[0], ".webp")
        self.assertEqual(fms.detect_raster_image(b"\x00\x00\x00\x1cftypavif\x00\x00\x00\x00avifmif1")[0], ".avif")

        with self.assertRaises(fms.SlotError):
            fms.detect_raster_image(b'<svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10"/></svg>')
        with self.assertRaises(fms.SlotError):
            fms.detect_raster_image(b"NOT_A_REAL_PNG_FILE_CONTENT_12345")
        with self.assertRaises(fms.SlotError):
            fms.detect_raster_image(b"")

    def test_cli_fill_rejects_fake_png_and_svg(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            td = Path(tmp)
            deck_dir, _ = _make_deck(td)
            fake_png = td / "fake.png"
            fake_png.write_text("<svg xmlns='http://www.w3.org/2000/svg'></svg>", encoding="utf-8")

            proc = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPTS_DIR / "fill_media_slot.py"),
                    str(deck_dir),
                    "--slide",
                    "1",
                    "--slot",
                    "1",
                    "--image",
                    str(fake_png),
                    "--json",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertNotEqual(proc.returncode, 0)
            self.assertIn("SVG", proc.stderr)

    def test_cli_fill_cover_position_clear_lossless_and_recompile(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            td = Path(tmp)
            deck_dir, html_path = _make_deck(td)
            img_path = td / "My Hero Shot.png"
            img_path.write_bytes(_make_png_bytes(320, 180))

            # 1. Fill slide 1 slot 1 with cover + custom position + recompile
            proc = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPTS_DIR / "fill_media_slot.py"),
                    str(deck_dir),
                    "--slide",
                    "1",
                    "--slot",
                    "1",
                    "--image",
                    str(img_path),
                    "--fit",
                    "cover",
                    "--position",
                    "25% 70%",
                    "--recompile",
                    "--json",
                ],
                capture_output=True,
                text=True,
                check=True,
            )
            res = json.loads(proc.stdout)
            self.assertTrue(res["ok"])
            self.assertEqual(res["slot"]["fit"], "cover")
            self.assertEqual(res["slot"]["position"], "25% 70%")
            self.assertTrue(res["slot"]["src"].startswith("../assets/media/slot-"))
            self.assertTrue(res["slot"]["src"].endswith("-My-Hero-Shot.png"))

            # Verify saved asset is single-level inside assets/media
            saved = Path(res["slot"]["saved_path"])
            self.assertEqual(saved.parent, (deck_dir / "assets" / "media").resolve())
            self.assertTrue(saved.is_file())

            # Verify valid PPTX was compiled
            pptx_path = Path(res["pptx_path"])
            self.assertTrue(pptx_path.is_file())
            prs = Presentation(str(pptx_path))
            self.assertEqual(len(prs.slides), 2)

            # Verify HTML preserves data-slot-label and has filled markers
            html_after_fill = html_path.read_text(encoding="utf-8")
            self.assertIn('data-slot-filled="1"', html_after_fill)
            self.assertIn('data-slot-fit="cover"', html_after_fill)
            self.assertIn('data-slot-label="16:9 · 产品实拍留位"', html_after_fill)
            self.assertIn("object-fit:cover;object-position:25% 70%;display:block;", html_after_fill)

            # 2. Clear slide 1 slot 1 and verify lossless placeholder restoration
            proc_clear = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPTS_DIR / "fill_media_slot.py"),
                    str(deck_dir),
                    "--slide",
                    "1",
                    "--slot",
                    "1",
                    "--clear",
                    "--json",
                ],
                capture_output=True,
                text=True,
                check=True,
            )
            clear_res = json.loads(proc_clear.stdout)
            self.assertEqual(clear_res["slot"]["status"], "empty")
            self.assertEqual(clear_res["slot"]["label"], "16:9 · 产品实拍留位")

            html_after_clear = html_path.read_text(encoding="utf-8")
            self.assertNotIn('data-slot-filled="1"', html_after_clear)
            self.assertIn('<span class="media-slot-placeholder">16:9 · 产品实拍留位</span>', html_after_clear)


class TestFillMediaSlotServer(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory()
        self.td = Path(self._tmp.name)
        self.deck_dir, self.html_path = _make_deck(self.td)
        # Create an outside secret file to verify traversal blocking
        (self.td / "outside-secret.txt").write_text("TOP_SECRET", encoding="utf-8")
        self.server, self.ctx, self.url = fms.create_slot_server(self.deck_dir, port=0)
        self.port = self.server.server_address[1]
        self.base = f"http://127.0.0.1:{self.port}"
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()

    def tearDown(self) -> None:
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=3)
        self._tmp.cleanup()

    def _request(
        self,
        path: str,
        *,
        method: str = "GET",
        headers: dict[str, str] | None = None,
        json_body: dict | None = None,
    ) -> tuple[int, bytes, dict[str, str]]:
        data = json.dumps(json_body).encode("utf-8") if json_body is not None else None
        req_headers = dict(headers or {})
        if data is not None:
            req_headers.setdefault("Content-Type", "application/json")
        req = urllib.request.Request(self.base + path, data=data, headers=req_headers, method=method)
        try:
            with urllib.request.urlopen(req, timeout=5) as resp:
                return resp.status, resp.read(), dict(resp.headers.items())
        except urllib.error.HTTPError as err:
            try:
                return err.code, err.read(), dict(err.headers.items())
            finally:
                err.close()

    def test_token_enforcement_and_path_traversal_blocked(self) -> None:
        # Missing token on root & API -> 403
        status, _, _ = self._request("/")
        self.assertEqual(status, 403)
        status, _, _ = self._request("/api/state")
        self.assertEqual(status, 403)
        status, _, _ = self._request("/api/fill", method="POST", json_body={"slide": 1, "slot": 1})
        self.assertEqual(status, 403)

        # Wrong token -> 403
        status, _, _ = self._request("/api/state", headers={"X-Oil-Token": "wrong-token"})
        self.assertEqual(status, 403)

        # Valid token on root -> 200 + Set-Cookie + nosniff + no red danger style
        status, body, hdrs = self._request(f"/?token={self.ctx.token}")
        self.assertEqual(status, 200)
        self.assertIn(b"Oil Slide", body)
        self.assertIn("oil_slot_token=", hdrs.get("Set-Cookie", ""))
        self.assertEqual(hdrs.get("X-Content-Type-Options"), "nosniff")
        self.assertNotIn(b"#C93B3B", body)
        self.assertNotIn(b"is-danger", body)

        # JSON API and static /deck/* responses also send X-Content-Type-Options: nosniff
        status, _, api_hdrs = self._request("/api/state", headers={"X-Oil-Token": self.ctx.token})
        self.assertEqual(status, 200)
        self.assertEqual(api_hdrs.get("X-Content-Type-Options"), "nosniff")

        status, _, deck_hdrs = self._request(f"/deck/web/index.html?token={self.ctx.token}")
        self.assertEqual(status, 200)
        self.assertEqual(deck_hdrs.get("X-Content-Type-Options"), "nosniff")

        # Path traversal attempts with valid token -> 403
        for bad_path in (
            f"/deck/../outside-secret.txt?token={self.ctx.token}",
            f"/deck/%2e%2e/outside-secret.txt?token={self.ctx.token}",
            f"/deck/web/../../outside-secret.txt?token={self.ctx.token}",
        ):
            status, body, _ = self._request(bad_path)
            self.assertEqual(status, 403, f"Expected 403 for {bad_path}, got {status}")
            self.assertNotIn(b"TOP_SECRET", body)

    def test_api_fill_style_clear_and_zero_editor_pollution_in_html(self) -> None:
        hdrs = {"X-Oil-Token": self.ctx.token}
        b64_png = base64.b64encode(_make_png_bytes(200, 120)).decode("ascii")

        # Fill slide 2 slot 1 via HTTP API
        status, body, _ = self._request(
            "/api/fill",
            method="POST",
            headers=hdrs,
            json_body={
                "slide": 2,
                "slot": 1,
                "filename": "dashboard.png",
                "data_base64": b64_png,
                "fit": "contain",
            },
        )
        self.assertEqual(status, 200, body.decode("utf-8", errors="replace"))
        payload = json.loads(body.decode("utf-8"))
        self.assertEqual(payload["slot"]["status"], "filled")
        self.assertEqual(payload["slot"]["label"], "左侧旧版界面")

        # Update style to cover + 30% 60%
        status, body, _ = self._request(
            "/api/style",
            method="POST",
            headers=hdrs,
            json_body={"slide": 2, "slot": 1, "fit": "cover", "position": "30% 60%"},
        )
        self.assertEqual(status, 200)
        payload = json.loads(body.decode("utf-8"))
        self.assertEqual(payload["slot"]["fit"], "cover")
        self.assertEqual(payload["slot"]["position"], "30% 60%")

        # Verify web/index.html on disk is 100% clean (zero editor script/CSS/transient attributes)
        disk_html = self.html_path.read_text(encoding="utf-8")
        for forbidden in (
            "oil-filler",
            "X-Oil-Token",
            "data-oil-filler-runtime",
            "floating-bar",
            "oil_slot_token",
            self.ctx.token,
        ):
            self.assertNotIn(forbidden, disk_html)
        self.assertIn('data-slot-filled="1"', disk_html)
        self.assertIn("object-fit:cover;object-position:30% 60%;display:block;", disk_html)

        # Clear slide 2 slot 1 via HTTP API
        status, body, _ = self._request(
            "/api/clear",
            method="POST",
            headers=hdrs,
            json_body={"slide": 2, "slot": 1},
        )
        self.assertEqual(status, 200)
        disk_html = self.html_path.read_text(encoding="utf-8")
        self.assertIn('<span class="media-slot-placeholder">左侧旧版界面</span>', disk_html)

    def test_invalid_slide_or_slot_params_return_400_not_500(self) -> None:
        hdrs = {"X-Oil-Token": self.ctx.token}
        for endpoint in ("/api/style", "/api/clear", "/api/fill"):
            for bad_payload in (
                {"slide": "bad", "slot": 1},
                {"slide": 1, "slot": "abc"},
                {"slide": 0, "slot": 1},
                {"slide": -2, "slot": 1},
                {"slide": True, "slot": 1},
                {"slide": 1},
            ):
                status, body, _ = self._request(endpoint, method="POST", headers=hdrs, json_body=bad_payload)
                self.assertEqual(status, 400, f"{endpoint} with {bad_payload} returned {status}: {body!r}")

    def test_list_slots_parses_multiratio_canvas_metadata(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            td = Path(tmp)
            # 3:4 portrait with both data-ratio and data-canvas
            p_34 = td / "portrait.html"
            p_34.write_text(
                '<!DOCTYPE html><html><body data-ratio="3:4" data-canvas="1080x1440">'
                '<section class="slide" data-slide="1"><div data-media-slot="3:4"></div></section>'
                "</body></html>",
                encoding="utf-8",
            )
            info_34 = fms.list_slots(p_34)
            self.assertEqual(info_34["ratio"], "3:4")
            self.assertEqual(info_34["canvas_width"], 1080)
            self.assertEqual(info_34["canvas_height"], 1440)

            # 9:16 with only data-canvas
            p_916 = td / "vertical.html"
            p_916.write_text(
                '<!DOCTYPE html><html><body data-canvas="1080x1920">'
                '<section class="slide" data-slide="1"><div data-media-slot="9:16"></div></section>'
                "</body></html>",
                encoding="utf-8",
            )
            info_916 = fms.list_slots(p_916)
            self.assertEqual(info_916["ratio"], "9:16")
            self.assertEqual(info_916["canvas_width"], 1080)
            self.assertEqual(info_916["canvas_height"], 1920)

            # 1:1 with only data-ratio
            p_11 = td / "square.html"
            p_11.write_text(
                '<!DOCTYPE html><html><body data-ratio="1:1">'
                '<section class="slide" data-slide="1"><div data-media-slot="1:1"></div></section>'
                "</body></html>",
                encoding="utf-8",
            )
            info_11 = fms.list_slots(p_11)
            self.assertEqual(info_11["ratio"], "1:1")
            self.assertEqual(info_11["canvas_width"], 1440)
            self.assertEqual(info_11["canvas_height"], 1440)


if __name__ == "__main__":
    unittest.main()
