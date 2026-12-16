{
const API = ["https://de1.api.radio-browser.info","https://de2.api.radio-browser.info","https://fi1.api.radio-browser.info","https://nl1.api.radio-browser.info"];
const $ = s => document.querySelector(s);
const audio = $("#audio");
const store = {
  get(k, d){ try{ const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; }catch{ return d; } },
  set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch{} }
};
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const norm = s => String(s||"").toLowerCase().replace(/[^a-z0-9]/g,"");

let tab = store.get("tab","MY"), view = store.get("view","pick");
let favs = store.get("favs",{}), custom = store.get("custom",[]);
const all = { MY: null, SG: null };          // senarai penuh dari API
let current = null, hls = null, sleepAt = 0, sleepTimer = 0, playStart = 0, usedKbits = store.get("usedKbits",0);

async function api(path){
  const order = API.slice().sort(()=>Math.random()-.5);
  for (const base of order){
    try{
      const r = await fetch(base + path, { headers: { "Accept":"application/json" } });
      if (r.ok) return await r.json();
    }catch{}
  }
  throw new Error("Tiada sambungan ke direktori radio");
}

function toStation(s, cc){
  return { id: s.stationuuid, name: s.name.trim(), url: s.url_resolved || s.url, logo: s.favicon,
    cc, br: s.bitrate || 0, codec: s.codec || "", tags: s.tags || "", hls: !!s.hls, votes: s.clickcount || 0 };
}

async function loadCountry(cc){
  if (all[cc]) return all[cc];
  const cached = store.get("list_"+cc, null);
  if (cached && Date.now() - cached.t < 864e5) return (all[cc] = cached.d);
  try{
    const rows = await api(`/json/stations/bycountrycodeexact/${cc}?hidebroken=true&order=clickcount&reverse=true&limit=1000`);
    const seen = new Set(), out = [];
    for (const r of rows){
      const st = toStation(r, cc), k = norm(st.name);
      if (!st.url || seen.has(k)) continue;
      seen.add(k); out.push(st);
    }
    store.set("list_"+cc, { t: Date.now(), d: out });
    return (all[cc] = out);
  }catch(e){
    if (cached) return (all[cc] = cached.d);
    throw e;
  }
}

// Padankan stesen utama dengan senarai penuh
function matchCurated(cc, list){
  const groups = (window.CURATED[cc] || []).map(([g, items]) => [g, items.map(([name, q]) => {
    const nq = norm(q);
    const hits = list.filter(s => norm(s.name).includes(nq));
    hits.sort((a,b) => (b.url.startsWith("https")-a.url.startsWith("https")) || b.votes-a.votes);
    const h = hits[0];
    return h ? { ...h, name, q } : { id: "q:"+cc+":"+nq, name, q, cc, url: "", logo: "", br: 0 };
  })]);
  const mine = custom.filter(c => c.cc === cc);
  if (mine.length) groups.unshift(["Stesen saya", mine]);
  return groups;
}

const art = s => s.logo
  ? `<span class="art"><img src="${esc(s.logo)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.textContent='${esc(initials(s.name))}'"></span>`
  : `<span class="art">${esc(initials(s.name))}</span>`;
function initials(n){ return String(n).replace(/[^A-Za-z0-9 ]/g,"").split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join("").toUpperCase() || "FM"; }

const index = new Map();
function card(s){
  index.set(s.id, s);
  const sub = [s.br ? s.br+" kbps" : "", tab === "FAV" ? (s.cc === "MY" ? "Malaysia" : "Singapura") : ""].filter(Boolean).join(" · ") || "Langsung";
  return `<button class="st${current && current.id===s.id ? " on":""}" data-id="${esc(s.id)}">${art(s)}<span><b>${esc(s.name)}</b><small>${esc(sub)}</small></span></button>`;
}

async function render(){
  document.querySelectorAll(".tabs button").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === tab));
  $("#view").value = view; $("#view").disabled = tab === "FAV";
  const q = norm($("#q").value), el = $("#list");
  if (tab === "FAV"){
    const list = Object.values(favs).filter(s => !q || norm(s.name).includes(q));
    el.innerHTML = list.length ? `<div class="grid">${list.map(card).join("")}</div>` : `<p class="msg">Tiada kegemaran lagi. Tekan ☆ pada pemain untuk simpan stesen.</p>`;
    return;
  }
  const cc = tab;
  if (!all[cc]) el.innerHTML = `<p class="msg">Memuatkan stesen ${cc==="MY"?"Malaysia":"Singapura"}…</p>`;
  let list;
  try{ list = await loadCountry(cc); }
  catch(e){ el.innerHTML = `<p class="msg">${esc(e.message)}. Semak data internet anda, kemudian <button class="btn" id="retry">Cuba lagi</button></p>`; $("#retry").onclick = render; return; }
  if (tab !== cc) return;
  if (view === "all" || q){
    const mine = custom.filter(c => c.cc === cc);
    const rows = mine.concat(list).filter(s => !q || norm(s.name + s.tags).includes(q));
    el.innerHTML = `<h3>${rows.length} stesen</h3><div class="grid">${rows.map(card).join("")}</div>`;
  } else {
    el.innerHTML = matchCurated(cc, list).map(([g, items]) => `<h3>${esc(g)}</h3><div class="grid">${items.map(card).join("")}</div>`).join("")
      + `<p class="msg">Mahu lebih? Pilih “Semua stesen” untuk ${list.length} stesen.</p>`;
  }
}

