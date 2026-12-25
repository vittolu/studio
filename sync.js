/* Sincronizzazione dei progressi tra dispositivi.
   I dati stanno in un file del repository privato vittolu/studio-progressi.
   Ogni dispositivo ricorda l'ultima versione vista (base): invia solo ciò che è cambiato qui
   e prende il resto dall'archivio, quindi due dispositivi si uniscono e non si sovrascrivono. */
(() => {
'use strict';
const API = 'https://api.github.com/repos/vittolu/studio-progressi/contents/progressi.json';
const KEY = 'studio-v1', CFG = 'studio-sync';

const parse = (s, d) => { try { return JSON.parse(s) || d; } catch (e) { return d; } };
const cfg = () => parse(localStorage.getItem(CFG), {});
const setCfg = c => localStorage.setItem(CFG, JSON.stringify(c));
const mine = k => k === KEY || k.startsWith('fogli-');
const readLocal = () => { const o = {}; Object.keys(localStorage).filter(mine).forEach(k => o[k] = localStorage.getItem(k)); return o; };

/* { 'st/3':'c', 'lez/3/0':1, 'ver/3/1':1, 'note/3':'testo', 'fogli-mf1/2':1 } */
function flatten(obj) {
  const f = {};
  for (const [k, s] of Object.entries(obj)) {
    if (!mine(k)) continue;
    const v = parse(s, {});
    if (k !== KEY) { for (const [n, on] of Object.entries(v)) if (on) f[`${k}/${n}`] = 1; continue; }
    for (const [id, x] of Object.entries(v.st || {})) if (x) f[`st/${id}`] = x;
    for (const [id, x] of Object.entries(v.note || {})) if (x) f[`note/${id}`] = x;
    for (const t of ['lez', 'ver']) for (const [id, a] of Object.entries(v[t] || {})) for (const i of a) f[`${t}/${id}/${i}`] = 1;
  }
  return f;
}
function unflatten(f) {
  const P = { st: {}, lez: {}, ver: {}, note: {} }, o = { [KEY]: P };
  for (const [k, v] of Object.entries(f)) {
    const [a, b, c] = k.split('/');
    if (a === 'st') { if (v === 'c' || v === 'r') P.st[b] = v; }
    else if (a === 'note') P.note[b] = String(v);
    else if (a === 'lez' || a === 'ver') (P[a][b] = P[a][b] || []).push(Number(c));
    else if (a.startsWith('fogli-')) (o[a] = o[a] || {})[b] = true;
  }
  return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, JSON.stringify(v)]));
}
const same = (a, b) => { const k = Object.keys(a); return k.length === Object.keys(b).length && k.every(x => a[x] === b[x]); };
function merge(base, L, R) {
  const first = !base, B = base || {}, M = { ...R };
  for (const k of new Set([...Object.keys(B), ...Object.keys(L)])) {
    if (L[k] === B[k]) continue;                       // qui non è cambiato: vale l'archivio
    const clash = R[k] !== undefined && R[k] !== B[k] && R[k] !== L[k];
    if (clash && k.startsWith('note/')) {              // nota scritta su due dispositivi: tieni entrambe
      const a = R[k], b = L[k] || '';
      M[k] = a.includes(b) ? a : b.includes(a) ? b : `${a}\n\n${b}`;
    } else if (clash && first) continue;               // primo collegamento: vale l'archivio
    else if (L[k] === undefined) delete M[k];
    else M[k] = L[k];
  }
  return M;
}
function writeLocal(f) {
  if (same(flatten(readLocal()), f)) return false;
  const o = unflatten(f);
  Object.keys(localStorage).filter(k => mine(k) && !(k in o)).forEach(k => localStorage.removeItem(k));
  Object.entries(o).forEach(([k, v]) => localStorage.setItem(k, v));
  return true;
}

const enc = s => { let b = ''; new TextEncoder().encode(s).forEach(x => b += String.fromCharCode(x)); return btoa(b); };
const dec = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));
const device = () => { const u = navigator.userAgent;
  return /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1) ? 'iPad' : /Android/.test(u) ? 'Android' : /Macintosh/.test(u) ? 'Mac' : /Windows/.test(u) ? 'PC Windows' : 'altro dispositivo'; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const fail = code => Object.assign(new Error(code), { code });

