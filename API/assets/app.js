import * as skinview3d from "https://cdn.jsdelivr.net/npm/skinview3d@3.2.0/+esm";

const app = document.querySelector("#app");
const BASE = "/API/api/minecraft";
const path = decodeURIComponent(location.pathname).replace(/\/+$/, "");
const parts = path.split("/").filter(Boolean);
const apiAt = parts.indexOf("api");
const route = apiAt >= 0 ? parts.slice(apiAt + 2) : [];
const player = route[1] || "Raphi1602";
const kind = route[2] || "";
const action = route[3] || "";
const animation = route[3] === "animation" ? route[4] : "";
const isDownload = route.includes("download");

const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const endpoint = (p, tail="") => `${BASE}/player/${encodeURIComponent(p)}/${tail}`;
const shell = (content) => { app.innerHTML = `<main class="wrap"><header class="top"><a class="brand" href="${BASE}/help">⛏ JJ <span>PLAYZ</span> · API</a><span class="pill">PUBLIC BETA</span></header>${content}<footer>Minecraft Player API · Hosted on GitHub Pages · Skin data provided by public Minecraft profile/render services.</footer></main>`; };

function homeHelp(){
 shell(`<div class="eyebrow">Developer toolkit · v1</div><h1>Minecraft Player<br><span style="color:var(--green)">API.</span></h1><p class="sub">Player skins, 3D previews and animated Minecraft characters. Simple URLs, no API key.</p>
 <section class="panel"><h2>Try a player</h2><div class="controls"><input id="name" value="Raphi1602" placeholder="Minecraft username"><button id="go">Explore player →</button></div><p class="note">Choose a username to open its skin, head, body or animation endpoints.</p></section>
 <section class="panel"><h2>Player endpoints</h2><div class="grid">
 ${card("/player/{player}/head","Rendered 3D head image")}
 ${card("/player/{player}/bust","Rendered 3D bust image")}
 ${card("/player/{player}/body","Rendered full-body image")}
 ${card("/player/{player}/skin","Original skin PNG")}
 ${card("/player/{player}/skin/download","Download the skin PNG")}
 </div></section>
 <section class="panel"><h2>Animation endpoints</h2><div class="grid">
 ${["waving","walking","running","crouching","jumping","sitting","sleeping","confused","dancing","idle"].map(a=>card(`/player/{player}/animation/${a}`,`${a[0].toUpperCase()+a.slice(1)} animation preview`)).join("")}
 </div><p class="note">Append <code>/download</code> to an animation URL to record and download a WebM video.</p></section>
 <section class="panel"><h2>Usage examples</h2><p class="mono">${location.origin}${endpoint("Raphi1602","head")}</p><p class="mono">${location.origin}${endpoint("Raphi1602","animation/waving")}</p><p class="mono">${location.origin}${endpoint("Raphi1602","skin/download")}</p></section>
 <section class="panel"><h2>Important hosting note</h2><p class="note">GitHub Pages is static hosting. These routes display an API-powered webpage; they cannot return custom HTTP image/video responses or run server-side rendering. The skin/head/body views use external render services, while animation downloads are recorded in your browser as WebM. This project uses a 404 fallback so clean URLs work on GitHub Pages.</p></section>`);
 document.querySelector("#go").onclick=()=>location.href=endpoint(document.querySelector("#name").value.trim()||"Raphi1602","head");
}
function card(url,desc){return `<a class="endpoint" href="${BASE}${url.replace("{player}","Raphi1602")}"><code>${BASE}${url}</code><p>${desc}</p></a>`}