// ---------- Pemain ----------
function setState(st, text){
  const p = $("#player");
  p.classList.toggle("playing", st === "play");
  p.classList.toggle("loading", st === "load");
  $("#pStatus").textContent = text;
}

async function resolve(s){
  if (s.url) return s;
  const rows = await api(`/json/stations/search?name=${encodeURIComponent(s.q)}&countrycode=${s.cc}&hidebroken=true&order=clickcount&reverse=true&limit=5`);
  if (!rows.length) throw new Error("Strim tidak ditemui");
  return Object.assign(s, toStation(rows[0], s.cc), { id: s.id, name: s.name });
}

function loadHls(){
  return new Promise((ok, no) => {
    if (window.Hls) return ok();
    const sc = document.createElement("script");
    sc.src = "https://cdnjs.cloudflare.com/ajax/libs/hls.js/1.5.13/hls.min.js";
    sc.onload = ok; sc.onerror = no; document.head.appendChild(sc);
  });
}

async function play(s, isRetry){
  stopUsage();
  if (!isRetry){ tries = 0; clearTimeout(retryT); }
  wantPlay = true;
  current = s;
  $("#player").hidden = false;
  $("#pName").textContent = s.name;
  $("#pArt").outerHTML = art(s).replace('class="art"','class="art" id="pArt"');
  $("#pFav").textContent = favs[s.id] ? "★" : "☆";
  $("#pFav").classList.toggle("fav", !!favs[s.id]);
  document.querySelectorAll(".st").forEach(b => b.classList.toggle("on", b.dataset.id === s.id));
  if (!isRetry) setState("load", "Menyambung…");
  if (hls){ hls.destroy(); hls = null; }
  try{
    await resolve(s);
    if (current !== s) return;
    const isHls = s.hls || /\.m3u8(\?|$)/i.test(s.url);
    if (isHls && !audio.canPlayType("application/vnd.apple.mpegurl")){
      await loadHls();
      hls = new Hls(); hls.loadSource(s.url); hls.attachMedia(audio);
    } else {
      audio.src = s.url;
    }
    await audio.play();
    pingClick(s);
  }catch(e){
    if (current !== s) return;
    if (e.name === "NotAllowedError"){ wantPlay = false; setState("", "Tekan main untuk mula"); }
    else if (isRetry || (s.url && navigator.onLine === false)) retry();
    else { wantPlay = false; setState("", "Gagal: stesen mungkin tidak bersiaran. Cuba yang lain."); msState("paused"); }
  }
  mediaSession(s);
}

function pingClick(s){ if (s.id && !s.id.includes(":")) api(`/json/url/${s.id}`).catch(()=>{}); }

function toggle(){
  if (!current) return;
  if (audio.paused || !wantPlay){ wantPlay = true; current.url && audio.src ? audio.play().catch(()=>play(current)) : play(current); }
  else pause();
}

// Sambung semula automatik jika talian terputus (penting semasa main di latar belakang)
let wantPlay = false, tries = 0, retryT = 0;
function retry(){
  if (!wantPlay || !current) return;
  if (tries >= 6){ wantPlay = false; setState("", "Talian terputus. Tekan main untuk cuba lagi."); msState("paused"); return; }
  clearTimeout(retryT);
  const wait = Math.min(2000 * 2 ** tries++, 30000);
  setState("load", `Menyambung semula… (${tries})`);
  retryT = setTimeout(() => wantPlay && play(current, true), wait);
}
function pause(){ wantPlay = false; clearTimeout(retryT); audio.pause(); msState("paused"); }

audio.addEventListener("playing", () => { tries = 0; setState("play", current?.br ? `Langsung · ${current.br} kbps · ~${Math.round(current.br*450/1024)} MB/jam` : "Langsung"); startUsage(); msState("playing"); });
audio.addEventListener("waiting", () => setState("load", "Menampan…"));
audio.addEventListener("pause", () => { if (!wantPlay) setState("", "Dijeda"); stopUsage(); });
audio.addEventListener("error", () => { stopUsage(); if (wantPlay && current?.url) retry(); else if (current && !hls) setState("", "Gagal memainkan strim ini. Cuba stesen lain."); });
audio.addEventListener("ended", () => { stopUsage(); retry(); });
audio.addEventListener("stalled", () => { if (wantPlay) setTimeout(() => { if (wantPlay && audio.readyState < 3) retry(); }, 8000); });
addEventListener("online", () => { if (wantPlay && audio.paused) { tries = 0; play(current, true); } });

