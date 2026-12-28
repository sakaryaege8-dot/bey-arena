import { Sim, STEP, CLASH_T, CLASH_LEAD, COUNTDOWN, LAUNCH_TIME, GUARD_CD, gauge, pack, unpack, lerpView } from './sim.js';
import { TOPS } from './tops.js';
import { ARENAS, arenaOk } from './arenas.js';
import { Bot } from './bot.js';
import { Stage } from './scene.js';
import { Net, cleanCode } from './net.js';
import { Input, isTouch } from './input.js';
import * as snd from './audio.js';

const $ = (id) => document.getElementById(id);
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const DELAY = 80; // misafirde ağ dalgalanmasını yutan gecikme (ms)

let mode = 'menu';            // menu | bot | local | host | guest
let me = 0;
let sim = null, bots = [], view = null, net = null, paused = false;
let arena = +localStorage.getItem('bey-arena') || 0;
if (!arenaOk(arena)) arena = 0;
let closed = localStorage.getItem('bey-closed') === '1';
let picks = [0, 1], ready = [false, false], names = ['Oyuncu 1', 'Oyuncu 2'];
let snaps = [], offset = null, sendAt = 0, outbox = [], lastMove = '', inviteUrl = '';
let launched = [false, false], lastBeep = -1, lastPhase = '';

const stage = new Stage($('gl'));
const input = new Input(onAction);
document.body.classList.toggle('touch', isTouch);

// ---------- Ekranlar ----------
function screen(name) {
  document.body.dataset.screen = name;
  stage.mode = name === 'menu' || name === 'wait' ? 'menu' : name === 'select' ? 'select' : 'battle';
  input.active = name === 'game';
}

let toastT;
function toast(msg) {
  $('toast').textContent = msg; $('toast').classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 3500);
}

let bigT;
function big(text, small = '', dur = 1.2, color = '', mini = false) {
  const el = $('big');
  el.textContent = text;
  if (small) { const s = document.createElement('small'); s.textContent = small; el.append(s); }
  el.classList.toggle('mini', mini);
  el.style.color = color; el.style.setProperty('--d', dur + 's');
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(bigT); bigT = setTimeout(() => el.classList.remove('show'), dur * 1000);
}

// Ultimate adı ekranı kapatmadan yandan kayarak geçer
let cutT;
function cutin(i, T) {
  const el = $('cut');
  el.className = i ? 'right' : ''; el.style.setProperty('--c', hex(T.color)); el.style.setProperty('--c2', hex(T.color2));
  el.firstElementChild.textContent = T.special; el.lastElementChild.textContent = names[i];
  void el.offsetWidth; el.classList.add('show');
  clearTimeout(cutT); cutT = setTimeout(() => el.classList.remove('show'), 1500);
}

function demo() {
  const r = () => Math.floor(Math.random() * TOPS.length);
  sim = new Sim([r(), r()]); stage.arena.setClosed(false); bots = [new Bot(0), new Bot(1)];
  view = sim.view(); stage.setArena(Math.floor(Math.random() * ARENAS.length));
}

function home(msg) {
  if (net) { net.stop(); net = null; }
  mode = 'menu'; paused = false; snaps = [];
  for (const d of ['pause', 'how']) if ($(d).open) $(d).close();
  if (location.search) history.replaceState(null, '', location.pathname);
  demo(); screen('menu');
  if (msg) toast(msg);
}

const myName = () => $('name').value.trim().slice(0, 12) || 'Oyuncu';
const safeName = (n) => (typeof n === 'string' && n.trim().slice(0, 12)) || 'Rakip';

function start(m) {
  snd.unlock(); snd.click();
  localStorage.setItem('bey-name', $('name').value.trim());
  mode = m; me = m === 'guest' ? 1 : 0;
  if (m === 'local') names = [$('name').value.trim() || 'Oyuncu 1', 'Oyuncu 2'];
  if (m === 'bot') { names = [myName(), 'Bot']; picks[1] = Math.floor(Math.random() * TOPS.length); }
  if (m === 'host' || m === 'guest') return;
  toSelect();
}

