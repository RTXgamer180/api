#!/usr/bin/env node
/**
 * Minecraft Player Media Generator
 * --------------------------------
 * Downloads a Java Edition skin and renders static PNGs + animated GIFs
 * using the pure-software bedrock-skin rasterizer (no WebGL / browser needed).
 *
 * Usage:
 *   node scripts/generate.mjs --username Raphi1602 [--animation waving]
 *   node scripts/generate.mjs --username Raphi1602 --all
 *   node scripts/generate.mjs --username Raphi1602 --all --model slim
 *   node scripts/generate.mjs --username Raphi1602 --all --model normal
 *   node scripts/generate.mjs --username Raphi1602 --all --model both
 *
 * Models:
 *   auto   (default) – let the renderer decide; files go under media/<User>/
 *   slim   – force Alex/slim arms; files under media/<User>/custom/slim/
 *   normal – force Steve/classic arms; files under media/<User>/custom/normal/
 *   both   – generate auto + slim + normal
 *
 * Also writes lightweight /download/*.html pages that force a browser download.
 */

import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  decodeImage,
  renderPNG,
  renderGIF,
  Motion,
} from 'bedrock-skin';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const MEDIA_ROOT = join(ROOT, 'media');

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------
const args = process.argv.slice(2);
function getArg(name, fallback = null) {
  const i = args.indexOf(`--${name}`);
  if (i === -1) return fallback;
  return args[i + 1] ?? fallback;
}
const hasFlag = (name) => args.includes(`--${name}`);

const USERNAME = (getArg('username') || getArg('player') || '').trim();
const ANIMATION = (getArg('animation') || '').trim().toLowerCase();
const DO_ALL = hasFlag('all');
const MODEL_ARG = (getArg('model') || 'auto').trim().toLowerCase();
const SIZE_BODY = Number(getArg('size') || 512);
const SIZE_HEAD = Math.round(SIZE_BODY / 2);
const GIF_SIZE = Number(getArg('gif-size') || 256);
const FPS = Number(getArg('fps') || 12);

if (!USERNAME) {
  console.error('Error: --username <MinecraftJavaName> is required');
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Animation map (requested name → bedrock-skin Motion)
// ---------------------------------------------------------------------------
const ANIMATION_MAP = {
  waving: Motion.wave,
  walking: Motion.walk,
  running: Motion.walk,   // same motion, higher visual speed via fps
  crouching: Motion.sneak,
  idle: Motion.idle,
};

const SUPPORTED_ANIMATIONS = [
  'waving',
  'walking',
  'running',
  'crouching',
  'idle',
];

// Model → geometry identifier (null = auto / let library decide)
const MODEL_IDS = {
  auto: null,
  slim: 'geometry.humanoid.customSlim',
  normal: 'geometry.humanoid.custom',
};

function resolveModels(arg) {
  if (arg === 'both') return ['auto', 'slim', 'normal'];
  if (arg === 'slim' || arg === 'normal' || arg === 'auto') return [arg];
  if (arg === 'classic' || arg === 'steve') return ['normal'];
  if (arg === 'alex') return ['slim'];
  console.warn(`Unknown --model "${arg}", falling back to auto`);
  return ['auto'];
}

// ---------------------------------------------------------------------------
// Skin download helpers
// ---------------------------------------------------------------------------
async function resolveUuid(name) {
  const endpoints = [
    `https://api.minecraftservices.com/minecraft/profile/lookup/name/${encodeURIComponent(name)}`,
    `https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(name)}`,
  ];
  for (const url of endpoints) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'Minecraft-Player-Media-API/1.0' } });
      if (r.ok) {
        const data = await r.json();
        if (data?.id) return data.id;
      }
    } catch {
      /* try next */
    }
  }
  return null;
}

async function downloadSkin(uuidOrName) {
  const candidates = [];
  if (/^[0-9a-fA-F-]{32,36}$/.test(uuidOrName)) {
    const clean = uuidOrName.replace(/-/g, '');
    candidates.push(`https://sessionserver.mojang.com/session/minecraft/profile/${clean}`);
  }
  candidates.push(
    `https://mineskin.eu/skin/${encodeURIComponent(uuidOrName)}`,
    `https://mc-heads.net/skin/${encodeURIComponent(uuidOrName)}`,
    `https://crafatar.com/skins/${encodeURIComponent(uuidOrName)}`,
  );

  for (const url of candidates) {
    try {
      if (url.includes('sessionserver.mojang.com')) {
        const r = await fetch(url, { headers: { 'User-Agent': 'Minecraft-Player-Media-API/1.0' } });
        if (!r.ok) continue;
        const profile = await r.json();
        const texProp = (profile.properties || []).find((p) => p.name === 'textures');
        if (!texProp?.value) continue;
        const texJson = JSON.parse(Buffer.from(texProp.value, 'base64').toString('utf8'));
        const skinUrl = texJson?.textures?.SKIN?.url;
        if (!skinUrl) continue;
        const skinRes = await fetch(skinUrl);
        if (!skinRes.ok) continue;
        return Buffer.from(await skinRes.arrayBuffer());
      }

      const r = await fetch(url, { headers: { 'User-Agent': 'Minecraft-Player-Media-API/1.0' } });
      if (r.ok) {
        const buf = Buffer.from(await r.arrayBuffer());
        if (buf[0] === 0x89 && buf[1] === 0x50) return buf;
      }
    } catch {
      /* try next */
    }
  }
  throw new Error(`Could not download skin for "${uuidOrName}". Check the username and try again.`);
}

