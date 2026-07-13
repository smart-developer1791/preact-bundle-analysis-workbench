<div align="center">

# ✦ Preact Bundle Analysis Workbench

**A local bundle intelligence console for treemap exploration, budgets, duplicate detection, and baseline regression analysis.**

![Preact](https://img.shields.io/badge/Preact-10-673ab8?style=for-the-badge&logo=preact&logoColor=ffffff)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178c6?style=for-the-badge&logo=typescript&logoColor=ffffff)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=ffffff)
![D3](https://img.shields.io/badge/D3-Treemap-F9A03C?style=for-the-badge&logo=d3&logoColor=ffffff)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=ffffff)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new)

</div>

---

## ✨ Highlights

- **Dual Report Support:** Imports esbuild metafiles and normalized Webpack stats JSON without uploading build information.
- **Runtime Validation:** Uses Zod to validate supported report structures before normalization and provides clear unsupported-file feedback.
- **Responsive D3 Treemap:** Groups module contributions by output chunk and sizes interactive tiles from report bytes.
- **Module Navigator:** Sorts contributions by size and synchronizes list selection with the treemap and inspector.
- **Fuzzy Search:** Uses Fuse.js across module names, paths, package names, groups, and containing chunks.
- **Contribution Groups:** Separates application code, vendor modules, styles, and static assets with consistent visual categories.
- **Bundle Metrics:** Summarizes total output, JavaScript weight, vendor contribution, duplicate cost, emitted files, and package count.
- **Entry Budget:** Compares the entry output against an editable KiB budget and persists the threshold in IndexedDB.
- **Chunk Inventory:** Shows output name, kind, module count, imports, entry status, and emitted bytes.
- **Duplicate Detection:** Finds repeated vendor module paths that contribute to more than one output and calculates their combined cost.
- **Baseline Comparison:** Reports total, JavaScript, CSS, module, and chunk deltas against a second build report.
- **Module Inspector:** Displays full path, package, contribution size, output kind, bundle share, and containing chunk.
- **Portable Report Export:** Downloads a JSON summary with metrics, duplicates, comparison deltas, and budget status.
- **Desktop-First UI:** Prioritizes dense build analysis while keeping navigation, treemap, tables, and inspectors safely stacked on mobile.

## 🧱 Project Structure

```text
public/
|-- favicon.svg
|-- sample-metafile.json
`-- sample-metafile-baseline.json
src/
|-- app.tsx                       # report loading, filters, budget, tabs, and export
|-- main.tsx
|-- index.css
|-- components/
|   `-- treemap-view.tsx          # responsive D3 hierarchy layout and module tiles
`-- domain/
    |-- analysis.ts               # metrics, duplicate groups, and baseline deltas
    |-- parser.ts                 # Zod validation and esbuild/Webpack normalization
    `-- types.ts
```

## 🛠️ Tech Stack

- Preact 10 with Vite 8
- TypeScript 6
- Tailwind CSS 4
- `d3-hierarchy`
- `zod`
- `fuse.js`
- `filesize`
- `idb-keyval`
- `lucide-preact`

## 📦 Included Sample Data

- `public/sample-metafile.json` represents a current esbuild output with application, vendor, CSS, and repeated module contributions.
- `public/sample-metafile-baseline.json` represents the previous build used by the comparison view.
- The paired reports exercise entry-budget warnings, chunk inventory, duplicate detection, treemap selection, and positive regression deltas.
- Both reports load automatically and can be restored with **Load samples**.

## 📥 Supported Reports

For esbuild, generate a build with `metafile: true` and provide the resulting JSON object containing `inputs` and `outputs`.

For Webpack, export stats JSON containing module details and optional asset metadata:

```bash
webpack --profile --json > webpack-stats.json
```

Webpack configurations vary, so the normalizer expects top-level `modules` and can enrich chunk sizes from `assets` when those records are available.

## 🚀 Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

## 🔌 Extension Notes & Nuances

- Imported reports are parsed entirely in the browser and are never sent to a server.
- The workbench displays emitted bytes supplied by esbuild or Webpack; it does not estimate gzip or Brotli transfer sizes.
- Output size and module contribution size answer different questions and are intentionally kept as separate metrics.
- One module can contribute bytes to multiple outputs, so module contribution totals may differ from the physical emitted total.
- Duplicate detection uses repeated normalized vendor paths across chunks and does not claim semantic duplication between different package versions or source files.
- Baseline comparison requires a compatible second report and compares normalized aggregate metrics rather than source-level code changes.
- Treemap leaves exclude asset-only outputs without module contribution records while those files still remain part of output metrics and chunk inventory.
- Fuzzy filtering recalculates the treemap and navigator but does not modify the underlying snapshot or exported full-report metrics.
- The budget value is stored locally through IndexedDB and defaults to 190 KiB for the bundled sample.
- The UI is desktop-first because treemaps and build tables are dense, with contained horizontal scrolling and stacked inspectors on smaller screens.

## 🧪 Build & Checks

```bash
npm run build
npm run preview
```

The production build runs TypeScript validation before Vite emits the static application.

## 🌐 Vercel Deployment

The repository includes a Vite-ready `vercel.json` with SPA rewrites.

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "framework": "vite",
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "rewrites": [
    {
      "source": "/(.*)",
      "destination": "/index.html"
    }
  ]
}
```

## 📄 License

MIT License. See [LICENSE](./LICENSE).