// ---------- Seçim ----------
function toSelect() {
  ready = [false, false]; sim = null; view = null; snaps = []; paused = false;
  if ($('pause').open) $('pause').close();
  screen('select'); drawSelect();
}

const canEdit = (i) => mode === 'local' || mode === 'bot' || i === me;

// Arenayı online modda ev sahibi seçer
function setArena(k) {
  arena = k;
  if (mode !== 'guest') localStorage.setItem('bey-arena', k);
  if (mode === 'host') sendLobby();
  drawSelect();
}

function setClosed(c) {
  closed = c;
  if (mode !== 'guest') localStorage.setItem('bey-closed', c ? '1' : '0');
  if (mode === 'host') sendLobby();
  drawSelect();
}

function drawArenas() {
  stage.arena.setClosed(closed);
  $('walls').querySelectorAll('button').forEach((b) => {
    const c = b.dataset.closed === '1';
    b.setAttribute('aria-pressed', c === closed); b.disabled = mode === 'guest'; b.hidden = mode === 'guest' && c !== closed;
    b.onclick = () => { snd.click(); setClosed(c); };
  });
  const el = $('arenas'), mine = mode !== 'guest';
  stage.setArena(arena);
  if (el.children.length !== ARENAS.length) ARENAS.forEach((A, k) => {
    const b = document.createElement('button');
    b.textContent = A.name; b.style.setProperty('--c', hex(A.c)); b.onclick = () => { snd.click(); setArena(k); }; el.append(b);
  });
  [...el.children].forEach((b, k) => { b.setAttribute('aria-pressed', k === arena); b.disabled = !mine; b.hidden = !mine && k !== arena; });
}

function drawSelect() {
  drawArenas();
  for (let i = 0; i < 2; i++) {
    const T = TOPS[picks[i]], el = $('pick' + i);
    el.style.setProperty('--who', i ? 'var(--p1)' : 'var(--p0)');
    el.innerHTML = `<div class="pname"><small></small><span></span></div><p></p><div class="tabs"></div><div class="bars">${
      Object.entries(T.bars).map(([k, v]) => `<div>${k}<i style="--v:${v * 20}%"></i></div>`).join('')}</div>`;
    el.querySelector('small').textContent = names[i] + (mode === 'host' || mode === 'guest' ? (ready[i] ? ' (hazır)' : ' (seçiyor)') : '');
    el.querySelector('span').textContent = T.name;
    const p = el.querySelector('p');
    for (const [h, d] of [[T.skill.name, `${T.type} tipi, normal saldırı`], [T.special, T.desc]]) {
      const b = document.createElement('b'); b.textContent = h; p.append(b, ` ${d}`, document.createElement('br'));
    }
    const tabs = el.querySelector('.tabs');
    if (!canEdit(i)) { tabs.remove(); continue; }
    TOPS.forEach((t, k) => {
      const b = document.createElement('button');
      b.textContent = t.short; b.style.setProperty('--c', hex(t.color));
      b.setAttribute('aria-pressed', k === picks[i]);
      b.setAttribute('aria-label', t.name);
      b.onclick = () => { snd.click(); setPick(i, k); el.querySelectorAll('.tabs button')[k]?.focus(); };
      tabs.append(b);
    });
  }
  const online = mode === 'host' || mode === 'guest';
  $('ready').textContent = !online ? 'Dövüşe başla' : ready[me] ? 'Rakip bekleniyor…' : 'Hazırım';
}

function setPick(i, k) {
  picks[i] = k;
  if (mode === 'host' || mode === 'guest') ready[i] = false;
  if (mode === 'guest') { net.send({ t: 'pick', k }); net.send({ t: 'ready', v: false }); }
  if (mode === 'host') sendLobby();
  drawSelect();
}

const sendLobby = () => net && net.send({ t: 'lobby', picks, ready, arena, closed });

function onReady() {
  snd.unlock(); snd.click();
  if (mode === 'bot' || mode === 'local') return begin();
  ready[me] = !ready[me];
  if (mode === 'guest') net.send({ t: 'ready', v: ready[1] });
  else { sendLobby(); if (ready[0] && ready[1]) return begin(); }
  drawSelect();
}

