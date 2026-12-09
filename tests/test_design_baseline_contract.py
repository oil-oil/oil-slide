"""Contract tests for oil-slide design baselines and cross-repo prompt anchors."""
from __future__ import annotations

import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
REFS_DIR = REPO_ROOT / "oil-slide" / "references"


class DesignBaselineContractTests(unittest.TestCase):
    def test_design_baseline_zh_and_en_single_paragraph(self) -> None:
        for filename in ("design-baseline.txt", "design-baseline-en.txt"):
            path = REFS_DIR / filename
            self.assertTrue(path.is_file(), f"Missing {path}")
            raw = path.read_text(encoding="utf-8")
            stripped = raw.strip()
            self.assertTrue(stripped, f"{filename} must not be empty")
            lines = [line for line in stripped.splitlines() if line.strip()]
            self.assertEqual(len(lines), 1, f"{filename} must be a single paragraph without blank lines")
            self.assertEqual(stripped, lines[0].strip())

    def test_zh_baseline_cross_repo_anchors_preserved(self) -> None:
        text = (REFS_DIR / "design-baseline.txt").read_text(encoding="utf-8").strip()
        self.assertEqual(
            text[:20],
            "设计要求：以顶级独立设计工作室的水准设计",
            "First 20 chars anchor used by oil-art-ppt deduplication must remain exact",
        )
        self.assertIn(
            "带本套画法自带的颗粒、纸纹或笔触质感，",
            text,
            "Flat-style texture replacement anchor must remain exact",
        )
        self.assertIn(
            "只带贴着地面的柔和投影，",
            text,
            "Flat-style shadow replacement anchor must remain exact",
        )
        self.assertNotIn(
            "（照片、插画或立体物件按本套风格）",
            text,
            "Ambiguous 3-way medium parenthetical must be removed",
        )

    def test_en_baseline_flat_style_anchors_preserved(self) -> None:
        text = (REFS_DIR / "design-baseline-en.txt").read_text(encoding="utf-8").strip()
        self.assertIn(
            "with the grain, paper texture, or brushwork native to this deck's art style",
            text,
        )
        self.assertIn("with soft ground contact shadow only", text)

    def test_prompt_compiler_and_art_directions_anchors(self) -> None:
        zh_baseline = (REFS_DIR / "design-baseline.txt").read_text(encoding="utf-8").strip()
        compiler_text = (REFS_DIR / "prompt-compiler.md").read_text(encoding="utf-8")

        self.assertIn(
            zh_baseline,
            compiler_text,
            "prompt-compiler.md must verbatim include design-baseline.txt",
        )
        start_idx = compiler_text.find("## 一、")
        end_idx = compiler_text.find("下面是 6 段各自要写清的东西：")
        self.assertNotEqual(start_idx, -1, "Missing '## 一、' anchor in prompt-compiler.md")
        self.assertNotEqual(end_idx, -1, "Missing '下面是 6 段各自要写清的东西：' anchor in prompt-compiler.md")
        self.assertLess(start_idx, end_idx, "Extraction anchors in prompt-compiler.md out of order")

        art_directions_text = (REFS_DIR / "art-directions.md").read_text(encoding="utf-8")
        self.assertIn("容易显土", art_directions_text)


if __name__ == "__main__":
    unittest.main()
