const app = document.querySelector("#app");
const BASE = "/api/minecraft";
const path = decodeURIComponent(location.pathname).replace(/\/+$/, "");
const parts = path.split("/").filter(Boolean);
const apiAt = parts.indexOf("api");
const route = apiAt >= 0 ? parts.slice(apiAt + 2) : [];
const player = route[1] || "Raphi1602";
const kind = route[2] || "";
const animation = route[3] === "animation" ? route[4] : "";
const isDownload = route.includes("download");

const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const endpoint = (p, tail="") => `${BASE}/player/${encodeURIComponent(p)}/${tail}`;
const shell = content => {
  app.innerHTML = `<main class="wrap"><header class="top"><a class="brand" href="${BASE}/help">⛏ JJ <span>PLAYZ</span> · API</a><span class="pill">PUBLIC BETA</span></header>${content}<footer>Minecraft Player API · Hosted on GitHub Pages · Minecraft skins are fetched from third-party services.</footer></main>`;
};
function card(url, desc) {
  const full = `${BASE}${url.replace("{player}", "Raphi1602")}`;
  return `<a class="endpoint" href="${full}"><code>${full}</code><p>${desc}</p></a>`;
}
function helpPage() {
  shell(`<div class="eyebrow">Developer toolkit · v1</div><h1>Minecraft Player<br><span style="color:var(--green)">API.</span></h1><p class="sub">Player skins, 3D previews and animated Minecraft characters. Simple URLs, no API key.</p>
  <section class="panel"><h2>Try a player</h2><div class="controls"><input id="name" value="Raphi1602" placeholder="Minecraft username"><button id="go">Explore player →</button></div><p class="note">Enter a Java username to open its skin, head, body or animation endpoints.</p></section>
  <section class="panel"><h2>Player endpoints</h2><div class="grid">
  ${card("/player/{player}/head","Rendered 3D head preview")}
  ${card("/player/{player}/bust","Head and upper body preview")}
  ${card("/player/{player}/body","Full-body 3D preview")}
  ${card("/player/{player}/skin","Skin texture")}
  ${card("/player/{player}/skin/download","Download skin PNG")}
  </div></section>
  <section class="panel"><h2>Animation endpoints</h2><div class="grid">
  ${["waving","walking","running","crouching","jumping","sitting","sleeping","confused","dancing","idle"].map(a=>card(`/player/{player}/animation/${a}`,`${a[0].toUpperCase()+a.slice(1)} animation preview`)).join("")}
  </div><p class="note">Append <code>/download</code> to an animation URL to record a WebM video in your browser.</p></section>
  <section class="panel"><h2>Usage examples</h2><p class="mono">${location.origin}${endpoint("Raphi1602","head")}</p><p class="mono">${location.origin}${endpoint("Raphi1602","animation/waving")}</p><p class="mono">${location.origin}${endpoint("Raphi1602","skin/download")}</p></section>
  <section class="panel"><h2>About this API</h2><p class="note">GitHub Pages is static hosting. These clean URLs display pages that fetch skins and render previews in your browser; they do not run a server or return dynamically generated image/video files directly. Animation downloads are recorded locally as WebM.</p></section>`);
  document.querySelector("#go").onclick = () => {
    const name = document.querySelector("#name").value.trim() || "Raphi1602";
    location.href = endpoint(name, "head");
  };
}
async function resolveUuid(name) {
  const urls = [
    `https://api.minecraftservices.com/minecraft/profile/lookup/name/${encodeURIComponent(name)}`,
    `https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(name)}`
  ];
  for (const url of urls) {
    try { const r = await fetch(url); if (r.ok) { const d = await r.json(); if (d.id) return d.id; } } catch {}
  }
  throw new Error("Could not find that Minecraft Java profile. Check the username and try again.");
}
function imagePage(type) {
  const urls = {
    skin: `https://mcskin.me/skin/${encodeURIComponent(player)}`,
    head: `https://render.crafty.gg/3d/head/${encodeURIComponent(player)}?width=320&height=320`,
    bust: `https://render.crafty.gg/3d/bust/${encodeURIComponent(player)}?width=360&height=420`,
    body: `https://render.crafty.gg/3d/full/${encodeURIComponent(player)}?width=420&height=560`
  };
  const src = urls[type];
  shell(`<div class="eyebrow">Player endpoint</div><h1>${type[0].toUpperCase()+type.slice(1)} <span style="color:var(--green)">preview</span></h1><p class="sub">Minecraft player <b>${esc(player)}</b></p><section class="panel"><img class="preview" src="${src}" alt="${esc(player)} ${type}"><div class="controls"><a class="button" href="${src}" target="_blank" rel="noopener">Open image</a>${type==="skin"?`<a class="button secondary" href="${endpoint(player,"skin/download")}">Download skin</a>`:""}</div><p class="note mono">${esc(src)}</p><p class="note error" id="img-error" hidden>Image could not be loaded. The username may be invalid or the external rendering service may be unavailable.</p></section>`);
  const img = document.querySelector(".preview");
  img.addEventListener("error", () => document.querySelector("#img-error").hidden = false);
}
async function skinDownload() {
  shell(`<div class="eyebrow">Download endpoint</div><h1>Skin <span style="color:var(--green)">download</span></h1><p class="sub">Fetching the skin for ${esc(player)}…</p><section class="panel"><p id="status" class="status">Resolving player profile…</p></section>`);
  try {
    await resolveUuid(player);
    const r = await fetch(`https://mcskin.me/skin/${encodeURIComponent(player)}`);
    if (!r.ok) throw new Error(`Skin service returned HTTP ${r.status}`);
    const blob = await r.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `${player}-skin.png`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    document.querySelector("#status").textContent = `Download started: ${player}-skin.png`;
  } catch (e) {
    const s = document.querySelector("#status"); s.textContent = e.message; s.className = "status error";
  }
}
function animationDescription(a) {
  return ({waving:"The player waves using the built-in wave animation.",walking:"A looping walking animation.",running:"A looping running animation.",crouching:"The built-in crouch pose.",jumping:"A flying-style motion used as a jumping preview for now.",sitting:"A relaxed idle preview; a custom seated pose is planned.",sleeping:"An idle preview; a custom sleeping pose is planned.",confused:"An idle preview; a custom confused pose is planned.",dancing:"A playful waving motion; a custom dance is planned.",idle:"A gentle idle animation."})[a] || "A Minecraft player animation preview.";
}
async function animationPage() {
  shell(`<div class="eyebrow">Animation endpoint</div><h1>${esc(animation||"idle")} <span style="color:var(--green)">animation</span></h1><p class="sub">A live 3D preview of <b>${esc(player)}</b>. Drag to rotate the model.</p><section class="panel"><div id="viewer" class="viewer"></div><div class="controls"><button id="record">Record WebM</button><button class="secondary" id="restart">Restart animation</button><a class="button secondary" href="${endpoint(player,"skin")}">View skin</a></div><p class="note" id="status">Loading 3D viewer…</p></section><section class="panel"><h2>About this animation</h2><p class="note">${animationDescription(animation)}</p><p class="note">Sitting, sleeping, confused and dancing are currently approximations using available built-in motions.</p></section>`);
  try {
    const skinview3d = await import("https://cdn.jsdelivr.net/npm/skinview3d@3.2.0/+esm");
    const canvas = document.createElement("canvas");
    const viewer = new skinview3d.SkinViewer({canvas, width:700, height:700});
    document.querySelector("#viewer").appendChild(canvas);
    viewer.width = 700; viewer.height = 700; viewer.fov = 35; viewer.zoom = 0.9; viewer.autoRotate = false;
    await viewer.loadSkin(`https://mcskin.me/skin/${encodeURIComponent(player)}`);
    const aliases = {waving:"wave",walking:"walk",running:"run",crouching:"crouch",jumping:"fly",sitting:"idle",sleeping:"idle",confused:"idle",dancing:"wave",idle:"idle"};
    const constructors = {idle:skinview3d.IdleAnimation,walk:skinview3d.WalkingAnimation,run:skinview3d.RunningAnimation,fly:skinview3d.FlyingAnimation,wave:skinview3d.WaveAnimation,crouch:skinview3d.CrouchAnimation};
    const Ctor = constructors[aliases[animation] || "idle"] || skinview3d.IdleAnimation;
    viewer.animation = new Ctor();
    const status = document.querySelector("#status");
    status.textContent = `Loaded ${player} · ${animation} animation`;
    document.querySelector("#restart").onclick = () => { viewer.animation = null; viewer.animation = new Ctor(); };
    document.querySelector("#record").onclick = () => recordVideo(canvas, status, player, animation);
    if (isDownload) setTimeout(() => recordVideo(canvas, status, player, animation), 800);
  } catch (e) {
    const status = document.querySelector("#status");
    status.textContent = `3D preview couldn't load: ${e.message}. The help and skin endpoints can still work.`;
    status.className = "note error";
  }
}
function recordVideo(canvas, status, name, anim) {
  if (!canvas.captureStream || !window.MediaRecorder) { status.textContent = "WebM recording is not supported by this browser."; return; }
  const stream = canvas.captureStream(30);
  let recorder;
  try { recorder = new MediaRecorder(stream, {mimeType:"video/webm"}); } catch { recorder = new MediaRecorder(stream); }
  const chunks = [];
  recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  recorder.onstop = () => {
    const blob = new Blob(chunks, {type:"video/webm"}); const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `${name}-${anim}.webm`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    stream.getTracks().forEach(t => t.stop()); status.textContent = `Video downloaded: ${a.download}`;
  };
  status.textContent = "Recording 5-second WebM…"; recorder.start(); setTimeout(() => recorder.stop(), 5000);
}
function notFound() {
  shell(`<div class="eyebrow">404 · Endpoint not found</div><h1>Unknown <span style="color:var(--green)">route.</span></h1><p class="sub">That endpoint doesn't exist yet. Check the API help page for supported routes.</p><section class="panel"><a class="button" href="${BASE}/help">Open API help →</a></section>`);
}
try {
  if (route.length === 0 || route[0] === "help") helpPage();
  else if (route[0] === "player" && player && kind === "animation" && animation) animationPage();
  else if (route[0] === "player" && player && kind === "skin" && isDownload) skinDownload();
  else if (route[0] === "player" && player && ["head","bust","body","skin"].includes(kind) && !isDownload) imagePage(kind);
  else notFound();
} catch (e) {
  app.innerHTML = `<main class="wrap"><h1>API error</h1><p class="error">${esc(e.message || e)}</p><p><a href="/api/">Return to API home</a></p></main>`;
}