function begin() {
  if (mode !== 'guest') {
    sim = new Sim([...picks], Math.random, closed);
    bots = mode === 'bot' ? [new Bot(1)] : [];
    view = sim.view(); outbox = [];
  }
  if (mode === 'host') net.send({ t: 'start', picks, arena, closed });
  snaps = []; offset = null; lastPhase = ''; lastBeep = -1; lastMove = '';
  input.setup(mode === 'local', me);
  stage.setArena(arena); stage.arena.setClosed(closed); buildHud(); screen('game');
}

// ---------- Oyuncu hamleleri ----------
function onAction(i, a) {
  if (paused || !view) return;
  if (view.phase === 'launch') {
    if (a !== 'dash' || launched[i]) return;
    const p = gauge(view.t);
    launched[i] = true;
    $('needle').style.left = p * 100 + '%';
    if (mode === 'guest') net.send({ t: 'launch', p }); else sim.launch(i, p);
    return;
  }
  if (view.phase !== 'battle') return;
  if (mode === 'guest') net.send(a === 'guard' ? { t: a, vt: view.t } : { t: a }); else sim[a](i);
}

// ---------- HUD ----------
const hud = [];
function buildHud() {
  for (let i = 0; i < 2; i++) {
    const el = $('f' + i);
    el.innerHTML = '<div class="pname"></div><div class="bar"><i></i><span>Dönüş</span></div><div class="bar lock"><i></i><span>Zırh</span></div><div class="bar en"><i></i><span class="leg"></span></div><div class="duo"><div class="bar sk"><i></i><span></span></div><div class="bar gd"><i></i><span>Savunma</span></div></div>';
    el.querySelector('.sk span').textContent = TOPS[picks[i]].skill.name;
    el.querySelector('.pname').textContent = names[i];
    hud[i] = { el, bars: el.querySelectorAll('.bar i'), leg: el.querySelector('.leg'), text: '' };
  }
  const k = [['WASD', 'Boşluk', 'Q', 'E'], ['Oklar', 'K', 'J', 'L']];
  const line = (n, [m, d, g, s]) => `${n}${m} yön, ${d} saldırı, ${g} savunma, ${s} ultimate`;
  $('tips').innerHTML = '';
  const rows = mode === 'local' ? k.map((x) => line('', x)) : [line('', k[0]), 'Esc: duraklat'];
  for (const r of rows) { const s = document.createElement('span'); s.textContent = r; $('tips').append(s); }
  const tap = isTouch ? 'Atıl düğmesine' : 'Boşluk tuşuna';
  $('clash-tip').textContent = mode === 'local' ? `Hızlı bas! ${names[0]}: Boşluk, ${names[1]}: K` : isTouch ? 'Saldır düğmesine hızlı hızlı bas!' : 'Boşluk tuşuna hızlı hızlı bas!';
  $('launch-tip').textContent = mode === 'local' ? `İbre kırmızıdayken bas: ${names[0]} Boşluk, ${names[1]} K` : `İbre kırmızıdayken ${tap} bas`;
}

