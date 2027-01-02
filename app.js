(() => {
'use strict';
const D = window.DATA;
const app = document.getElementById('app');

/* ---------- date ---------- */
const pad = n => String(n).padStart(2, '0');
const iso = dt => `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
const pd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
// La data si ricalcola a ogni schermata: una scheda lasciata aperta da ieri passa da sola a oggi.
const FAKE = new URLSearchParams(location.search).get('oggi');
let TODAY = FAKE || iso(new Date());
const refreshToday = () => { const t = FAKE || iso(new Date()); const ch = t !== TODAY; TODAY = t; return ch; };
const daysTo = s => Math.round((pd(s) - pd(TODAY)) / 864e5);
const F_LONG = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
const F_DAY = new Intl.DateTimeFormat('it-IT', { weekday: 'short', day: 'numeric', month: 'short' });
const F_WD = new Intl.DateTimeFormat('it-IT', { weekday: 'short' });
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const longDate = s => cap(F_LONG.format(pd(s)));
const shortDate = s => F_DAY.format(pd(s));
const inDays = n => n === 0 ? 'oggi' : n === 1 ? 'domani' : n === -1 ? 'ieri' : n > 0 ? `tra ${n} giorni` : `${-n} giorni fa`;

/* ---------- dati ---------- */
const FORD = { Mattina: 0, Pomeriggio: 1, Sera: 2 };
const S = D.sessions.slice().sort((a, b) => a.d.localeCompare(b.d) || FORD[a.f] - FORD[b.f] || a.id - b.id);
const BYID = Object.fromEntries(S.map(s => [s.id, s]));
const EX = Object.fromEntries(D.exams.map(e => [e.k, e]));
const isExam = s => s.t === '🎯 Esame';
const examOf = s => s.e && EX[s.e];
const SHORT = { MF: 'Mat. finanziaria', ST: 'Statistica', EGB: 'Banca', FA: 'Finanza az.', DC: 'Dir. commerciale', TP: 'Tecnica prof.', TP2: 'Tecnica prof.', TR: 'Dir. tributario', PC: 'Progr. e controllo' };
const ename = k => (k && SHORT[k]) || 'Ripasso';

/* ---------- progressi (localStorage) ---------- */
const KEY = 'studio-v1';
let P;
const load = () => { try { P = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { P = {}; } for (const k of ['st', 'lez', 'ver', 'note']) P[k] = P[k] || {}; };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) {} };
load();
const st = id => P.st[id] || '';
const setSt = (id, v) => { if (v) P.st[id] = v; else delete P.st[id]; save(); };
const listGet = (k, id) => P[k][id] || [];
const listToggle = (k, id, i, on) => { const a = new Set(listGet(k, id)); on ? a.add(i) : a.delete(i); P[k][id] = [...a]; save(); };
const sheetKey = c => 'fogli-' + c.toLowerCase().replace('-', '');
const sheetDone = c => { try { return JSON.parse(localStorage.getItem(sheetKey(c)) || '{}'); } catch (e) { return {}; } };
const setSheetDone = (c, n, on) => { const d = sheetDone(c); d[n] = on; try { localStorage.setItem(sheetKey(c), JSON.stringify(d)); } catch (e) {} };

/* ---------- helper ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tag = k => `<span class="tag" data-e="${esc(k || '')}">${esc(ename(k))}</span>`;
const pill = id => { const v = st(id); return v === 'c' ? '<span class="pill c">Capito</span>' : v === 'r' ? '<span class="pill r">Da rivedere</span>' : '<span class="pill f">Da fare</span>'; };
const study = () => S.filter(s => !isExam(s));
const examStats = k => {
  const ss = study().filter(s => s.e === k);
  const c = ss.filter(s => st(s.id) === 'c').length;
  const r = ss.filter(s => st(s.id) === 'r').length;
  const late = ss.filter(s => s.d < TODAY && st(s.id) !== 'c').length;
  return { n: ss.length, c, r, late, pct: ss.length ? Math.round(100 * c / ss.length) : 0 };
};
const relevant = s => { const e = examOf(s); return !e || e.d >= TODAY; };
const behind = () => study().filter(s => s.d < TODAY && st(s.id) !== 'c' && relevant(s))
  .sort((a, b) => ((examOf(a) || {}).d || '9').localeCompare((examOf(b) || {}).d || '9') || a.d.localeCompare(b.d));
const nextExams = () => D.exams.filter(e => e.d >= TODAY && e.k !== 'TP2').sort((a, b) => a.d.localeCompare(b.d));
const link = it => it.u
  ? `<a href="${esc(it.u)}"${it.u.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}>${esc(it.l)}</a>`
  : `<span>${esc(it.l)}</span>`;

/* ---------- viste ---------- */
function vOggi() {
  const today = S.filter(s => s.d === TODAY);
  const ne = nextExams();
  let h = `<div class="hello"><div class="eyebrow">Oggi</div><div class="date">${longDate(TODAY)}</div></div>`;
  if (ne.length) {
    const e = ne[0], x = examStats(e.k), n = daysTo(e.d);
    h += `<a class="card next-exam" data-e="${e.k}" href="#/esami" style="text-decoration:none;color:inherit">
      <div class="days"><b>${n}</b><span>${n === 1 ? 'giorno' : 'giorni'}</span></div>
      <div class="nm">Prossimo esame: ${esc(e.n)}</div>
      <div class="sub">${longDate(e.d)} · capito ${x.c} su ${x.n} sessioni</div>
      <div class="bar"><i style="width:${x.pct}%"></i></div></a>`;
  }
  const carry = behind();
  const exLeft = [], seenEx = new Set();
  for (const x of study().filter(x => x.d < TODAY && st(x.id) === 'c' && relevant(x))) {
    for (const sh of x.sheets || []) { const d = sheetDone(sh.c); for (const e of sh.ex) if (!d[e.n] && !seenEx.has(sh.c + ':' + e.n)) { seenEx.add(sh.c + ':' + e.n); exLeft.push({ s: x, sh, e }); } }
  }
  const leftToday = today.filter(s => !isExam(s) && st(s.id) !== 'c').length + carry.length + exLeft.length;
  if (carry.length) {
    h += `<h2>Da recuperare</h2><p class="muted" style="margin:-6px 0 12px;font-size:15px">Non le hai ancora segnate «Capito», quindi tornano qui ogni giorno finché non le chiudi. Parti da queste: in cima c'è l'esame più vicino.</p><div class="slots">`;
    for (const s of carry) h += slot(s, true);
    h += '</div>';
  }
  if (exLeft.length) {
    h += `<h2>Esercizi rimasti</h2><p class="muted" style="margin:-6px 0 12px;font-size:15px">Vengono da sessioni già chiuse, ma non li hai ancora spuntati. Restano qui finché non li sai rifare da solo.</p><div class="card"><ul class="items" style="margin:0">`;
    for (const { s, sh, e } of exLeft) {
      h += `<li><input class="ck" type="checkbox" data-act="ex" data-c="${esc(sh.c)}" data-n="${e.n}" aria-label="Lo so rifare">
        <span class="txt"><a href="${esc(sh.u)}#es${e.n}">${esc(sh.c)} · Esercizio ${e.n}: ${esc(e.t)}</a><span class="h">dalla sessione del ${shortDate(s.d)} · ${esc(e.v)}</span></span></li>`;
    }
    h += '</ul></div>';
  }
  if (today.length) {
    h += `<h2>${leftToday ? 'Le sessioni di oggi' : 'Oggi hai finito 🎉'}</h2><div class="slots">`;
    for (const s of today) h += slot(s);
    h += '</div>';
  } else {
    const nx = S.find(s => s.d > TODAY);
    h += `<div class="empty">Oggi non hai sessioni nuove in programma.${nx ? `<br>La prossima è ${longDate(nx.d).toLowerCase()}.` : ''}</div>`;
  }
  const r = study().filter(s => st(s.id) === 'r' && s.d >= TODAY);
  if (r.length) h += `<div class="calm">Hai anche <a href="#/rivedere">${r.length} ${r.length === 1 ? 'sessione' : 'sessioni'} da rivedere</a>.</div>`;
  const tomorrow = S.find(s => s.d > TODAY);
  if (tomorrow) {
    const d = tomorrow.d, list = S.filter(s => s.d === d);
    h += `<div class="later"><h3 class="muted">${daysTo(d) === 1 ? 'Domani' : longDate(d)}</h3>${list.map(mini).join('')}</div>`;
  }
  return h;
}
function slot(s, late) {
  if (isExam(s)) {
    return `<a class="card slot" data-e="${esc(s.e)}" href="#/s/${s.id}"><div class="when"><span class="fascia">${esc(s.f)}</span>${tag(s.e)}</div>
      <div class="ttl">${esc(s.title)}</div><p class="goal">${esc((examOf(s) || {}).f || '')}</p></a>`;
  }
  return `<a class="card slot${st(s.id) === 'c' ? ' done' : ''}" data-e="${esc(s.e || '')}" href="#/s/${s.id}">
    <div class="when"><span class="fascia">${late ? `<span class="late">Era per ${shortDate(s.d)}</span> · ` : esc(s.f)}${s.h ? `${late ? '' : ' · '}${s.h} ${s.h === 1 ? 'ora' : 'ore'}` : ''}</span><span class="row" style="margin:0;gap:8px">${tag(s.e)}${pill(s.id)}</span></div>
    <div class="ttl">${esc(s.title)}</div><p class="goal">${esc(s.obj)}</p></a>`;
}
function mini(s) {
  return `<a class="mini" data-e="${esc(s.e || '')}" href="#/s/${s.id}"><span class="mf">${shortDate(s.d)}</span><span class="mt">${esc(s.title)}</span>${tag(s.e)}</a>`;
}

function vSession(id) {
  const s = BYID[id];
  if (!s) return `<div class="empty">Sessione non trovata. <a href="#/">Torna a oggi</a></div>`;
  const i = S.indexOf(s), prev = S[i - 1], next = S[i + 1];
  let h = `<div class="crumbs"><a href="#/">← Oggi</a><a href="#/piano?d=${s.d}">Vedi nel piano</a></div>
    <div class="meta" data-e="${esc(s.e || '')}">${tag(s.e)}<span>${longDate(s.d)} · ${esc(s.f)}</span>${s.h ? `<span>${s.h} ${s.h === 1 ? 'ora' : 'ore'}</span>` : ''}<span>${esc(s.t)}</span></div>
    <h1>${esc(s.title)}</h1>`;
  if (!isExam(s) && s.d < TODAY && st(id) !== 'c' && relevant(s)) h += `<div class="calm" style="margin:0 0 4px">Questa sessione era per ${longDate(s.d).toLowerCase()}. Finché non la segni «Capito» te la ripropongo ogni giorno in «Oggi».</div>`;
  if (isExam(s)) {
    const e = examOf(s), n = daysTo(s.d);
    h += `<div class="goal-big" data-e="${esc(s.e)}"><b>${n >= 0 ? cap(inDays(n)) : 'Fatto'}</b>${esc(e ? e.f : '')}</div>
      <p>${esc(s.obj)}</p>`;
  } else {
    h += `<div class="goal-big" data-e="${esc(s.e || '')}"><b>Alla fine sai</b>${esc(s.obj)}</div>`;
    let n = 0;
    const lezDone = listGet('lez', id);
    if (s.lez && s.lez.length) {
      n++;
      const all = s.lez.every((_, k) => lezDone.includes(k));
      h += `<section class="step${all ? ' complete' : ''}"><div class="step-h"><span class="n">${n}</span><h2>Studia</h2></div>
        ${[s.disp, s.disp2].filter(Boolean).map((x, i) => `<a class="disp-card" data-e="${esc(s.e)}" href="${esc(x.u)}"><span class="dt">📗 ${i ? 'Poi la seconda dispensa' : 'Parti da qui: la dispensa'}</span><b>${esc(x.t)}</b><span class="dd">${s.e !== 'FA' ? `${esc(x.dd || x.cap)}. ${x.n} esercizi e domande con risposta` : `${x.dd ? esc(x.dd) : `Il manuale spiegato semplice (${esc(x.cap)}), con formule, crocette`} e ${x.n} esercizi svolti`}</span></a>`).join('')}
        <p class="hint">${!s.disp ? '' : s.e === 'FA' ? 'Se un punto non ti è chiaro, qui sotto trovi il paragrafo del manuale e gli altri materiali. ' : 'La dispensa basta per studiare. Qui sotto trovi le slide originali, se vuoi confrontare. '}Apri i materiali in quest'ordine. Spunta ognuno quando l'hai finito.</p><ul class="items">`;
      s.lez.forEach((it, k) => {
        const on = lezDone.includes(k);
        h += `<li class="${on ? 'is-done' : ''}"><input class="ck" type="checkbox" data-act="lez" data-k="${k}" ${on ? 'checked' : ''} aria-label="Fatto"><span class="ic">${it.i}</span>
          <span class="txt">${link(it)}${it.h ? `<span class="h">${esc(it.h)}</span>` : ''}</span></li>`;
      });
      h += '</ul>';
      const ex = examOf(s);
      if (ex && ex.man && s.lez.some(it => it.i === '📘')) h += `<a class="man-link" href="#/manuale/${esc(ex.k)}">📘 Tutti i capitoli del manuale, sessione per sessione →</a>`;
      h += '</section>';
    }
    if ((s.sheets && s.sheets.length) || (s.more && s.more.length)) {
      n++;
      const allEx = s.sheets.every(sh => { const d = sheetDone(sh.c); return sh.ex.every(e => d[e.n]); });
      h += `<section class="step${s.sheets.length && allEx ? ' complete' : ''}"><div class="step-h"><span class="n">${n}</span><h2>Esercitati</h2></div>`;
      if (s.sheets.length) h += `<p class="hint">Fai gli esercizi su carta. Apri la soluzione solo dopo averci provato davvero. Spunta un esercizio quando sai rifarlo da solo.</p>`;
      for (const sh of s.sheets) {
        const d = sheetDone(sh.c);
        h += `<div class="sheet-box" data-e="${sh.c.slice(0, 2)}"><div class="sh"><b>${esc(sh.c)} · ${esc(sh.t)}</b><a class="btn" href="${esc(sh.u)}">Apri il foglio</a></div><ul class="items">`;
        for (const e of sh.ex) {
          const on = !!d[e.n];
          h += `<li class="${on ? 'is-done' : ''}"><input class="ck" type="checkbox" data-act="ex" data-c="${esc(sh.c)}" data-n="${e.n}" ${on ? 'checked' : ''} aria-label="Lo so rifare">
            <span class="txt"><a href="${esc(sh.u)}#es${e.n}">Esercizio ${e.n}: ${esc(e.t)}</a></span><span class="lvl">${esc(e.v)}</span></li>`;
        }
        h += '</ul></div>';
      }
      if (s.more.length) {
        if (s.sheets.length) h += `<div class="more-h">Se vuoi fare di più</div>`;
        h += `<ul class="items">${s.more.map(it => `<li><span class="ic">${it.i}</span><span class="txt">${link(it)}${it.h ? `<span class="h">${esc(it.h)}</span>` : ''}</span></li>`).join('')}</ul>`;
      }
      h += '</section>';
    }
    if (s.ver && s.ver.length) {
      n++;
      const vd = listGet('ver', id), all = s.ver.every((_, k) => vd.includes(k));
      h += `<section class="step${all ? ' complete' : ''}"><div class="step-h"><span class="n">${n}</span><h2>Verifica, senza appunti</h2></div>
        <p class="hint">Chiudi tutto e prova. Spunta solo quello che ti riesce davvero.</p><ul class="items">`;
      s.ver.forEach((v, k) => {
        const on = vd.includes(k);
        h += `<li class="${on ? 'is-done' : ''}"><input class="ck" type="checkbox" data-act="ver" data-k="${k}" ${on ? 'checked' : ''} aria-label="Fatto"><span class="txt">${esc(v)}</span></li>`;
      });
      h += '</ul></section>';
    }
    n++;
    h += `<section class="step"><div class="step-h"><span class="n">${n}</span><h2>Cosa non mi è chiaro</h2></div>
      <div class="notes"><textarea id="note" rows="4" placeholder="Scrivi qui i dubbi: domande da fare, passaggi che non tornano…">${esc(P.note[id] || '')}</textarea></div></section>`;
    const cur = st(id), vd = listGet('ver', id), allVer = s.ver.length && s.ver.every((_, k) => vd.includes(k));
    h += `<div class="verdict"><p>Com'è andata?</p><div class="row">
      <button class="btn ${cur === 'c' ? 'sel-c' : ''}" data-act="st" data-v="c" type="button">✓ Capito</button>
      <button class="btn ${cur === 'r' ? 'sel-r' : ''}" data-act="st" data-v="r" type="button">↻ Da rivedere</button></div>
      ${allVer && !cur ? '<div class="sugg">Hai superato la verifica: puoi segnare «Capito».</div>' : ''}
      ${cur ? '<div class="muted" style="font-size:13.5px;margin-top:8px">Premi di nuovo per tornare a «Da fare».</div>' : ''}</div>`;
  }
  h += `<nav class="pager">${prev ? `<a href="#/s/${prev.id}"><small>← Precedente</small>${esc(prev.title)}</a>` : ''}${next ? `<a class="r" href="#/s/${next.id}"><small>Successiva →</small>${esc(next.title)}</a>` : ''}</nav>`;
  return h;
}

let filt = { e: '', hide: false };
function vPiano(q) {
  const chips = ['', ...D.exams.filter(e => e.k !== 'TP2').map(e => e.k)];
  let h = `<h1>Piano</h1><div class="filters">${chips.map(k => `<button class="chip${filt.e === k ? ' on' : ''}" ${k ? `data-e="${k}"` : ''} data-act="filt" data-k="${k}" type="button">${k ? esc(ename(k)) : 'Tutti'}</button>`).join('')}</div>
    <label class="toggle"><input type="checkbox" data-act="hide" ${filt.hide ? 'checked' : ''}> Nascondi quelle già capite</label>`;
  const list = S.filter(s => (!filt.e || s.e === filt.e || (filt.e === 'TP' && s.e === 'TP2')) && !(filt.hide && st(s.id) === 'c'));
  const weeks = new Map();
  for (const s of list) {
    const dt = pd(s.d); dt.setDate(dt.getDate() - (dt.getDay() + 6) % 7);
    const wk = iso(dt);
    if (!weeks.has(wk)) weeks.set(wk, new Map());
    const days = weeks.get(wk);
    if (!days.has(s.d)) days.set(s.d, []);
    days.get(s.d).push(s);
  }
  for (const [wk, days] of weeks) {
    const end = pd(wk); end.setDate(end.getDate() + 6);
    h += `<section class="week"><h3>Settimana ${shortDate(wk)} – ${shortDate(iso(end))}</h3>`;
    for (const [d, ss] of days) {
      const dt = pd(d);
      h += `<div class="day${d === TODAY ? ' today' : ''}" id="d-${d}"><div class="dd"><b>${dt.getDate()}</b>${F_WD.format(dt)}${d === TODAY ? ' · oggi' : ''}</div><div>`;
      for (const s of ss) {
        h += `<a class="srow st-${st(s.id) || 'f'}${isExam(s) ? ' exam' : ''}${!isExam(s) && s.d < TODAY && st(s.id) !== 'c' && relevant(s) ? ' late' : ''}" data-e="${esc(s.e || '')}" href="#/s/${s.id}"><span class="dot"></span><span class="f">${esc(s.f)}</span><span class="t">${esc(s.title)}</span></a>`;
      }
      h += '</div></div>';
    }
    h += '</section>';
  }
  if (!list.length) h += '<div class="empty">Nessuna sessione con questi filtri.</div>';
  return h;
}

function vEsami() {
  let h = `<h1>Esami</h1><p class="muted" style="margin-top:-6px">La barra si riempie con le sessioni che segni «Capito».</p><div class="exams">`;
  for (const e of D.exams.slice().sort((a, b) => a.d.localeCompare(b.d))) {
    const n = daysTo(e.d), x = examStats(e.k), past = n < 0;
    h += `<div class="card exam-card${past ? ' past' : ''}" data-e="${e.k}"><div class="hd"><div><div class="pr">${esc(e.pr)}</div><div class="nm">${esc(e.n)}</div><div class="when">${longDate(e.d)}</div></div>
      <div class="cd">${past ? '<span>passato</span>' : `<b>${n}</b><span>${n === 1 ? 'giorno' : 'giorni'}</span>`}</div></div>
      <p class="fmt">${esc(e.f)}</p>`;
    if (x.n) {
      h += `<div class="bar"><i style="width:${x.pct}%"></i></div><div class="stats"><span><b>${x.c}</b> su ${x.n} capite</span>${x.r ? `<span><b>${x.r}</b> da rivedere</span>` : ''}${x.late && !past ? `<span><b>${x.late}</b> da recuperare</span>` : ''}</div>
        <div class="row"><button class="btn" data-act="goplan" data-k="${e.k}" type="button">Vedi le sessioni</button>${e.man ? `<a class="btn" href="#/manuale/${e.k}">📘 Capitoli del manuale</a>` : ''}</div>`;
    }
    h += '</div>';
  }
  return h + '</div>';
}

function vManuale(k) {
  const e = EX[k];
  if (!e || !e.man) return `<div class="empty">Niente mappa del manuale per questo esame. <a href="#/esami">Torna agli esami</a></div>`;
  let h = `<div class="crumbs"><a href="#/esami">← Esami</a></div><h1>${esc(e.n)}: cosa studiare sul manuale</h1>
    <p class="muted" style="margin-top:-6px">${esc(e.manbook)}. I capitoli sono quelli dello «Schema d'uso del manuale» del docente, nell'ordine in cui li trovi nel piano. Quello che non è in elenco non lo studi.</p>
    <ol class="man-list">`;
  for (const [part, chap, id] of e.man) {
    const s = BYID[id], done = st(id) === 'c';
    h += `<li class="${done ? 'is-done' : ''}" data-e="${esc(k)}"><a href="#/s/${id}"><span class="mw">${s ? shortDate(s.d) : ''}${done ? ' · ✓' : ''}</span>
      <span class="mc"><b>${esc(chap)}</b><span class="mp">${esc(part)}</span></span></a></li>`;
  }
  h += `</ol><p class="hint">Tocca una riga per aprire la sessione: lì trovi i paragrafi da saltare e le correzioni del docente.</p>`;
  return h;
}

function vFogli() {
  let h = `<h1>Esercizi svolti</h1><p class="muted" style="margin-top:-6px">Esercizi con la soluzione spiegata passo per passo, da quelli base a quelli da esame. Le sessioni ti dicono quali fare; qui li trovi tutti.</p>`;
  for (const [pre, nm] of [['MF', 'Matematica finanziaria'], ['ST', 'Statistica'], ['FA', 'Finanza aziendale: dispense con esercizi'], ['TP', 'Tecnica professionale: dispense con casi e domande']]) {
    h += `<h2>${nm}</h2><div class="sheets">`;
    for (const sh of D.sheets.filter(x => x.c.startsWith(pre))) {
      const k = Object.values(sheetDone(sh.c)).filter(Boolean).length, pct = Math.round(100 * k / sh.n);
      h += `<a class="card sheet-card" data-e="${pre}" href="${esc(sh.u)}"><span class="code">${esc(sh.c)}</span><span class="mid"><b>${esc(sh.t)}</b><span class="bar"><i style="width:${pct}%"></i></span></span><span class="cnt">${k} / ${sh.n}</span></a>`;
    }
    h += '</div>';
  }
  return h;
}

function vRivedere() {
  const r = study().filter(s => st(s.id) === 'r');
  let h = `<div class="crumbs"><a href="#/">← Oggi</a></div><h1>Da rivedere</h1>
    <p class="muted" style="margin-top:-6px">Per ognuna: rileggi le tue note, rifai la verifica senza appunti e, se ora va, segna «Capito». Se qualcosa non torna ancora, scrivi la domanda precisa da chiarire.</p>`;
  h += r.length ? `<div class="card">${r.map(mini).join('')}</div>` : '<div class="empty">Niente da rivedere. 👌</div>';
  return h;
}

/* ---------- sincronizzazione ---------- */
const SY = window.StudioSync;
const SY_ERR = {
  auth: 'Il codice non è più valido: è scaduto o è stato cancellato. Creane uno nuovo e incollalo qui.',
  access: 'Il codice non può aprire l\'archivio dei progressi. Controlla di aver scelto «studio-progressi» e il permesso «Contents: Read and write».',
  data: 'L\'archivio dei progressi non si legge. I progressi restano salvati qui: chiedi a Claude di controllarlo.',
  offline: 'Ora non riesco a collegarmi. I progressi restano salvati qui e partono da soli appena torna la connessione.'
};
const NEWTOK = 'https://github.com/settings/personal-access-tokens/new?name=Studio&description=Sincronizza+i+progressi+del+sito+di+studio&target_name=vittolu&expires_in=90&contents=write';
function syncLine() {
  const s = SY.state();
  if (s === 'off') return 'Dispositivo non collegato: i progressi restano solo qui. Collegalo';
  if (s === 'ok') return `✓ Progressi sincronizzati alle ${new Date(SY.at()).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}`;
  if (s === 'wait') return 'Sincronizzo…';
  return s === 'offline' ? 'Non connesso: i progressi sono salvati qui e partiranno da soli' : '⚠️ Sincronizzazione ferma: vedi cosa fare';
}
function vCollega() {
  const s = SY.state();
  let h = `<div class="crumbs"><a href="#/">← Oggi</a></div><h1>Sincronizzazione</h1>`;
  if (SY_ERR[s]) h += `<div class="calm" role="alert">${SY_ERR[s]}</div>`;
  if (SY.on() && s !== 'auth' && s !== 'access') {
    return h + `<p>${s === 'ok' ? 'Questo dispositivo è collegato. Quello che segni qui compare anche sugli altri, e viceversa.' : esc(syncLine())}</p>
      <section class="step"><div class="step-h"><h2>Collega un altro dispositivo</h2></div>
        <p class="hint">Copia il link, mandalo solo a te stesso e aprilo sull'altro dispositivo. Chi ha quel link può leggere e cambiare i tuoi progressi: dopo l'uso cancella il messaggio.</p>
        <div class="row"><button class="btn" data-act="sy-link" type="button">Copia il link</button><span id="sy-msg" class="muted" role="status"></span></div>
        <textarea id="sy-out" rows="3" readonly hidden aria-label="Link per l'altro dispositivo"></textarea></section>
      <div class="row"><button class="btn" data-act="sy-off" type="button">Scollega questo dispositivo</button></div>`;
  }
  return h + `<p>I progressi fatti qui si uniscono a quelli già salvati: non si perde niente.</p>
    <section class="step"><div class="step-h"><h2>Hai già collegato un altro dispositivo?</h2></div>
      <p class="hint">Su quello apri questa stessa pagina, premi «Copia il link» e apri il link qui.</p></section>
    <section class="step"><div class="step-h"><h2>È il primo?</h2></div>
      <ol><li>Apri <a href="${NEWTOK}" target="_blank" rel="noopener">questa pagina di GitHub</a>: è già quasi tutta compilata.</li>
      <li>In «Repository access» scegli «Only select repositories» e poi <b>studio-progressi</b>.</li>
      <li>Premi «Generate token» e copia il codice che inizia con <b>github_pat_</b>.</li>
      <li>Incollalo qui.</li></ol>
      <div class="notes"><textarea id="sy-code" rows="3" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="github_pat_…" aria-label="Codice"></textarea></div>
      <div class="row"><button class="btn" data-act="sy-on" type="button">Collega</button><span id="sy-msg" class="muted" role="status"></span></div></section>`;
}

/* ---------- router ---------- */
function render() {
  // Link «collega un altro dispositivo»: prendi il codice e toglilo subito dall'indirizzo.
  const lk = location.hash.match(/^#\/collega\/(.+)/);
  if (lk) { history.replaceState(null, '', location.pathname + location.search + '#/collega'); SY.connect(lk[1]); }
  refreshToday();
  load();
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, qs] = raw.split('?');
  const q = new URLSearchParams(qs || '');
  const seg = path.split('/');
  let tab = 'oggi', html;
  if (seg[0] === 's') { html = vSession(Number(seg[1])); tab = ''; }
  else if (seg[0] === 'piano') { html = vPiano(q); tab = 'piano'; }
  else if (seg[0] === 'esami') { html = vEsami(); tab = 'esami'; }
  else if (seg[0] === 'fogli') { html = vFogli(); tab = 'fogli'; }
  else if (seg[0] === 'rivedere') { html = vRivedere(); tab = ''; }
  else if (seg[0] === 'manuale') { html = vManuale(seg[1]); tab = 'esami'; }
  else if (seg[0] === 'collega') { html = vCollega(); tab = ''; }
  else html = vOggi();
  if (FAKE) html = `<div class="calm fake">Stai guardando il sito come se oggi fosse <b>${longDate(FAKE).toLowerCase()}</b> (data simulata nell'indirizzo). <a href="${location.pathname}${location.hash}">Torna alla data vera</a></div>` + html;
  app.innerHTML = html;
  document.querySelectorAll('.tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === tab));
  return { seg, q };
}
function go(scroll) {
  const { seg, q } = render();
  if (seg[0] === 'piano') {
    const el = document.getElementById('d-' + (q.get('d') || TODAY)) || [...document.querySelectorAll('.day')].find(x => x.id.slice(2) >= TODAY);
    if (el && scroll) el.scrollIntoView({ block: 'center' });
    else if (scroll) window.scrollTo(0, 0);
  } else if (scroll) window.scrollTo(0, 0);
}
const curId = () => { const m = location.hash.match(/^#\/s\/(\d+)/); return m ? Number(m[1]) : null; };
function rerenderKeep() { const y = window.scrollY; render(); window.scrollTo(0, y); }

app.addEventListener('change', ev => {
  const t = ev.target, act = t.dataset.act, id = curId();
  if (act === 'lez' || act === 'ver') { listToggle(act, id, Number(t.dataset.k), t.checked); rerenderKeep(); }
  else if (act === 'ex') { setSheetDone(t.dataset.c, t.dataset.n, t.checked); rerenderKeep(); }
  else if (act === 'hide') { filt.hide = t.checked; rerenderKeep(); }
});
app.addEventListener('click', ev => {
  const b = ev.target.closest('[data-act]');
  if (!b || b.tagName === 'INPUT') return;
  const act = b.dataset.act;
  if (act === 'st') { const id = curId(); setSt(id, st(id) === b.dataset.v ? '' : b.dataset.v); rerenderKeep(); }
  else if (act === 'filt') { filt.e = b.dataset.k; rerenderKeep(); }
  else if (act === 'sy-on') { if (!/github_pat_/.test(document.getElementById('sy-code').value)) document.getElementById('sy-msg').textContent = 'Il codice deve iniziare con github_pat_'; else SY.connect(document.getElementById('sy-code').value); }
  else if (act === 'sy-off') SY.disconnect();
  else if (act === 'sy-link') {
    const m = document.getElementById('sy-msg'), o = document.getElementById('sy-out');
    navigator.clipboard.writeText(SY.link()).then(() => { m.textContent = 'Copiato! Aprilo sull\'altro dispositivo.'; }, () => { o.hidden = false; o.value = SY.link(); o.select(); m.textContent = 'Copia il testo qui sotto.'; });
  }
  else if (act === 'goplan') { filt.e = b.dataset.k; location.hash = '#/piano'; }
});
let tmr = 0, pend = null;
const flushNote = () => { if (!pend) return; clearTimeout(tmr); const { id, v } = pend; pend = null; load(); if (v.trim()) P.note[id] = v; else delete P.note[id]; save(); };
app.addEventListener('input', ev => {
  if (ev.target.id !== 'note') return;
  pend = { id: curId(), v: ev.target.value };
  clearTimeout(tmr);
  tmr = setTimeout(flushNote, 300);
});
// Arrivano progressi da un altro dispositivo: aggiorna la pagina senza disturbare chi sta scrivendo.
const syncUi = () => { document.getElementById('sy-line').textContent = syncLine(); };
function refresh() {
  const n = document.activeElement;
  if (n && n.id === 'note') {
    load();
    const v = P.note[curId()] || '';
    if (!pend && n.value.trim() !== v.trim()) { const p = n.selectionStart; n.value = v; n.setSelectionRange(p, p); }
  } else rerenderKeep();
}
window.addEventListener('studio-sync-before', flushNote);
window.addEventListener('studio-sync', refresh);
window.addEventListener('studio-sync-state', ev => { syncUi(); if (ev.detail.changed && /^#\/collega/.test(location.hash)) rerenderKeep(); });
window.addEventListener('hashchange', () => go(true));
// Scheda rimasta aperta: quando ci torni o passa la mezzanotte, si aggiorna al giorno nuovo.
const dayCheck = () => { if (refreshToday()) rerenderKeep(); };
document.addEventListener('visibilitychange', () => { if (!document.hidden) dayCheck(); });
window.addEventListener('focus', dayCheck);
setInterval(dayCheck, 60e3);
window.addEventListener('pageshow', e => { if (e.persisted) rerenderKeep(); });
window.addEventListener('storage', ev => { if (ev.key === 'studio-sync') return; refresh(); });
go(false);
syncUi();
if (location.hash.startsWith('#/piano')) go(true);

/* ---------- backup ---------- */
const msg = document.getElementById('bk-msg');
const keys = () => Object.keys(localStorage).filter(k => k === KEY || k.startsWith('fogli-'));
const b64e = s => btoa(unescape(encodeURIComponent(s)));
const b64d = s => decodeURIComponent(escape(atob(s)));
document.getElementById('bk-copy').addEventListener('click', async () => {
  const obj = {}; keys().forEach(k => obj[k] = localStorage.getItem(k));
  const txt = 'STUDIO1:' + b64e(JSON.stringify(obj));
  const ta = document.getElementById('bk-text');
  try { await navigator.clipboard.writeText(txt); msg.textContent = 'Copiato! Ora incollalo dove vuoi e aprilo sull\'altro PC.'; }
  catch (e) { ta.value = txt; ta.select(); msg.textContent = 'Seleziona il testo qui sotto e copialo (Cmd/Ctrl + C).'; }
});
let armed = false;
document.getElementById('bk-load').addEventListener('click', ev => {
  const txt = document.getElementById('bk-text').value.trim();
  let obj;
  try { if (!txt.startsWith('STUDIO1:')) throw 0; obj = JSON.parse(b64d(txt.slice(8))); } catch (e) { msg.textContent = 'Il testo non sembra giusto: copialo di nuovo per intero.'; return; }
  if (SY.on()) {   // con la sincronizzazione attiva si aggiunge, non si sostituisce
    SY.add(obj); document.getElementById('bk-text').value = ''; msg.textContent = 'Progressi aggiunti.'; rerenderKeep(); return;
  }
  if (!armed) { armed = true; ev.target.textContent = 'Sicuro? Premi di nuovo per sostituire'; return; }
  keys().forEach(k => localStorage.removeItem(k));
  Object.entries(obj).forEach(([k, v]) => { if (k === KEY || k.startsWith('fogli-')) localStorage.setItem(k, v); });
  armed = false; ev.target.textContent = 'Carica';
  document.getElementById('bk-text').value = '';
  msg.textContent = 'Progressi caricati.';
  rerenderKeep();
});
})();
