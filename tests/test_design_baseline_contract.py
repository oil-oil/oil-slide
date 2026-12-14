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

    def test_three_positive_sentences_with_shared_visual_direction(self) -> None:
        for filename, stop, anchors in [
            ("design-baseline.txt", "。", ("当代独立设计工作室", "中粗", "常规", "后排", "左上品牌标", "右下页码")),
            ("design-baseline-en.txt", ".", ("contemporary independent design studio", "medium-bold", "regular",
                                              "back row", "top left", "bottom right")),
        ]:
            text = (REFS_DIR / filename).read_text(encoding="utf-8").strip()
            with self.subTest(filename=filename):
                self.assertEqual(text.count(stop), 3)
                for anchor in (*anchors, "40–60%", "5%"):
                    self.assertIn(anchor, text)
                for obsolete in ("15%–25%", "15–25%", "不要", "scale down", "ground contact shadow"):
                    self.assertNotIn(obsolete, text)

    def test_consistent_color_routes_and_type_scale(self) -> None:
        art = (REFS_DIR / "art-directions.md").read_text(encoding="utf-8")
        for direction in ("同色系层叠", "双色对撞", "材质原色", "全彩叙事", "黑白加一色",
                          "现代编辑风", "建筑材质风", "暖纸人文风", "数据信息图风"):
            self.assertIn(f"| {direction} |", art)
        self.assertIn("禁选「黑白加一色」", art)
        self.assertIn("三个配色原型必须互不相同", art)
        for filename in ("prompt-compiler.md", "restore-and-pptx.md"):
            text = (REFS_DIR / filename).read_text(encoding="utf-8")
            for token in ("design_contract", "theme.chrome", 'data-role="page-num"', "22/28/40/60/88/132",
                          "600–700", "500–600", "ink_muted", "7:1"):
                self.assertIn(token, text)
            for obsolete in ("15%–25%", "300–500", "60/30/10"):
                self.assertNotIn(obsolete, text)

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