function drawHud() {
  view.tops.forEach((t, i) => {
    const h = hud[i];
    if (!h) return;
    const spin = t.state === 'wait' ? 1 : t.spin / 100;
    const cd = 1 - t.dashCd / TOPS[t.kind].skill.cd;
    const gd = 1 - t.guardCd / GUARD_CD;
    h.el.classList.toggle('hot', cd >= 1); h.el.classList.toggle('safe', gd >= 1);
    [spin, t.lock / 100, t.energy / 100, cd, gd].forEach((v, k) => { h.bars[k].style.transform = `scaleX(${Math.max(0, Math.min(1, v))})`; });
    const full = t.energy >= 100;
    h.el.classList.toggle('full', full);
    const text = full ? `${TOPS[t.kind].special} hazır!` : 'Ultimate';
    if (text !== h.text) h.leg.textContent = h.text = text;
  });
  $('s0').textContent = view.score[0]; $('s1').textContent = view.score[1];
  $('round').textContent = view.round + '. raund';

  if (view.phase !== lastPhase) {
    lastPhase = view.phase;
    if (view.phase === 'ready') lastBeep = -1;
    if (view.phase === 'ready' || view.phase === 'launch') launched = [false, false];
    if (view.phase === 'matchEnd') showEnd();
  }
  if (view.phase === 'ready') {
    const n = Math.ceil(COUNTDOWN - view.t);
    if (n !== lastBeep && n > 0) { lastBeep = n; snd.beep(false); big(String(n), '', 0.95); }
  }
  const C = view.phase === 'battle' ? view.clash : null;
  $('clash').hidden = !C;
  if (C) {
    $('tug').style.transform = `scaleX(${Math.max(0.03, Math.min(0.97, 0.5 + (C[1] - C[2]) / CLASH_LEAD / 2))})`;
    $('c0').textContent = C[1]; $('c1').textContent = C[2];
    $('ctime').style.transform = `scaleX(${Math.max(0, C[0] / CLASH_T)})`;
  }
  const L = view.phase === 'launch';
  $('launch').hidden = !L;
  if (L) {
    const mine = mode === 'local' ? launched[0] && launched[1] : launched[me];
    if (!mine) $('needle').style.left = gauge(Math.min(view.t, LAUNCH_TIME)) * 100 + '%';
  }
}

function showEnd() {
  const w = view.winner;
  $('end-title').textContent = mode === 'local' ? `${names[w]} kazandı!` : w === me ? 'Kazandın!' : 'Kaybettin';
  $('end-title').style.color = w ? 'var(--p1)' : 'var(--p0)';
  $('end-text').textContent = `${names[0]} ${view.score[0]} - ${view.score[1]} ${names[1]}`;
  setTimeout(() => { if (view && view.phase === 'matchEnd') screen('end'); }, 600);
}

function onEvent(e) {
  stage.event(e, view);
  if (mode === 'menu') return;
  snd.sound(e);
  const col = e.i >= 0 ? (e.i ? '#19d3c5' : '#ff4a2b') : '';
  if (e.e === 'go') { snd.beep(true); big('FIRLAT!', '', 0.9, '#ffd21f'); }
  if (e.e === 'cast') cutin(e.i, TOPS[e.v]);
  if (e.e === 'perfect') toast(`${names[e.i]}: kusursuz atış!`);
  if (e.e === 'mash') { const el = document.querySelector('.tug'); el.classList.remove('p'); void el.offsetWidth; el.classList.add('p'); }
  if (e.e === 'clashEnd') big(e.i < 0 ? 'BERABERE!' : `${names[e.i]} KAZANDI!`, '', 0.9, col);
  if (e.e === 'parry') big('KARŞI VURUŞ!', '', 0.7, col, true);
  if (e.e === 'draw') big('BERABERE', 'Raund tekrar', 2.4);
  if (e.e === 'point') {
    const s = view.tops[1 - e.i].state;
    big(s === 'burst' ? 'PARÇALANDI!' : s === 'out' ? 'ARENA DIŞI!' : 'DÖNÜŞ BİTTİ', `${names[e.i]} +${e.v} puan`, 2.6, col);
  }
}

// ---------- Ağ ----------
function connect(m, code) {
  start(m);
  $('copy').hidden = true; $('wait-code').textContent = '';
  $('wait-title').textContent = m === 'host' ? 'Oda kuruluyor…' : 'Odaya bağlanılıyor…';
  $('wait-text').textContent = '';
  screen('wait');
  if (typeof Peer === 'undefined') return home('Bağlantı kütüphanesi yüklenemedi.');
  names = m === 'host' ? [myName(), 'Rakip'] : ['Rakip', myName()];
  const n = net = new Net({
    code: showInvite,
    open: () => { if (net !== n) return; n.send({ t: 'hi', name: myName() }); toSelect(); if (m === 'host') sendLobby(); snd.beep(true); },
    data: (d) => { if (net === n) (m === 'host' ? hostData : guestData)(d); },
    close: () => { if (net === n) { net = null; home('Rakibin bağlantısı koptu.'); } },
    error: (msg) => { if (net === n) { net = null; home(msg); } },
  });
  m === 'host' ? n.host() : n.join(code);
}

