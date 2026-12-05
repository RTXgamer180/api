# Minecraft Player Media API

Static Minecraft Java player skin renders and animation GIFs, hosted entirely on **GitHub Pages**.

Media URLs return the **raw image / GIF bytes** — no HTML wrappers, no preview pages.

**Live site:** https://rtxgamer180.github.io/api/

---

## Example URLs (player `Raphi1602`)

| Type | URL |
|------|-----|
| Skin texture | https://rtxgamer180.github.io/api/media/Raphi1602/skin.png |
| Head | https://rtxgamer180.github.io/api/media/Raphi1602/head.png |
| Bust | https://rtxgamer180.github.io/api/media/Raphi1602/bust.png |
| Body | https://rtxgamer180.github.io/api/media/Raphi1602/body.png |
| Waving GIF | https://rtxgamer180.github.io/api/media/Raphi1602/animation/waving.gif |
| Walking GIF | https://rtxgamer180.github.io/api/media/Raphi1602/animation/walking.gif |
| Running GIF | https://rtxgamer180.github.io/api/media/Raphi1602/animation/running.gif |
| Crouching GIF | https://rtxgamer180.github.io/api/media/Raphi1602/animation/crouching.gif |
| Idle GIF | https://rtxgamer180.github.io/api/media/Raphi1602/animation/idle.gif |
| Jumping GIF* | https://rtxgamer180.github.io/api/media/Raphi1602/animation/jumping.gif |

\* Jumping is approximated (library has no dedicated jump motion).

---

## Why GitHub Actions?

GitHub Pages is static. It cannot generate a GIF when someone requests a URL.

1. You run the **Generate Minecraft Player Media** workflow.
2. It downloads the skin, renders PNGs + GIFs offline.
3. It commits the files under `media/<Username>/`.
4. Pages serves the committed files as raw media.

---

## Setup (first time)

1. Create a public repository named **`api`** under your account (`rtxgamer180`).
2. Upload **the contents of this project** into the **root** of that repository  
   (do **not** nest them inside another folder).
3. Enable GitHub Pages:
   - **Settings → Pages**
   - Source: **Deploy from a branch**
   - Branch: `main` (or `master`) / folder: `/ (root)`
4. Give Actions write permission:
   - **Settings → Actions → General → Workflow permissions**
   - Select **Read and write permissions**
   - Save
5. Wait for the first Pages deployment.

---

## Generate media

### From the GitHub UI

1. Open the repo → **Actions** tab.
2. Select **Generate Minecraft Player Media**.
3. Click **Run workflow**.
4. Enter:
   - **username**: e.g. `Raphi1602`
   - **animation**: `all` | `static` | `waving` | `walking` | `running` | `crouching` | `idle` | `jumping`
5. Confirm and wait for the green checkmark.
6. Files appear under `media/<Username>/` and are live on Pages shortly after.

### Locally (optional)

```bash
npm install
node scripts/generate.mjs --username Raphi1602 --all
# or
node scripts/generate.mjs --username Raphi1602 --animation waving
```

---

## Implemented animations

| Name | Status | Notes |
|------|--------|-------|
| waving | ✅ Real | `Motion.wave` |
| walking | ✅ Real | `Motion.walk` |
| running | ✅ Approx | Walk cycle at higher FPS |
| crouching | ✅ Real | `Motion.sneak` |
| idle | ✅ Real | `Motion.idle` |
| jumping | ⚠️ Approx | Lively idle cycle (no true jump motion) |

MP4 is **not** generated (the pure-JS pipeline outputs GIF only).

---

## Project structure

```
.
├── index.html              # Documentation homepage
├── 404.html
├── .nojekyll
├── README.md
├── package.json
├── assets/
│   └── style.css
├── help/
│   └── index.html          # Detailed endpoint docs
├── media/                  # Generated player media (committed by Actions)
│   └── .gitkeep
├── scripts/
│   └── generate.mjs        # Offline renderer
└── .github/
    └── workflows/
        └── generate-media.yml
```

---

## Embed examples

```html
<!-- Head -->
<img src="https://rtxgamer180.github.io/api/media/Raphi1602/head.png"
     alt="Minecraft player head" width="128" height="128">

<!-- Full body -->
<img src="https://rtxgamer180.github.io/api/media/Raphi1602/body.png"
     alt="Minecraft player" width="256" height="256">

<!-- Waving animation -->
<img src="https://rtxgamer180.github.io/api/media/Raphi1602/animation/waving.gif"
     alt="Waving Minecraft player" width="256" height="256">
```

---

## Technical details

- **Renderer:** [`bedrock-skin`](https://www.npmjs.com/package/bedrock-skin) — pure TypeScript software rasterizer (no WebGL, no native modules, no browser).
- Supports classic Steve and slim Alex models.
- Transparent backgrounds on static renders and GIFs.
- Workflow only creates a commit when file contents actually change.
- Node.js 18+ required for local runs.

---

## License

This project is provided as-is for personal / community use.  
Minecraft is a trademark of Mojang Studios / Microsoft. This project is not affiliated with them.