// ---------------------------------------------------------------------------
// Rendering helpers
// ---------------------------------------------------------------------------
async function ensureDir(p) {
  await mkdir(p, { recursive: true });
}

async function writeIfChanged(path, data) {
  const buf = Buffer.isBuffer(data) ? data : Buffer.from(data);
  try {
    const existing = await readFile(path);
    if (Buffer.compare(existing, buf) === 0) {
      console.log(`  unchanged  ${path}`);
      return false;
    }
  } catch {
    /* new file */
  }
  await writeFile(path, buf);
  console.log(`  wrote      ${path} (${buf.length} bytes)`);
  return true;
}

function renderOpts(texture, modelId, extra = {}) {
  const opts = { texture, ...extra };
  if (modelId) opts.identifier = modelId;
  return opts;
}

function renderStatic(texture, modelId) {
  return {
    head: renderPNG(renderOpts(texture, modelId, {
      size: SIZE_HEAD,
      view: 'head',
      angle: 'iso',
    })),
    bust: renderPNG(renderOpts(texture, modelId, {
      size: SIZE_BODY,
      view: 'chest',
      angle: 'iso',
    })),
    body: renderPNG(renderOpts(texture, modelId, {
      size: SIZE_BODY,
      view: 'body',
      angle: 'iso',
    })),
    'body-front': renderPNG(renderOpts(texture, modelId, {
      size: SIZE_BODY,
      view: 'body',
      angle: 'front',
    })),
  };
}

function renderAnimation(texture, name, modelId) {
  const motion = ANIMATION_MAP[name];
  if (!motion) {
    throw new Error(`Unknown animation "${name}". Supported: ${SUPPORTED_ANIMATIONS.join(', ')}`);
  }
  const fps = name === 'running' ? FPS + 6 : FPS;
  return renderGIF(renderOpts(texture, modelId, {
    size: GIF_SIZE,
    animation: motion,
    fps,
  }));
}