async function showInvite(code) {
  let base = location.origin + location.pathname, note = 'Bu sayfanın linkini arkadaşın da açabilmeli.';
  if (/^(localhost|127\.|\[::1\])/.test(location.hostname)) {
    note = 'Link aynı Wi-Fi ağındaki cihazlarda açılır.';
    try { const r = await (await fetch('lan.json')).json(); if (r.url) base = r.url; } catch { /* statik barındırma */ }
  }
  inviteUrl = `${base}?oda=${code}`;
  $('wait-title').textContent = 'Arkadaşın bekleniyor';
  $('wait-code').textContent = code;
  $('wait-text').textContent = `Linki gönder ya da kodu söyle. ${note}`;
  $('copy').hidden = false;
}

function hostData(d) {
  if (d.t === 'hi') { names[1] = safeName(d.name); if (document.body.dataset.screen === 'select') drawSelect(); else buildHud(); return; }
  if (d.t === 'again') { if (sim && sim.phase === 'matchEnd') { net.send({ t: 'back' }); toSelect(); sendLobby(); } return; }
  if (!sim) {
    if (d.t === 'pick' && TOPS[d.k]) { picks[1] = d.k; ready[1] = false; }
    if (d.t === 'ready') ready[1] = d.v === true;
    sendLobby();
    if (ready[0] && ready[1]) begin(); else drawSelect();
    return;
  }
  if (d.t === 'mv' && Number.isFinite(d.x) && Number.isFinite(d.z)) sim.move(1, d.x, d.z);
  if (d.t === 'dash') sim.dash(1);
  if (d.t === 'special') sim.special(1);
  if (d.t === 'guard') sim.guard(1, Number.isFinite(d.vt) ? sim.t - d.vt : 0);
  if (d.t === 'launch' && Number.isFinite(d.p)) sim.launch(1, d.p);
}

function guestData(d) {
  switch (d.t) {
    case 'hi': names[0] = safeName(d.name); drawSelect(); break;
    case 'full': net.stop(); net = null; home('Bu oda dolu.'); break;
    case 'lobby': closed = d.closed === true; if (arenaOk(d.arena)) arena = d.arena; picks[0] = d.picks[0]; ready[0] = d.ready[0]; if (document.body.dataset.screen === 'select') drawSelect(); break;
    case 'start': picks = d.picks; closed = d.closed === true; if (arenaOk(d.arena)) arena = d.arena; begin(); break;
    case 'back': toSelect(); break;
    case 's': {
      const now = performance.now(), o = now - d.ts;
      offset = offset === null ? o : o < offset ? o : offset + (o - offset) * 0.002;
      snaps.push({ ts: d.ts, v: unpack(d.v), e: d.e, done: false });
      if (snaps.length > 90) snaps.shift().e.forEach(onEvent);
      break;
    }
  }
}

function guestView() {
  if (!snaps.length) return;
  const t = performance.now() - offset - DELAY;
  let k = 0;
  while (k < snaps.length - 1 && snaps[k + 1].ts <= t) k++;
  const fire = snaps.slice(0, k + 1).filter((s) => !s.done && s.ts <= t);
  const a = snaps[k], b = snaps[k + 1];
  view = b && t > a.ts ? lerpView(a.v, b.v, Math.min(1, (t - a.ts) / (b.ts - a.ts))) : a.v;
  for (const s of fire) { s.done = true; s.e.forEach(onEvent); }
  snaps.splice(0, k);
}