let state = cfg().token ? 'wait' : 'off';
const setState = s => { const ch = s !== state; state = s; window.dispatchEvent(new CustomEvent('studio-sync-state', { detail: { changed: ch } })); };

async function call(token, opt) {
  let r;
  try {
    r = await fetch(API, { cache: 'no-store', ...opt, headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}` } });
  } catch (e) { throw fail('offline'); }
  if (r.status === 401) throw fail('auth');
  if (r.status === 404) throw fail('access');
  if (r.status === 403 || r.status === 429) throw fail(r.headers.get('x-ratelimit-remaining') === '0' || r.headers.get('retry-after') ? 'offline' : 'access');
  return r;
}

async function once(token) {
  for (let i = 0; i < 5; i++) {
    if (i) await wait(700 * i);
    const r = await call(token);
    if (!r.ok) throw fail('offline');
    const j = await r.json();
    let doc;
    try { doc = JSON.parse(dec(j.content)); if (!doc.items) throw 0; } catch (e) { throw fail('data'); }
    window.dispatchEvent(new Event('studio-sync-before'));   // l'app salva la nota che stai scrivendo
    let c = cfg();
    if (c.token !== token) return;                           // scollegato nel frattempo
    if (doc.rev < (c.rev || 0)) continue;                    // copia vecchia: riprova
    const R = doc.items, M = merge(c.base, flatten(readLocal()), R);
    const changed = writeLocal(M);
    setCfg({ ...c, base: R, rev: doc.rev });
    if (changed) window.dispatchEvent(new Event('studio-sync'));
    if (same(M, R)) return;
    const rev = doc.rev + 1, dev = device();
    const body = JSON.stringify({ message: `Progressi da ${dev}`, sha: j.sha,
      content: enc(JSON.stringify({ rev, dev, upd: new Date().toISOString(), items: M }, null, 1)) });
    const w = await call(token, { method: 'PUT', body, keepalive: body.length < 60000 });
    if (w.status === 409 || w.status === 422) continue;      // un altro dispositivo ha scritto prima: rileggi e riunisci
    if (!w.ok) throw fail('offline');
    c = cfg();
    if (c.token === token) setCfg({ ...c, base: M, rev });
    return;
  }
  throw fail('offline');
}

let running = null, again = false;
function sync() {
  const token = cfg().token;
  if (!token) { setState('off'); return Promise.resolve(); }
  if (running) { again = true; return running; }
  const job = () => once(token);
  running = (navigator.locks ? navigator.locks.request('studio-sync', job) : job())
    .then(() => { if (cfg().token) { setCfg({ ...cfg(), at: Date.now() }); setState('ok'); } else setState('off'); },
          e => setState(cfg().token ? e.code || 'offline' : 'off'))
    .then(() => { running = null; if (again) { again = false; return sync(); } });
  return running;
}
const dirty = () => { const c = cfg(); return !!c.token && !same(flatten(readLocal()), c.base || {}); };
let tmr;
const soon = () => { clearTimeout(tmr); tmr = setTimeout(() => { if (dirty()) sync(); }, 1200); };

const clean = t => { const m = String(t).match(/github_pat_[A-Za-z0-9_]+/); return m ? m[0] : ''; };
function connect(text) {
  const token = clean(text);
  if (!token) return Promise.resolve(false);
  const c = cfg();
  setCfg(c.token ? { ...c, token } : { token });             // nuovo codice sullo stesso dispositivo: tieni la base
  setState('wait');
  return sync().then(() => state === 'ok');
}
function disconnect() { localStorage.removeItem(CFG); setState('off'); }
/* «Carica» di un backup: aggiunge, senza togliere nulla */
function add(obj) { writeLocal({ ...flatten(readLocal()), ...flatten(obj) }); return sync(); }

window.StudioSync = { sync, connect, disconnect, add, on: () => !!cfg().token, state: () => state, at: () => cfg().at,
  link: () => `${location.origin}${location.pathname}#/collega/${cfg().token}` };

for (const ev of ['change', 'click', 'input']) document.addEventListener(ev, soon);
document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); else { window.dispatchEvent(new Event('studio-sync-before')); if (dirty()) sync(); } });
window.addEventListener('online', sync);
window.addEventListener('pageshow', e => { if (e.persisted) sync(); });
setInterval(() => { if (!document.hidden) sync(); }, 60e3);
setTimeout(sync, 0);
})();
