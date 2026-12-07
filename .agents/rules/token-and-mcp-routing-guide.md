# Token-Saving & Targeted MCP Routing Guide

Follow these strict routing rules to maximize code quality while minimizing token consumption across every task:

## 1. Code Exploration & Reading (Token Economy First)
- **Prefer `jcodemunch` first:** Use `get_file_outline`, `get_symbol`, and `search_symbols` to inspect structures and target symbols before reading raw files.
- **Avoid whole-file reads:** Never read files larger than ~200 lines in full unless strictly necessary. Use targeted `StartLine`/`EndLine` ranges.
- **Default to built-in tools:** Use native `read_file`, `edit_file`, `write_file`, and `run_command` for standard file and shell work.

## 2. Targeted UI, Design & Frontend Routing
- **UI & Visual Design:** Load the `frontend-design` skill when creating or upgrading UI pages, components, layouts, or styling.
- **Real-App Inspiration:** Invoke `mobbin` (`search_screens`, `search_flows`, `search_sections` — reading `search` skill first) only when designing or redesigning screens that benefit from real-world app patterns.
- **Figma Designs:** Invoke `figma` tools only when the user provides a Figma link/design or explicitly asks to work with Figma.
- **StitchMCP:** Invoke `StitchMCP` only when explicitly requested by the user or working on an existing Stitch project.

## 3. External Research & Engineering Quality
- **Web Search:** Use `tavily` (`tavily_search` / `tavily_extract`) or `search_web` only when up-to-date docs, live facts, or external API details are needed.
- **Performance & Verification:** Load `react-best-practices` or `verification-loop` only when specifically optimizing Next.js/React performance or running final verification checks.
- **Never invoke unrelated MCPs or skills** that do not directly serve the active task.

## 4. Paused Mobile Plugins (Future Project)
- Mobile plugins (`android-cli-plugin`, `flutter`, `firebase`) are intentionally kept installed in `C:\Users\Halawa\.gemini\config\config.json` with `"enabled": false` to save tokens during this web project, ready for instant re-enabling when the mobile app project begins.