// Anggaran penggunaan data
function startUsage(){ if (!playStart) playStart = Date.now(); }
function stopUsage(){
  if (playStart && current){ usedKbits += (Date.now()-playStart)/1000 * (current.br || 64); store.set("usedKbits", usedKbits); }
  playStart = 0;
}
function usageText(){
  const live = playStart && current ? (Date.now()-playStart)/1000*(current.br||64) : 0;
  return `Anggaran data digunakan: ${((usedKbits+live)/8/1024).toFixed(1)} MB (bergantung pada bitrate stesen; 64 kbps ≈ 29 MB/jam, 128 kbps ≈ 58 MB/jam).`;
}

// Media Session: di APK guna plugin asli (foreground service = main di latar belakang + notifikasi),
// di pelayar guna Media Session Web API.
const MS = (() => {
  const C = window.Capacitor;
  if (C?.isNativePlatform?.()) return C.registerPlugin ? C.registerPlugin("MediaSession") : C.Plugins?.MediaSession;
  if (!("mediaSession" in navigator)) return null;
  const m = navigator.mediaSession;
  return {
    setMetadata: o => { m.metadata = new MediaMetadata(o); },
    setPlaybackState: o => { m.playbackState = o.playbackState; },
    setActionHandler: (o, h) => m.setActionHandler(o.action, h)
  };
})();
const msCall = (fn, ...a) => { try{ const r = MS?.[fn]?.(...a); r?.catch?.(()=>{}); }catch{} };
function msState(st){ msCall("setPlaybackState", { playbackState: st }); }
function mediaSession(s){
  const art = s.logo && /^https:/i.test(s.logo) ? [{ src: s.logo, sizes: "512x512" }]
    : window.Capacitor?.isNativePlatform?.() ? [] : [{ src: new URL("icons/icon-512.png", location.href).href, sizes: "512x512", type: "image/png" }];
  msCall("setMetadata", { title: s.name, artist: s.cc === "MY" ? "Radio Malaysia" : "Radio Singapura", album: "Radio MY & SG", artwork: art });
}
const step = d => { if (!current) return; const l = visibleList(); const i = l.findIndex(x => x.id === current.id); if (l.length) play(l[(i+d+l.length)%l.length]); };
[["play", () => current && (wantPlay = true, audio.play().catch(() => play(current)))], ["pause", pause], ["stop", pause],
 ["nexttrack", () => step(1)], ["previoustrack", () => step(-1)]].forEach(([action, h]) => msCall("setActionHandler", { action }, h));
function visibleList(){ return [...document.querySelectorAll(".st")].map(b => index.get(b.dataset.id)).filter(Boolean); }

// ---------- Acara ----------
$("#list").addEventListener("click", e => { const b = e.target.closest(".st"); if (b) play(index.get(b.dataset.id)); });
document.querySelectorAll(".tabs button").forEach(b => b.onclick = () => { tab = b.dataset.tab; store.set("tab", tab); render(); });
$("#view").onchange = e => { view = e.target.value; store.set("view", view); render(); };
let qt; $("#q").oninput = () => { clearTimeout(qt); qt = setTimeout(render, 200); };
$("#pPlay").onclick = toggle;
$("#pFav").onclick = () => {
  if (!current) return;
  if (favs[current.id]) delete favs[current.id]; else favs[current.id] = current;
  store.set("favs", favs);
  $("#pFav").textContent = favs[current.id] ? "★" : "☆";
  $("#pFav").classList.toggle("fav", !!favs[current.id]);
  if (tab === "FAV") render();
};
$("#pMore").onclick = () => { $("#usage").textContent = usageText(); showSleep(); $("#more").showModal(); };
$("#vol").oninput = e => { audio.volume = +e.target.value; store.set("vol", audio.volume); };
audio.volume = store.get("vol", 1); $("#vol").value = audio.volume;
$("#sleep").onchange = e => {
  clearInterval(sleepTimer); const m = +e.target.value;
  sleepAt = m ? Date.now() + m*6e4 : 0;
  if (m) sleepTimer = setInterval(() => { if (Date.now() >= sleepAt){ pause(); clearInterval(sleepTimer); sleepAt = 0; $("#sleep").value = "0"; } showSleep(); }, 1000);
  showSleep();
};
function showSleep(){ $("#sleepLeft").textContent = sleepAt ? `Radio akan berhenti dalam ${Math.ceil((sleepAt-Date.now())/6e4)} minit.` : ""; }
$("#cAdd").onclick = () => {
  const name = $("#cName").value.trim(), url = $("#cUrl").value.trim(), cc = $("#cCc").value;
  if (!name || !/^https?:\/\//i.test(url)) { $("#cUrl").focus(); return; }
  custom.push({ id: "c:"+Date.now(), name, url, cc, logo: "", br: 0 });
  store.set("custom", custom); $("#cName").value = $("#cUrl").value = "";
  $("#more").close(); tab = cc; render();
};
addEventListener("online", () => { $("#netinfo").textContent = "Strim melalui data internet"; render(); });
addEventListener("offline", () => { $("#netinfo").textContent = "Tiada internet — sambung data untuk mendengar"; });
addEventListener("keydown", e => { if (e.code === "Space" && !/INPUT|SELECT/.test(e.target.tagName)) { e.preventDefault(); toggle(); } });
if (!navigator.onLine) $("#netinfo").textContent = "Tiada internet — sambung data untuk mendengar";

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(()=>{});
render();
}
