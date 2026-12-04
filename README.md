# Rimuksh Kansal's site

A static site built with Effect 4.2, Effect UI, TypeScript, and Vite, published at https://slbotbm.github.io.

Typography uses `system-ui, sans-serif` for text and `ui-monospace, monospace` for code. These use fonts installed on the visitor's device, so normal text and code require no font downloads. KaTeX retains its own fonts for mathematical notation.

## Development

Use Node.js 22.12 or newer and pnpm 10.15.1 (pinned in `package.json`).

```sh
pnpm install --frozen-lockfile
pnpm dev
```

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Start Vite with server rendering and content reloads |
| `pnpm check` | Check TypeScript types |
| `pnpm lint` | Run Oxlint; warnings fail the command |
| `pnpm build` | Check types and prerender the static site to `dist/` |
| `pnpm preview` | Serve the production output locally |

## Content

Write posts in `src/content/blog/*.md`; nested directories are supported. Filenames become lowercase post URLs, for example `first-post.md` becomes `/blog/first-post/`. The build rejects colliding URLs and invalid frontmatter.

```md
---
title: 'A new post'
description: 'A short description'
pubDate: '2026-12-04'
# updatedDate: '2026-12-05'
# heroImage: '/images/example.webp'
---

Write Markdown here. Inline math uses $x^2$; display math uses $$ blocks.
```

Dates should use `YYYY-MM-DD` or an ISO timestamp. Legacy dates such as `Jul 08 2022` are interpreted in UTC. Put images and other public files in `public/`, referencing them with paths such as `/images/example.webp`.

Markdown supports GFM tables, task lists, syntax highlighting, and KaTeX math. Raw HTML and MDX are not supported; build interactive content as Effect UI components instead. Images are served as supplied, so resize and optimize them before adding them to `public/`.

## Architecture

- `src/domain/content.ts`: Effect schemas for metadata, compiled content, and page props.
- `src/services/markdown.ts`: injectable Markdown compiler with typed errors and tracing spans.
- `src/services/content.ts`: Effect FileSystem loading, YAML decoding, schema validation, date formatting, and bounded parallel compilation. `ContentLive` assembles the Node platform and compiler layers.
- `src/ui/`: Effect UI layout, pages, metadata, and rendering of compiled Markdown nodes.
- `src/entry.server.ts`: HTTP rendering during development and build-time prerender paths.
- `src/build/documents.ts`: RSS, sitemap index, sitemap, robots.txt, and GitHub Pages metadata.
- `vite.config.ts`: Effect UI's official prerender plugin, generated document assets, and Markdown reload support.

Effect UI, Markdown tooling, date formatting, and file access run during development and builds. Each generated page contains its full HTML without application JavaScript or hydration data. The site uses a fixed dark theme. Normal links navigate between static documents. Vite's development client is used only for local reloads. There is no production server or runtime content API.

Use direct Effect module imports, such as `effect/Schema` and `effect/ui/html/Html`, to avoid pulling unrelated modules into development bundles. When adding interactivity, give the interactive component its own client entry and hydrate only its mount node. Keep the page layout static; do not add whole-page hydration for a local interaction.

Effect and its Node platform package are pinned to matching versions. Effect UI is experimental; review its release notes when upgrading.

## Deployment

The GitHub Pages workflow installs dependencies using `pnpm install --frozen-lockfile`, runs Oxlint, builds the site, and uploads `dist/`. The output includes `/`, `/blog/`, `/about/`, individual posts, `404.html`, `rss.xml`, `sitemap-index.xml`, and `sitemap-0.xml`.

Update the site title, description, and canonical origin in `src/consts.ts`.
