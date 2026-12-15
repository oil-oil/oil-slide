"""Check the actual Web Animations created by a standalone deck in Chromium."""
from __future__ import annotations

from pathlib import Path
import sys
import tempfile
import unittest

from playwright.sync_api import sync_playwright

SCRIPTS = Path(__file__).resolve().parents[1] / "oil-slide" / "scripts"
sys.path.insert(0, str(SCRIPTS))
import deck_shell as shell
from html_to_pptx import find_chrome_binary


class TestDeckMotionRuntime(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        engine = cls.enterClassContext(sync_playwright())
        cls.browser = engine.chromium.launch(executable_path=find_chrome_binary())
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        self.index = Path(self.enterContext(tempfile.TemporaryDirectory())) / "index.html"
        self.page = self.browser.new_page(reduced_motion="no-preference")
        self.addCleanup(self.page.close)

    def load(self, motion, *, query=""):
        shell.compose_deck_file([
            {"html": "<h1>Start</h1>"},
            {"html": (
                '<p id="alias" data-anim="fade" data-trigger="click" data-anim-order="1">A</p>'
                '<p id="primary" data-anim="fade" data-anim-trigger="click" data-anim-order="1">B</p>'
                '<p id="override" data-anim="fade" data-anim-trigger="auto" data-trigger="click" '
                'data-anim-order="1">C</p>'
                '<p id="implicit" data-trigger="click" data-anim-order="2">D</p>'
            )},
            {"html": "<p>Explicit fade</p>", "transition": "fade"},
            {"html": "<p>Short glide</p>", "transition_dur": 200},
        ], self.index, theme={"motion": motion} if motion else {})
        self.page.goto(self.index.as_uri() + query)

    def transition(self, slide):
        return self.page.evaluate("""n => {
            deckApi.goTo(n);
            const active = document.querySelector('.is-active');
            const effect = active.getAnimations()[0].effect;
            const frames = effect.getKeyframes();
            const timing = effect.getTiming();
            const outgoing = document.querySelector('.is-leaving').getAnimations()[0].effect;
            return {
                duration: timing.duration, ease: timing.easing, exit: outgoing.getTiming().duration,
                start: frames[0].transform, end: frames[1].transform,
                opacity: frames.map(f => Number(f.opacity)),
                delay: active.querySelector('#override')?.getAnimations()[0].effect.getTiming().delay,
            };
        }""", slide)

    def test_shared_chrome_skips_explicit_effects(self):
        chrome = ('<div data-oil-owned="chrome" data-morph-id="brand" data-anim="fade">'
                  '<b data-trigger="click" data-anim="fade">Logo</b></div>')
        shell.compose_deck_file([{"html": chrome}, {"html": chrome + '<p data-anim="fade">Body</p>'}],
                                self.index, theme={"contract": 2, "motion": "refined"})
        self.page.goto(self.index.as_uri())
        self.assertEqual(self.page.evaluate("""() => {
            deckApi.goTo(2);
            const shared = document.querySelector('.is-active [data-oil-owned]');
            return [shared.getAnimations({subtree:true}).length, shared.querySelectorAll('.is-step-hidden').length,
                    document.querySelectorAll('.deck-morph-underlay').length,
                    document.querySelector('.is-active p').getAnimations().length];
        }"""), [0, 0, 0, 1])

    def test_auto_glide(self):
        for preset, duration, dx, scale, ease in [
            ("refined", 380, 20, "", "cubic-bezier(0.22, 1, 0.36, 1)"),
            ("cinematic", 520, 44, " scale(0.985)", "cubic-bezier(0.16, 1, 0.3, 1)"),
        ]:
            with self.subTest(preset=preset):
                self.load(preset)
                for n, sign in [(2, 1), (1, -1)]:
                    motion = self.transition(n)
                    self.assertEqual(motion["duration"], duration)
                    self.assertEqual(motion["ease"], ease)
                    self.assertEqual(motion["exit"], round(duration * 0.82))
                    self.assertEqual(motion["opacity"], [0, 1])
                    self.assertEqual(motion["start"], f"translate3d({sign * dx}px, 0px, 0px){scale}")
                    self.assertEqual(motion["end"], "translate3d(0px, 0px, 0px)" + (" scale(1)" if scale else ""))
                    if n == 2:
                        self.assertEqual(motion["delay"], round(duration * 0.22))
                self.assertNotIn("translate", self.transition(3)["start"])
                self.assertEqual(self.transition(4)["duration"], 200)

    def test_trigger_alias_and_canonical_precedence(self):
        self.load("refined")
        self.assertEqual(self.page.evaluate("""() => {
            deckApi.next();
            const hidden = () => Array.from(document.querySelectorAll('.is-step-hidden'), p => p.id);
            const pending = hidden();
            const count = document.getElementById('alias').getAnimations().length;
            deckApi.next();
            const remaining = hidden();
            deckApi.next();
            return [pending, count, remaining, hidden(), deckApi.current(), deckApi.hasNextStep()];
        }"""), [["alias", "primary", "implicit"], 0, ["implicit"], [], 2, False])

    def test_static_fallback_capture_and_reduced_motion(self):
        for motion, query, reduced in [
            (None, "", False), ("bogus", "", False), ("refined", "?slide=1", False),
            ("cinematic", "", True),
        ]:
            with self.subTest(motion=motion, query=query):
                self.page.emulate_media(reduced_motion="reduce" if reduced else "no-preference")
                self.load(motion, query=query)
                self.assertEqual(self.page.evaluate("""() => {
                    deckApi.next();
                    return [document.getAnimations().length, deckApi.hasNextStep(),
                            document.querySelectorAll('.is-step-hidden').length, deckApi.current(),
                            deckApi.getMotionPreset()];
                }"""), [0, False, 0, 2, motion if query or reduced else "none"])
