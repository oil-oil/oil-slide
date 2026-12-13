"""Round-trip and failure-injection tests for assembled and single-file decks."""
from __future__ import annotations

import io
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

from PIL import Image

SCRIPTS = Path(__file__).resolve().parents[1] / "oil-slide" / "scripts"
sys.path.insert(0, str(SCRIPTS))
import deck_shell as shell
import fill_media_slot as media


class TestDeckPublication(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(tempfile.TemporaryDirectory())).resolve()
        self.web = self.root / "web"
        self.slides = self.web / "slides"
        self.slides.mkdir(parents=True)
        self.index = self.web / "index.html"
        self.first = self.slides / "s1.html"
        self.first.write_text("<h1>First</h1>", encoding="utf-8")
        self.source = self.slides / "s08.html"
        self.prefix = (
            '<!-- slide: {"bg": "#FCFCFC", "transition": "fade"} -->\n'
            '<style>.photo { width: 80% }</style>\n'
            '<div data-media-slot="1:1">Before</div>\n'
        )
        self.source.write_text(
            self.prefix + '<div data-media-slot="16:9" data-slot-id="after" class="photo">After</div>',
            encoding="utf-8",
        )
        self.rebuild()
        self.before = self.index.read_bytes()
        self.original = self.source.read_bytes()

    def rebuild(self):
        result = shell.assemble_from_slides_dir(self.slides, self.index)
        self.assertEqual(result["bytes"], self.index.stat().st_size)

    def fill(self):
        buf = io.BytesIO()
        Image.new("RGB", (80, 60), "blue").save(buf, format="PNG")
        return media.fill_slot_from_bytes(
            self.root, self.index, slide=2, slot=2, image_bytes=buf.getvalue(), filename="海岸.png"
        )

    def assert_intact(self):
        self.assertEqual(self.index.read_bytes(), self.before)
        self.assertEqual(self.source.read_bytes(), self.original)
        self.assertEqual(set(self.web.iterdir()), {self.index, self.slides})
        self.assertEqual(set(self.slides.iterdir()), {self.first, self.source})

    def test_atomic_partial_write(self):
        make_temp = tempfile.NamedTemporaryFile

        def interrupted_file(*args, **kwargs):
            stream = make_temp(*args, **kwargs)
            write = stream.write

            def interrupt(data):
                write(data[:32])
                raise OSError("interrupted write")

            stream.write = interrupt
            return stream

        with patch.object(tempfile, "NamedTemporaryFile", interrupted_file):
            with self.assertRaisesRegex(OSError, "interrupted write"):
                shell.compose_deck_file([{"html": "<p>Edited</p>"}], self.index)
        self.assert_intact()

    def test_rejects_bad_candidate_and_cleans_up_failed_replace(self):
        for markup in ("", "<!DOCTYPE html><html><body>truncated", "<!DOCTYPE html><body>\n</body>\n</html>"):
            with self.subTest(markup=markup), patch.object(shell, "assemble_deck_html", return_value=markup):
                with self.assertRaises(ValueError):
                    self.rebuild()
                self.assert_intact()
        with patch.object(os, "replace", side_effect=OSError("publish failed")):
            with self.assertRaisesRegex(OSError, "publish failed"):
                self.rebuild()
        self.assert_intact()

    def test_slot_round_trip(self):
        filled = self.fill()
        src = filled["src"]
        self.assertTrue((self.web / src).is_file())
        for action in ("fill", "pan", "clear"):
            with self.subTest(action=action):
                if action == "pan":
                    media.update_slot_style(self.index, slide=2, slot=2, fit="cover", position="75% 20%")
                elif action == "clear":
                    media.clear_slot(self.index, slide=2, slot=2)
                self.assertTrue(self.source.read_text().startswith(self.prefix))
                self.assertEqual(self.first.read_text(), "<h1>First</h1>")
                projected = self.index.read_bytes()
                self.rebuild()
                self.assertEqual(self.index.read_bytes(), projected)
                slots = media.list_slots(self.index)["slots"]
                self.assertEqual(slots[0]["status"], "empty")
                self.assertEqual(slots[1]["src"], None if action == "clear" else src)
                if action == "pan":
                    self.assertEqual((slots[1]["fit"], slots[1]["position"]), ("cover", "75% 20%"))

    def test_wrapped_and_json_sources_follow_assembly_order(self):
        alternate = self.slides / "s02.json"
        alternate.write_text(json.dumps({"slide_number": 8, "html": self.original.decode()}))
        os.utime(alternate, (1, 1))
        self.source.write_text('<section data-slide="8">' + self.original.decode() + "</section>")
        self.rebuild()
        src = self.fill()["src"]
        self.assertIn(src, self.source.read_text())
        self.assertNotIn(src, alternate.read_text())
        self.source.unlink()
        self.rebuild()
        self.fill()
        self.rebuild()
        self.assertEqual(media.list_slots(self.index)["slots"][1]["src"], src)
        self.assertEqual(json.loads(alternate.read_text())["slide_number"], 8)

    def test_stale_slot_does_not_overwrite_the_source(self):
        edited = self.original.replace(b'after', b'new-slot')
        self.source.write_bytes(edited)
        with self.assertRaises(media.SlotError):
            self.fill()
        self.assertEqual(self.index.read_bytes(), self.before)
        self.assertEqual(self.source.read_bytes(), edited)

    def test_removed_page_requires_rebuild(self):
        self.first.unlink()
        with self.assertRaises(media.SlotError) as error:
            self.fill()
        self.assertEqual(error.exception.status, 409)
        self.assertEqual(self.index.read_bytes(), self.before)
        self.assertEqual(self.source.read_bytes(), self.original)

    def test_new_slot_content_requires_rebuild(self):
        edited = self.original.replace(b"After", b"New placeholder")
        self.source.write_bytes(edited)
        with self.assertRaises(media.SlotError) as error:
            self.fill()
        self.assertEqual(error.exception.status, 409)
        self.assertEqual(self.index.read_bytes(), self.before)
        self.assertEqual(self.source.read_bytes(), edited)

    def test_slot_rolls_back_when_index_replace_fails(self):
        replace = os.replace

        def fail_index(src, dst):
            if dst == self.index:
                raise OSError("index unavailable")
            replace(src, dst)

        with patch.object(os, "replace", fail_index):
            with self.assertRaisesRegex(OSError, "index unavailable"):
                self.fill()
        self.assert_intact()
