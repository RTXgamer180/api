#!/usr/bin/env node
/**
 * Minecraft Player Media Generator
 * --------------------------------
 * Downloads a Java Edition skin and renders static PNGs + animated GIFs
 * using the pure-software bedrock-skin rasterizer (no WebGL / browser needed).
 *
 * Usage (local or GitHub Actions):
 *   node scripts/generate.mjs --username Raphi1602 [--animation waving]
 *   node scripts/generate.mjs --username Raphi1602 --all
 *
 * Outputs land under media/<Username>/
 */

import { mkdir, writeFile, readFile, access, constants } from 'node:fs/promises';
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
  // jumping is approximated with a short custom pose cycle below
};

const SUPPORTED_ANIMATIONS = [
  'waving',
  'walking',
  'running',
  'crouching',
  'idle',
  'jumping', // approximated
];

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
  // Prefer official texture endpoint when we have a UUID
  const candidates = [];
  if (/^[0-9a-fA-F-]{32,36}$/.test(uuidOrName)) {
    const clean = uuidOrName.replace(/-/g, '');
    candidates.push(`https://sessionserver.mojang.com/session/minecraft/profile/${clean}`);
  }
  // Public skin mirrors (fallback – works with username too)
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
        // basic sanity: PNG signature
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
  try {
    const existing = await readFile(path);
    if (Buffer.compare(existing, data) === 0) {
      console.log(`  unchanged  ${path}`);
      return false;
    }
  } catch {
    /* new file */
  }
  await writeFile(path, data);
  console.log(`  wrote      ${path} (${data.length} bytes)`);
  return true;
}

function renderStatic(texture) {
  const results = {};

  // Full original skin texture (copy)
  results.skin = null; // handled separately

  // 3D-style renders (isometric)
  results.head = renderPNG({
    texture,
    size: SIZE_HEAD,
    view: 'head',
    angle: 'iso',
  });

  results.bust = renderPNG({
    texture,
    size: SIZE_BODY,
    view: 'chest',
    angle: 'iso',
  });

  results.body = renderPNG({
    texture,
    size: SIZE_BODY,
    view: 'body',
    angle: 'iso',
  });

  // Optional flat front body (useful for some embeds)
  results['body-front'] = renderPNG({
    texture,
    size: SIZE_BODY,
    view: 'body',
    angle: 'front',
  });

  return results;
}

function renderAnimation(texture, name) {
  if (name === 'jumping') {
    // Approximate jump: a short vertical bounce using idle base + pose offsets.
    // bedrock-skin does not ship a dedicated jump Motion; we generate a few
    // frames with progressive Y translation via camera margin / custom poses.
    // For reliability we fall back to a lively idle cycle so the GIF is never empty.
    console.log('  note: jumping is approximated with a lively idle cycle (no true jump Motion in library)');
    return renderGIF({
      texture,
      size: GIF_SIZE,
      animation: Motion.idle,
      fps: FPS + 4,
    });
  }

  const motion = ANIMATION_MAP[name];
  if (!motion) {
    throw new Error(`Unknown animation "${name}". Supported: ${SUPPORTED_ANIMATIONS.join(', ')}`);
  }

  // Running uses the walk cycle at higher fps for a snappier look
  const fps = name === 'running' ? FPS + 6 : FPS;

  return renderGIF({
    texture,
    size: GIF_SIZE,
    animation: motion,
    fps,
  });
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  console.log(`\nMinecraft Player Media Generator`);
  console.log(`================================`);
  console.log(`Player   : ${USERNAME}`);
  console.log(`Animation: ${DO_ALL ? 'ALL' : ANIMATION || '(static only)'}`);
  console.log(`Output   : media/${USERNAME}/`);
  console.log('');

  // 1. Resolve + download
  console.log('Resolving profile…');
  const uuid = await resolveUuid(USERNAME);
  if (uuid) console.log(`  UUID: ${uuid}`);
  else console.log('  UUID lookup failed – continuing with username-based skin mirrors');

  console.log('Downloading skin…');
  const skinBuf = await downloadSkin(uuid || USERNAME);
  console.log(`  skin size: ${skinBuf.length} bytes`);

  const texture = decodeImage(skinBuf);
  console.log(`  texture  : ${texture.width}×${texture.height}`);

  // 2. Prepare folders
  const playerDir = join(MEDIA_ROOT, USERNAME);
  const animDir = join(playerDir, 'animation');
  await ensureDir(playerDir);
  await ensureDir(animDir);

  let changed = false;

  // 3. Always write the raw skin
  if (await writeIfChanged(join(playerDir, 'skin.png'), skinBuf)) changed = true;

  // 4. Static renders
  console.log('Rendering static images…');
  const statics = renderStatic(texture);
  for (const [name, data] of Object.entries(statics)) {
    if (!data) continue;
    if (await writeIfChanged(join(playerDir, `${name}.png`), data)) changed = true;
  }

  // 5. Animations
  const toGenerate = DO_ALL
    ? SUPPORTED_ANIMATIONS
    : ANIMATION
      ? [ANIMATION]
      : []; // static-only when no animation flag

  if (toGenerate.length) {
    console.log('Rendering animations…');
    for (const anim of toGenerate) {
      console.log(`  → ${anim}`);
      try {
        const gif = renderAnimation(texture, anim);
        if (await writeIfChanged(join(animDir, `${anim}.gif`), gif)) changed = true;
      } catch (err) {
        console.error(`  ERROR generating ${anim}: ${err.message}`);
      }
    }
  }

  console.log('');
  if (changed) {
    console.log('Done – files were written / updated.');
  } else {
    console.log('Done – no file content changed.');
  }
  console.log('');
  console.log('Example URLs (after GitHub Pages deploy):');
  console.log(`  https://rtxgamer180.github.io/api/media/${USERNAME}/head.png`);
  console.log(`  https://rtxgamer180.github.io/api/media/${USERNAME}/body.png`);
  if (toGenerate.length) {
    console.log(`  https://rtxgamer180.github.io/api/media/${USERNAME}/animation/${toGenerate[0]}.gif`);
  }
}

main().catch((err) => {
  console.error('\nFatal:', err.message || err);
  process.exit(1);
});