// ---------------------------------------------------------------------------
// Download helper HTML pages
// Forces the browser to download the sibling media file instead of displaying it.
// GitHub Pages cannot set Content-Disposition headers, so we use a tiny HTML
// page that fetches the file and triggers a client-side download.
// ---------------------------------------------------------------------------
function downloadPageHtml(fileName, mediaRelativeUrl) {
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Download ${safeName}</title>
  <style>
    body{font-family:system-ui,sans-serif;background:#0d1117;color:#e6edf3;
         display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0}
    .box{text-align:center;padding:2rem}
    a{color:#3fb950}
    .btn{display:inline-block;margin-top:1rem;padding:.6rem 1.2rem;background:#238636;
         color:#fff;border-radius:8px;text-decoration:none;font-weight:600}
    .btn:hover{background:#3fb950}
    .muted{color:#8b949e;font-size:.9rem;margin-top:1rem}
  </style>
</head>
<body>
  <div class="box">
    <p>Downloading <strong>${safeName}</strong>…</p>
    <p class="muted">If the download does not start automatically,
      <a id="manual" class="btn" href="${mediaRelativeUrl}" download="${safeName}">click here</a>
    </p>
  </div>
  <script>
    (async () => {
      try {
        const res = await fetch("${mediaRelativeUrl}");
        if (!res.ok) throw new Error("HTTP " + res.status);
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = ${JSON.stringify(safeName)};
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      } catch (e) {
        document.querySelector(".box p").textContent =
          "Automatic download failed. Use the button below.";
        console.error(e);
      }
    })();
  </script>
</body>
</html>
`;
}

async function writeDownloadHelpers(outDir, topLevelFiles, animations) {
  const dlDir = join(outDir, 'download');
  await ensureDir(dlDir);
  let changed = false;

  // Static files: download/head.png.html → ../head.png
  for (const file of topLevelFiles) {
    const rel = `../${file}`;
    const html = downloadPageHtml(file, rel);
    if (await writeIfChanged(join(dlDir, `${file}.html`), html)) changed = true;
  }

  // Animation files: download/animation/waving.gif.html → ../../animation/waving.gif
  if (animations.length) {
    const animDlDir = join(dlDir, 'animation');
    await ensureDir(animDlDir);
    for (const anim of animations) {
      const file = `${anim}.gif`;
      const rel = `../../animation/${file}`;
      const html = downloadPageHtml(file, rel);
      if (await writeIfChanged(join(animDlDir, `${file}.html`), html)) changed = true;
    }
  }

  return changed;
}

// ---------------------------------------------------------------------------
// Generate one model variant into a target directory
// ---------------------------------------------------------------------------
async function generateVariant(texture, skinBuf, outDir, modelKey, animations) {
  const modelId = MODEL_IDS[modelKey];
  console.log(`\n── Variant: ${modelKey}${modelId ? ` (${modelId})` : ' (auto-detect)'} → ${outDir}`);

  await ensureDir(outDir);
  const animDir = join(outDir, 'animation');
  await ensureDir(animDir);

  let changed = false;

  // Raw skin (same for all models)
  if (await writeIfChanged(join(outDir, 'skin.png'), skinBuf)) changed = true;

  // Static renders
  console.log('  Rendering static images…');
  const statics = renderStatic(texture, modelId);
  for (const [name, data] of Object.entries(statics)) {
    if (await writeIfChanged(join(outDir, `${name}.png`), data)) changed = true;
  }

  // Animations
  if (animations.length) {
    console.log('  Rendering animations…');
    for (const anim of animations) {
      console.log(`    → ${anim}`);
      try {
        const gif = renderAnimation(texture, anim, modelId);
        if (await writeIfChanged(join(animDir, `${anim}.gif`), gif)) changed = true;
      } catch (err) {
        console.error(`    ERROR ${anim}: ${err.message}`);
      }
    }
  }

  // Download helpers
  const topLevel = ['skin.png', 'head.png', 'bust.png', 'body.png', 'body-front.png'];
  if (await writeDownloadHelpers(outDir, topLevel, animations)) changed = true;

  return changed;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  const models = resolveModels(MODEL_ARG);

  console.log(`\nMinecraft Player Media Generator`);
  console.log(`================================`);
  console.log(`Player    : ${USERNAME}`);
  console.log(`Animation : ${DO_ALL ? 'ALL' : ANIMATION || '(static only)'}`);
  console.log(`Model(s)  : ${models.join(', ')}`);
  console.log('');

  console.log('Resolving profile…');
  const uuid = await resolveUuid(USERNAME);
  if (uuid) console.log(`  UUID: ${uuid}`);
  else console.log('  UUID lookup failed – continuing with username-based skin mirrors');

  console.log('Downloading skin…');
  const skinBuf = await downloadSkin(uuid || USERNAME);
  console.log(`  skin size: ${skinBuf.length} bytes`);

  const texture = decodeImage(skinBuf);
  console.log(`  texture  : ${texture.width}×${texture.height}`);

  const toGenerate = DO_ALL
    ? SUPPORTED_ANIMATIONS
    : ANIMATION
      ? [ANIMATION]
      : [];

  let anyChanged = false;

  for (const modelKey of models) {
    // Output directory layout:
    //   auto   → media/<User>/
    //   slim   → media/<User>/custom/slim/
    //   normal → media/<User>/custom/normal/
    const outDir =
      modelKey === 'auto'
        ? join(MEDIA_ROOT, USERNAME)
        : join(MEDIA_ROOT, USERNAME, 'custom', modelKey);

    const changed = await generateVariant(texture, skinBuf, outDir, modelKey, toGenerate);
    if (changed) anyChanged = true;
  }

  console.log('');
  if (anyChanged) {
    console.log('Done – files were written / updated.');
  } else {
    console.log('Done – no file content changed.');
  }
  console.log('');
  console.log('Example URLs (after GitHub Pages deploy):');
  console.log(`  https://rtxgamer180.github.io/api/media/${USERNAME}/head.png`);
  console.log(`  https://rtxgamer180.github.io/api/media/${USERNAME}/custom/slim/body.png`);
  console.log(`  https://rtxgamer180.github.io/api/media/${USERNAME}/custom/normal/body.png`);
  console.log(`  https://rtxgamer180.github.io/api/media/${USERNAME}/download/head.png.html`);
  if (toGenerate.length) {
    console.log(`  https://rtxgamer180.github.io/api/media/${USERNAME}/animation/${toGenerate[0]}.gif`);
  }
}

main().catch((err) => {
  console.error('\nFatal:', err.message || err);
  process.exit(1);
});