// ---------- Döngüler ----------
let acc = 0, last = performance.now();
function tick() {
  const now = performance.now();
  acc += Math.min(0.25, (now - last) / 1000); last = now;
  if (mode === 'guest') {
    acc = 0;
    if (net && view && now >= sendAt) {
      const m = input.read(1), key = m.x.toFixed(2) + m.z.toFixed(2);
      if (key !== lastMove) { lastMove = key; sendAt = now + 25; net.send({ t: 'mv', x: m.x, z: m.z }); }
    }
    return;
  }
  if (!sim || paused) { acc = 0; return; }
  if (mode !== 'menu') for (const i of mode === 'local' ? [0, 1] : [0]) { const m = input.read(i); sim.move(i, m.x, m.z); }
  while (acc >= STEP) {
    acc -= STEP;
    for (const b of bots) b.step(sim, STEP);
    sim.step();
  }
  const ev = sim.takeEvents();
  view = sim.view();
  if (mode === 'host') {
    outbox.push(...ev);
    if (now >= sendAt) { sendAt = now + 30; net.send({ t: 's', ts: now, v: pack(view), e: outbox }); outbox = []; }
  }
  ev.forEach(onEvent);
  if (mode === 'menu' && sim.phase === 'matchEnd') demo();
}

// Sekme arka plana düşse de ev sahibinin oyunu donmasın diye zamanlayıcı worker'da
const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),8)'], { type: 'text/javascript' })));
w.onmessage = tick;

let prev = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, Math.max(0.001, (now - prev) / 1000)); prev = now;
  if (mode === 'guest' && document.body.dataset.screen !== 'select') guestView();
  const scr = document.body.dataset.screen;
  if (view && (scr === 'game' || scr === 'end')) drawHud();
  snd.hum(mode !== 'menu' && !paused ? view : null);
  snd.ambient(mode !== 'menu' && !paused ? stage.theme.id : '');
  if (view || scr === 'select') stage.render(view, paused ? 0.0001 : dt, picks);
}

// ---------- Düğmeler ----------
document.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => (b.dataset.go === 'host' ? connect('host') : start(b.dataset.go)); });
document.querySelectorAll('[data-home]').forEach((b) => { b.onclick = () => home(); });
$('join-form').onsubmit = (e) => {
  e.preventDefault();
  const c = cleanCode($('code').value);
  if (c.length < 5) return toast('Oda kodu 5 karakter olmalı.');
  connect('guest', c);
};
$('ready').onclick = onReady;
$('again').onclick = () => {
  snd.click();
  if (mode === 'guest') return net.send({ t: 'again' });
  if (mode === 'host') net.send({ t: 'back' });
  toSelect();
  if (mode === 'host') sendLobby();
};
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText(inviteUrl); toast('Davet linki kopyalandı.'); } catch { prompt('Linki kopyala:', inviteUrl); }
};
$('how-open').onclick = () => $('how').showModal();

function openPause() {
  const online = mode === 'host' || mode === 'guest';
  $('pause-title').textContent = online ? 'Maç sürüyor' : 'Duraklatıldı';
  paused = !online; input.active = false;
  $('pause').showModal();
}
// 'close' olayı gecikebildiği için oyunu beklemeden sürdür
const resume = () => { paused = false; if (document.body.dataset.screen === 'game') input.active = true; };
$('pause').oncancel = resume;
$('resume').onclick = () => { $('pause').close(); resume(); };
$('quit').onclick = () => home();

const muteText = () => { $('mute').textContent = snd.muted ? 'Ses kapalı' : 'Ses açık'; };
$('mute').onclick = () => { snd.unlock(); snd.toggleMute(); muteText(); };
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if (e.code === 'KeyM' && !e.repeat) { toast(snd.toggleMute() ? 'Ses kapalı' : 'Ses açık'); muteText(); }
  if (e.code === 'Escape' && document.body.dataset.screen === 'game' && !$('pause').open) { e.preventDefault(); openPause(); }
});
addEventListener('pointerdown', snd.unlock);
addEventListener('pagehide', () => net && net.send({ t: 'bye' }));

$('name').value = localStorage.getItem('bey-name') || '';
muteText(); demo(); screen('menu'); requestAnimationFrame(frame);

// Davet linkiyle gelindiyse kod hazır olsun
const invited = cleanCode(new URLSearchParams(location.search).get('oda'));
if (invited.length === 5) { $('code').value = invited; toast('Davet edildin! Adını yaz, "Odaya katıl"a bas.'); }

// Tarayıcı testleri için
window.__bey = { get view() { return view; }, get mode() { return mode; }, get sim() { return sim; }, stage };
