"""Exercise on-disk recovery across genuine process death, including a second interruption."""
import json
import os
from pathlib import Path
import signal
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

from PIL import Image

SCRIPTS = Path(__file__).resolve().parents[1]/"oil-slide/scripts"
sys.path.insert(0, str(SCRIPTS))
import _slide_transaction as txn
import deck_shell
import manage_slides


class RecoveryTest(unittest.TestCase):
    def setUp(self):
        self.deck = Path(self.enterContext(tempfile.TemporaryDirectory())).resolve()
        self.web = self.deck/"web"
        self.index = self.web/"index.html"
        self.slides = self.web/"slides"
        self.slides.mkdir(parents=True)
        for n, name in enumerate(["alpha", "beta", "gamma"], 1):
            (self.slides/f"s{n:02}.html").write_text(f"<p>{name}</p>")
        self.notes = self.deck/"notes/speaker-notes.md"
        self.notes.parent.mkdir()
        self.notes.write_text("## Slide 1\nalpha\n## Slide 2\nbeta\n## Slide 3\ngamma\n")
        deck_shell.assemble_from_slides_dir(self.slides, self.index)

    def snapshot(self):
        return {p.relative_to(self.deck):p.read_bytes() if p.is_file() else None for p in self.deck.rglob("*")}

    def kill_after(self, layer, filename):
        script = f"""
from pathlib import Path
import os, sys, signal
sys.path.insert(0, {str(SCRIPTS)!r})
import manage_slides
original = Path.replace
def crash(src, dst):
    result = original(src, dst)
    if dst.name == {filename!r}:
        os.kill(os.getpid(), signal.SIGKILL)
    return result
Path.replace = crash
manage_slides.manage(Path.cwd(), {layer!r}, "delete", [1])
"""
        p = subprocess.run([sys.executable, "-B", "-c", script], cwd=self.deck, timeout=20)
        self.assertEqual(p.returncode, -signal.SIGKILL)
        self.assertEqual(len(list(self.deck.glob(".order-*/journal.json"))), 1)

    @unittest.skipUnless(hasattr(signal, "SIGKILL"), "needs POSIX process signals")
    def test_crash_after_index_rename_and_repeat_recovery_before_assembly(self):
        original = self.snapshot()
        self.kill_after("slides", "index.html")
        self.assertIn("beta", (self.slides/"s01.html").read_text())
        self.assertNotEqual(self.notes.read_bytes(), original[self.notes.relative_to(self.deck)])
        self.assertFalse((self.slides/"s03.html").exists())
        replace = os.replace

        def interrupt(src, dst):
            replace(src, dst)
            raise InterruptedError("second interruption")

        with patch.object(os, "replace", interrupt), self.assertRaises(InterruptedError):
            txn.recover(self.deck)
        self.assertEqual(len(list(self.deck.glob(".order-*/journal.json"))), 1)
        with tempfile.TemporaryDirectory() as tmp:
            dest = Path(tmp)/"index.html"
            deck_shell.assemble_from_slides_dir(self.slides, dest)
            self.assertEqual(dest.read_bytes(), original[Path("web/index.html")])
        self.assertEqual(self.snapshot(), original)
        txn.recover(self.deck)
        self.assertEqual(self.snapshot(), original)

    @unittest.skipUnless(hasattr(signal, "SIGKILL"), "needs POSIX process signals")
    def test_draft_archive_and_overview_recovered_before_next_edit(self):
        folder = self.deck/"assets/reference"
        folder.mkdir(parents=True)
        for n in [1, 2, 3]:
            Image.new("RGB", (100, 80), (60*n, 0, 0)).save(folder/f"s{n}.png")
        Image.new("RGB", (300, 160), "orange").save(folder/"deck-2x2.png")
        original = self.snapshot()
        self.kill_after("draft", "deck-2x2.png")
        self.assertTrue(list(folder.glob("_archive/*/s1.png")))
        with self.assertRaises(manage_slides.InvalidScope):
            manage_slides.manage(self.deck, "draft", "delete", [4])
        self.assertEqual(self.snapshot(), original)
        res = manage_slides.manage(self.deck, "draft", "delete", [2])
        self.assertEqual(len(res["archived"]), 1)
        self.assertEqual((self.deck/res["archived"][0]).read_bytes(), original[Path("assets/reference/s2.png")])
        self.assertEqual(list(self.deck.glob(".order-*")), [])

    def test_recovery_preserves_unrelated_directory_and_cleans_owned_stage(self):
        foreign = self.deck / (".order-" + "d"*32)
        foreign.mkdir()
        (foreign/"keep.txt").write_text("unrelated")
        with patch.object(txn.shutil, "rmtree", side_effect=InterruptedError), self.assertRaises(InterruptedError):
            with txn.candidate(self.deck) as stage:
                (stage/"scratch").touch()
        txn.recover(self.deck)
        self.assertFalse(stage.exists())
        self.assertEqual((foreign/"keep.txt").read_text(), "unrelated")

    def test_untrusted_journal_fails_closed(self):
        path = self.deck/(".order-"+"a"*32)
        path.mkdir()
        (path/"journal.json").write_text(json.dumps({"files":[["../escape", None, None]], "directories":[]}))
        before = self.snapshot()
        with self.assertRaisesRegex(ValueError, "Unexpected transaction target"):
            txn.recover(self.deck)
        self.assertEqual(self.snapshot(), before)
