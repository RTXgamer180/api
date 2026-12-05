# Minecraft Player API — JJ Playz

A static Minecraft player skin/render/animation API-style website for GitHub Pages.

## Deploy to your GitHub Pages

1. Download and extract this ZIP.
2. Open your repository: `rtxgamer180.github.io`.
3. Upload the contents of this folder to the repository root (the `index.html`, `404.html`, and `assets` folder must be at the root).
4. Commit the changes.
5. In GitHub, open **Settings → Pages** and enable deployment from your main branch / root if it is not already enabled.
6. Visit `https://rtxgamer180.github.io/api/minecraft/help`.

## Routes

- `/api/minecraft/help`
- `/api/minecraft/player/{player}/head`
- `/api/minecraft/player/{player}/bust`
- `/api/minecraft/player/{player}/body`
- `/api/minecraft/player/{player}/skin`
- `/api/minecraft/player/{player}/skin/download`
- `/api/minecraft/player/{player}/animation/{animation}`
- `/api/minecraft/player/{player}/animation/{animation}/download`

Animations currently mapped to skinview3d built-ins: waving, walking, running, crouching, jumping (fly-style preview), idle. Sitting, sleeping, confused and dancing are placeholders using the closest built-in motion until custom poses are implemented.

## Important technical limitation

GitHub Pages only hosts static files. It cannot run server code, return custom API response headers, or generate an image/video file on the server. Therefore these clean URLs render HTML pages, and the browser fetches player data and records animation previews locally as WebM. A true REST API returning raw PNG/GIF/WebM responses would need a serverless function or backend.

## Services used

- [skinview3d](https://github.com/bs-community/skinview3d) for browser-side 3D skin viewing and built-in animations.
- [mcskin.me](https://mcskin.me/docs) for username-based skin texture retrieval.
- [Crafty Skin Service](https://crafty.gg/skin-service) for head, bust and full-body image renders.
- Mojang/Minecraft profile lookup endpoints for player profile validation.

Third-party services may change their availability, limits, or CORS policies.
