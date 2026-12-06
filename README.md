# Cortex — Notion + Obsidian Hybrid for iOS

Cortex is an offline-first knowledge base for iOS (built with React 19, TypeScript, Vite, and Capacitor 8) that combines **Notion's structured blocks and databases** with **Obsidian's wikilinks, backlinks, graph view, and portable Markdown vaults**.

## Features

- **Block Editor (`/`)**: 11 block types (`paragraph`, `h1`, `h2`, `h3`, `todo`, `bullet`, `numbered`, `quote`, `callout`, `code`, `divider`), page covers, emojis, focus mode, and live `Blocks ↔ Markdown` toggle.
- **Obsidian Knowledge Graph**: Bidirectional `[[Wikilinks]]` with `[[` autocomplete, `#tags`, automatic backlinks panel, and interactive HTML5 Canvas force-directed graph with zoom and pan.
- **Notion Databases**: Multiple collections with **Table**, **Kanban**, and **List** views, priority/status tracking, linked pages, templates, and CSV export.
- **Daily Notes**: Monthly calendar grid to jump to or create daily notes (`YYYY-MM-DD`).
- **3 Native Themes**: **Obsidian Dark**, **Notion Light**, and **OLED Black**, plus custom accent colors and typography (`SANS`, `SERIF`, `MONO`).
- **Offline Vault & Portability**: IndexedDB persistence with localStorage fallback, local PIN lock, `.md` multi-file import, `.zip` Markdown vault export, and full JSON backup/restore.

## Development

```bash
npm install
npm run typecheck
npm run test
npm run build
npx cap sync ios
```