async function resolveUuid(name){
 const urls=[`https://api.minecraftservices.com/minecraft/profile/lookup/name/${encodeURIComponent(name)}`,`https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(name)}`];
 for(const url of urls){try{const r=await fetch(url);if(r.ok){const d=await r.json();if(d.id)return d.id;}}catch(e){}}
 throw new Error("Could not find that Minecraft Java profile. Check the username and try again.");
}
function renderImage(type){
 const src = type==="skin" ? `https://mcskin.me/skin/${encodeURIComponent(player)}` :
 type==="head" ? `https://render.crafty.gg/3d/head/${encodeURIComponent(player)}?width=320&height=320` :
 type==="bust" ? `https://render.crafty.gg/3d/bust/${encodeURIComponent(player)}?width=360&height=420` :
 `https://render.crafty.gg/3d/full/${encodeURIComponent(player)}?width=420&height=560`;
 const title = type[0].toUpperCase()+type.slice(1);
 shell(`<div class="eyebrow">Player endpoint</div><h1>${title} <span style="color:var(--green)">render</span></h1><p class="sub">Minecraft player <b>${esc(player)}</b></p><section class="panel"><img class="preview" src="${src}" alt="${esc(player)} ${type}" onerror="this.insertAdjacentHTML('afterend','<p class=error>Could not load this render. The player name may be invalid or the render service may be unavailable.</p>')"><div class="controls"><a class="button" href="${src}" target="_blank" rel="noopener">Open image</a>${type==="skin"?`<a class="button secondary" href="${endpoint(player,"skin/download")}">Download skin</a>`:""}</div><p class="note mono">${esc(src)}</p></section>`);
}
async function downloadSkin(){
 shell(`<div class="eyebrow">Download endpoint</div><h1>Skin <span style="color:var(--green)">download</span></h1><p class="sub">Fetching the skin for ${esc(player)}…</p><section class="panel"><p id="status" class="status">Resolving player profile…</p></section>`);
 try{
  await resolveUuid(player);
  const r=await fetch(`https://mcskin.me/skin/${encodeURIComponent(player)}`);
  if(!r.ok)throw new Error("Skin service returned "+r.status);
  const blob=await r.blob();const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=`${player}-skin.png`;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
  document.querySelector("#status").textContent="Download started: "+player+"-skin.png";
 }catch(e){document.querySelector("#status").textContent=e.message;document.querySelector("#status").className="status error";}
}
const animNames={waving:"wave",walking:"walk",running:"run",crouching:"crouch",jumping:"fly",sitting:"idle",sleeping:"idle",confused:"idle",dancing:"wave",idle:"idle"};
async function animationPage(){
 const autoDownload=isDownload;
 shell(`<div class="eyebrow">Animation endpoint</div><h1>${esc(animation||"idle")} <span style="color:var(--green)">animation</span></h1><p class="sub">A live 3D preview of <b>${esc(player)}</b>. Drag to rotate the model.</p><section class="panel"><div id="viewer" class="viewer"></div><div class="controls"><button id="record">Record WebM</button><button class="secondary" id="restart">Restart animation</button><a class="button secondary" href="${endpoint(player,"skin")}">View skin</a></div><p class="note" id="status">Loading player skin…</p></section><section class="panel"><h2>About this animation</h2><p class="note">${animationDescription(animation)}</p><p class="note">Some requested poses (sitting, sleeping, confused and dancing) currently use the closest available built-in preview motion. More custom poses can be added in a later version.</p></section>`);
 let viewer;
 try{
  viewer=new skinview3d.SkinViewer({canvas:document.createElement("canvas"),width:700,height:700});
  document.querySelector("#viewer").appendChild(viewer.canvas);
  viewer.width=700;viewer.height=700;viewer.fov=35;viewer.zoom=0.9;viewer.autoRotate=false;
  await viewer.loadSkin(`https://mcskin.me/skin/${encodeURIComponent(player)}`);
  const anim=animNames[animation]||"idle";
  const constructors={idle:skinview3d.IdleAnimation,walk:skinview3d.WalkingAnimation,run:skinview3d.RunningAnimation,fly:skinview3d.FlyingAnimation,wave:skinview3d.WaveAnimation,crouch:skinview3d.CrouchAnimation};
  viewer.animation=new (constructors[anim]||skinview3d.IdleAnimation)();
  document.querySelector("#status").textContent=`Loaded ${player} · ${animation} animation`;
  document.querySelector("#restart").onclick=()=>{viewer.animation=null;viewer.animation=new (constructors[anim]||skinview3d.IdleAnimation)();};
  document.querySelector("#record").onclick=()=>recordVideo(viewer,document.querySelector("#status"),player,animation);
  if(autoDownload)setTimeout(()=>recordVideo(viewer,document.querySelector("#status"),player,animation),1000);
 }catch(e){document.querySelector("#status").textContent="Could not load 3D viewer: "+e.message;document.querySelector("#status").className="note error";}
}
function animationDescription(a){return ({waving:"The player waves using the built-in wave animation.",walking:"A looping walking animation.",running:"A looping running animation.",crouching:"The built-in crouch pose and movement.",jumping:"A flying-style motion used as a jumping preview for now.",sitting:"A relaxed idle preview; a custom seated pose is planned.",sleeping:"An idle preview; a custom sleeping pose is planned.",confused:"An idle preview; a custom confused pose is planned.",dancing:"A playful waving motion; a custom dance is planned.",idle:"A gentle idle animation."})[a]||"A Minecraft player animation preview."}
function recordVideo(viewer,status,name,anim){
 if(!viewer.canvas.captureStream||!window.MediaRecorder){status.textContent="Video recording is not supported by this browser.";return;}
 const stream=viewer.canvas.captureStream(30);let recorder;
 try{recorder=new MediaRecorder(stream,{mimeType:"video/webm"});}catch(e){recorder=new MediaRecorder(stream);}
 const chunks=[];recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
 recorder.onstop=()=>{const blob=new Blob(chunks,{type:"video/webm"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=`${name}-${anim}.webm`;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);stream.getTracks().forEach(t=>t.stop());status.textContent="Video downloaded: "+a.download;};
 status.textContent="Recording 5-second WebM…";recorder.start();setTimeout(()=>recorder.stop(),5000);
}
function notFound(){shell(`<div class="eyebrow">404 · Endpoint not found</div><h1>Unknown <span style="color:var(--green)">route.</span></h1><p class="sub">That endpoint doesn't exist yet. Check the API help page for supported routes.</p><section class="panel"><a class="button" href="${BASE}/help">Open API help →</a></section>`)}
if(route.length===0||route[0]==="help")homeHelp();
else if(route[0]==="player"&&player&&kind==="animation"&&animation)animationPage();
else if(route[0]==="player"&&player&&kind==="skin"&&isDownload)downloadSkin();
else if(route[0]==="player"&&player&&["head","bust","body","skin"].includes(kind)&&!isDownload)renderImage(kind);
else notFound();
