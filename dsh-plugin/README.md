# dsh-oil-slide

DeepSeek Harness (`dsh`) plugin for **[Oil Slide](https://slide.oiloil.org)** (`oil-slide`) — designs the whole presentation as visual drafts first, then rebuilds every slide as an interactive HTML deck and editable native PowerPoint (`.pptx`).

Oil Slide 的 DeepSeek Harness 官方插件：在右侧栏提供与 Oil Slide Studio 对齐的设计稿画廊、实时 HTML 幻灯片画布、设计稿拉帘对比、离线单文件 HTML 导出与原生可编辑 PPTX 编译导出。

![Oil Slide Showcase](https://raw.githubusercontent.com/oil-oil/oil-slide/main/docs/assets/showcase.webp)

## Requirements

- **DeepSeek Harness**: `>=0.2.1-rc.2 <0.3.0-0` (Web UI / Desktop profile, e.g. `web`)
- **Node.js**: `>=22.19.0`
- **Optional local PPTX compilation**: Python `3.10+`, `Pillow`, `python-pptx`, and `playwright` / Chromium (check with the built-in `oil_slide_doctor` tool)

## Install

Replace `web` with your profile name if needed, then restart Harness to open the **Oil Slide** right-sidebar panel.

From npm (recommended once published):

```bash
dsh plugin --profile web add dsh-oil-slide
```

Or directly from GitHub:

```bash
dsh plugin --profile web add "github:oil-oil/oil-slide#path:/dsh-plugin"
```

## What It Provides

- **Single-source Skill registration**: Registers the bundled `oil-slide` skill (`SKILL.md`, `references/`, `scripts/`) via `ctx.skills.registerProvider`.
- **Studio-aligned right-sidebar workspace (`Oil Slide`)** with automatic Chinese / English UI via DSH locale:
  - **Drafts Gallery (`设计稿`)**: Uncropped multi-format design draft grid, exploration pool (`assets/explore/`), `2×2` overview, dark frosted lightbox with clickable page jump bar, citation copy, and one-click `Edit slide` prefill into the DSH composer.
  - **Live HTML Canvas (`幻灯片`)**: Scaled 16:9, 3:4, 9:16 and 1:1 deck preview with inlined local assets, lazy-mounted bottom thumbnail strip, split-curtain / full-page draft comparison, and fullscreen presentation mode.
  - **One-click Export**: Download offline single-file standalone `.html` (with interactive slide navigation intact) or compile & open native editable `.pptx`.
- **Host tools**:
  - `oil_slide_doctor`: Checks Python 3.10+, Pillow, `python-pptx`, Playwright/Chromium, `oil-slide` scripts, and Oil Slide image login status.
  - `oil_slide_assemble` rebuilds fragments and returns the actual canvas and theme variables.
  - `oil_slide_verify` runs Chromium HTML checks and returns the structural verdict, strict exit code, delivery status, chrome issues and skipped checks.
  - `oil_slide_manage_slides` deletes or reorders physical pages in one layer. Check the unbound counters and orphaned CSS selectors before export.
  - `oil_slide_media_slot` lists, fills or clears editable media slots. Shared chrome stays protected.
  - `oil_slide_compile_pptx`: Compiles `web/index.html` into an editable `.pptx` via `scripts/html_to_pptx.py --audit` (with optional background job execution).
  - `oil_slide_open_preview`: Expands and refreshes the right-sidebar panel on the `reference` or `canvas` tab.

Preview frames disable scripts and external loads. Standalone exports preserve the original interactive player and other embedded scripts. Open exported HTML only from trusted decks.

## Image Sign-In & Credits

Optional if your host already provides an image generation tool. To use the bundled Oil Slide image CLI:

```bash
node <skill>/scripts/oiloil-image.mjs login
```

Credentials are stored in `oil-slide/config.json` under your platform config directory (`$XDG_CONFIG_HOME` / `~/.config` / `%APPDATA%`). `OIL_SLIDE_TOKEN` and `OIL_TOKEN` environment overrides are also supported. Image generation uses **Oil Slide credits** — [check your balance or top up](https://slide.oiloil.org/credits?utm_source=github&utm_medium=readme).

## Development

```bash
pnpm install
pnpm sync:assets
pnpm check
```

`pnpm release:build` runs `scripts/sync-assets.mjs` and the build, writing `bundled-assets/` (the `oil-slide` skill and brand assets) and `lib/`. Both are committed so the plugin installs straight from npm or GitHub with no build step; rerun it and commit after changing the skill or the plugin source.
