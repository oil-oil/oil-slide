"""Regression tests for brand_ref Playwright browser discovery and SVG rasterization fallback."""
from __future__ import annotations

import base64
import io
import os
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

from PIL import Image

SCRIPT_DIR = Path(__file__).resolve().parents[1] / "oil-slide" / "scripts"
sys.path.insert(0, str(SCRIPT_DIR))
import brand_ref


class TestBrandRefBrowserDiscoveryAndFallback(unittest.TestCase):
    def test_find_browser_prefers_highest_numeric_playwright_revision_and_ignores_non_exec(self):
        with tempfile.TemporaryDirectory() as td:
            pw_root = Path(td)
            rel_bin = (
                "chrome-linux/chrome"
                if sys.platform.startswith("linux")
                else (
                    "chrome-mac/Chromium.app/Contents/MacOS/Chromium"
                    if sys.platform == "darwin"
                    else "chrome-win/chrome.exe"
                )
            )
            # Numeric sort: chromium-1200 must beat chromium-999 (lexicographically '9' > '1'!)
            old_bin = pw_root / "chromium-999" / rel_bin
            new_bin = pw_root / "chromium-1200" / rel_bin
            non_exec_newer = pw_root / "chromium-1300" / rel_bin
            for p in (old_bin, new_bin, non_exec_newer):
                p.parent.mkdir(parents=True, exist_ok=True)
                p.write_text("#!/bin/sh\n", encoding="utf-8")
            if os.name != "nt":
                old_bin.chmod(0o755)
                new_bin.chmod(0o755)
                non_exec_newer.chmod(0o644)

            orig_is_file = Path.is_file

            def _only_tmp_files(p: Path) -> bool:
                return str(p).startswith(str(pw_root)) and orig_is_file(p)

            with (
                patch.dict(os.environ, {"PLAYWRIGHT_BROWSERS_PATH": str(pw_root)}, clear=True),
                patch.object(brand_ref.shutil, "which", return_value=None),
                patch.object(Path, "is_file", _only_tmp_files),
            ):
                found = brand_ref.find_browser()
            expected = str(new_bin) if os.name != "nt" else str(non_exec_newer)
            self.assertEqual(found, expected)

    def test_find_browser_ignores_whitespace_env_and_missing_home(self):
        with (
            patch.dict(os.environ, {"PLAYWRIGHT_BROWSERS_PATH": "   "}, clear=True),
            patch.object(brand_ref.shutil, "which", return_value=None),
            patch.object(Path, "home", side_effect=RuntimeError("no home")),
            patch.object(Path, "is_file", return_value=False),
        ):
            self.assertIsNone(brand_ref.find_browser())

    def test_rasterize_svg_reaches_playwright_fallback_without_executable_path(self):
        buf = io.BytesIO()
        Image.new("RGBA", (64, 64), (58, 131, 239, 255)).save(buf, format="PNG")
        data_uri = "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")
        launch_calls: list[dict] = []

        class _FakePage:
            def goto(self, *a, **kw): pass
            def wait_for_function(self, *a, **kw): pass
            def evaluate(self, *a, **kw): return data_uri

        class _FakeBrowser:
            def new_page(self, **kw): return _FakePage()
            def close(self): pass

        class _FakePW:
            def __enter__(self):
                def _launch(**kw):
                    launch_calls.append(kw)
                    return _FakeBrowser()
                return SimpleNamespace(chromium=SimpleNamespace(launch=_launch))
            def __exit__(self, *a): return False

        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            svg_path = root / "mark.svg"
            svg_path.write_text(
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
                '<rect x="10" y="10" width="80" height="80" rx="16" fill="currentColor"/></svg>',
                encoding="utf-8",
            )
            out_png = root / "logo.png"

            with (
                patch.object(brand_ref, "find_browser", return_value=None),
                patch.dict(os.environ, {"CHROME_BIN": "", "CHROMIUM_BIN": "", "OIL_CHROME_BIN": ""}),
                patch.dict(sys.modules, {"playwright.sync_api": SimpleNamespace(sync_playwright=lambda: _FakePW())}),
            ):
                meta = brand_ref.rasterize_logo(svg_path, out_png, color_hex="#3A83EF", size_px=128)

            self.assertEqual(len(launch_calls), 1)
            self.assertNotIn("executable_path", launch_calls[0])
            self.assertTrue(out_png.is_file())
            self.assertEqual(meta["mode"], "RGBA")
            with Image.open(out_png) as im:
                self.assertEqual(im.mode, "RGBA")
                self.assertEqual(im.size, (128, 128))

    def test_rasterize_svg_reports_clear_error_when_all_rasterizers_fail(self):
        def _boom():
            raise RuntimeError("pw unavailable")

        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            svg_path = root / "mark.svg"
            svg_path.write_text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"></svg>', encoding="utf-8")
            with (
                patch.object(brand_ref, "find_browser", return_value=None),
                patch.object(brand_ref.shutil, "which", return_value=None),
                patch.dict(sys.modules, {"playwright.sync_api": SimpleNamespace(sync_playwright=_boom)}),
            ):
                with self.assertRaises(RuntimeError) as ctx:
                    brand_ref.rasterize_logo(svg_path, root / "logo.png", size_px=64)
            msg = str(ctx.exception)
            self.assertIn("no Chrome/Chromium binary found", msg)
            self.assertIn("playwright fallback failed", msg)
            self.assertIn("rsvg-convert not installed", msg)
            self.assertNotIn(": ;", msg)

    def test_parse_colors_arg_preserves_commas_inside_parentheses(self):
        parsed = brand_ref.parse_colors_arg(
            "#1677E8:中国移动蓝(目测,待核),#F4F8FD:冷白底，#0F1B2D:墨色"
        )
        self.assertEqual(
            parsed,
            [
                ("#1677E8", "中国移动蓝(目测,待核)"),
                ("#F4F8FD", "冷白底"),
                ("#0F1B2D", "墨色"),
            ],
        )
        # Wrapped parenthetical label still unwraps cleanly
        self.assertEqual(brand_ref.parse_colors_arg("#3A83EF (Cobalt)"), [("#3A83EF", "Cobalt")])


if __name__ == "__main__":
    unittest.main()
