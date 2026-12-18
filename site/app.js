import { DATA } from './data.js';
import { createScene, LINK_COLORS, EVENT_COLORS } from './scene.js';
import { makeTimeline } from './timeline.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const app = $('#app');
const T = new Map(DATA.titles.map(t => [t.id, t])), C = new Map(DATA.characters.map(c => [c.id, c])), Uv = new Map(DATA.universes.map(u => [u.id, u])), Tm = new Map(DATA.teams.map(t => [t.id, t])), Ev = new Map(DATA.events.map(e => [e.id, e]));
const D = DATA.doomsday || {};
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const money = (n) => !Number.isFinite(+n) || n === null ? '—' : n >= 1e9 ? '$' + (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? '$' + Math.round(n / 1e6) + 'M' : '$' + Math.round(n / 1e3) + 'K';
const fmtDate = (d) => { if (!d) return '—'; const [y, m, dd] = d.split('-').map(Number); return `${MONTHS[(m || 1) - 1][0]}${MONTHS[(m || 1) - 1].slice(1).toLowerCase()} ${dd || 1}, ${y}`; };
const fmtYear = (y) => !Number.isFinite(+y) ? '—' : y < 0 ? `${Math.abs(Math.round(y))} BC` : String(Math.floor(y));
const inDoom = (c) => c.doomsday && (!state.shield || c.doomsday.announced);
const hid = (c) => c.spoiler && state.shield;
const SAFE_WORLDS = new Set(['earth-616', 'earth-828', 'earth-10005', 'tva']);
const cap = (s) => s ? s.charAt(0).toUpperCase() + s.slice(1) : '';

// reverse indexes
const charsByTitle = new Map();
DATA.characters.forEach(c => (c.titles || []).forEach(t => (charsByTitle.get(t) || charsByTitle.set(t, []).get(t)).push(c)));
charsByTitle.forEach(a => a.sort((x, y) => (y.importance || 0) - (x.importance || 0)));
const leadsFrom = new Map();
DATA.titles.forEach(t => (t.leads_to || []).forEach(x => (leadsFrom.get(x) || leadsFrom.set(x, []).get(x)).push(t.id)));
const inbound = new Map();
DATA.characters.forEach(c => (c.links || []).forEach(l => (inbound.get(l.to) || inbound.set(l.to, []).get(l.to)).push({ to: c.id, type: l.type, note: l.note, inbound: true })));

const state = { mode: 'loom', dview: 'file', shield: false, cur: 'release', relMin: 2000, relMax: 2027, value: 2027, playing: false, history: [], current: null, storyMin: 1940, storyMax: 2027 };
state.relMin = Math.floor(Math.min(...DATA.titles.map(t => +String(t.release_date || '2008').slice(0, 4))));
state.value = state.relMax;

let scene;
try { scene = createScene($('#gl'), DATA, { onSelect: (kind, id) => kind ? open(kind, id, { fromScene: true }) : closeDetail() }); }
catch (err) { console.error(err); $('#boot p').textContent = '3D view unavailable on this device — use the Films, Catch-up and Doomsday tabs.'; }
const uColor = (id) => Uv.get(id)?._style?.color || '#9fb3ad';

// ---------- chips
const NAME_N = new Map(); DATA.characters.forEach(c => NAME_N.set(c.name, (NAME_N.get(c.name) || 0) + 1));
const chip = (kind, id, extra = '') => {
  if (kind === 'title') { const t = T.get(id); if (!t) return ''; return `<button class="chip t" data-open="title:${esc(id)}" style="--c:${uColor(t.universes?.[0])}">${esc(t.title)} <small>${String(t.release_date || '').slice(0, 4)}</small></button>`; }
  if (kind === 'character') { const c = C.get(id); if (!c || hid(c)) return ''; return `<button class="chip" data-open="character:${esc(id)}" style="--c:${uColor(c.home_universe)}">${esc(c.name)}${NAME_N.get(c.name) > 1 && (c.real_name && c.real_name !== c.name || c.actor) ? ` <small>${esc(c.real_name && c.real_name !== c.name ? c.real_name : c.actor)}</small>` : ''}${extra ? ` <small>${esc(extra)}</small>` : ''}</button>`; }
  if (kind === 'universe') { const u = Uv.get(id); if (!u || (u.spoiler && state.shield)) return ''; return `<button class="chip" data-open="universe:${esc(id)}" style="--c:${uColor(id)}">${esc(u.name)}${u.designation && u.designation !== u.name ? ` <small>${esc(u.designation)}</small>` : ''}</button>`; }
  if (kind === 'team') { const t = Tm.get(id); if (!t) return ''; return `<button class="chip" data-open="team:${esc(id)}">${esc(t.name)}</button>`; }
  if (kind === 'event') { const e = Ev.get(id); if (!e || (e.spoiler && state.shield)) return ''; return `<button class="chip t" data-open="event:${esc(id)}" style="--c:${EVENT_COLORS[e.type] || '#fff'}">${esc(e.name)}</button>`; }
  return '';
};
const chipList = (kind, ids, max = 18) => { const u = [...new Set(ids)].filter(Boolean); const head = u.slice(0, max).map(i => chip(kind, i)).join(''); const rest = u.slice(max); return `<div class="chips">${head}${rest.length ? `<button class="chip more" data-more>+${rest.length} more</button><span hidden>${rest.map(i => chip(kind, i)).join('')}</span>` : ''}</div>`; };
const sec = (h, body) => body ? `<h3 class="d-h">${h}</h3>${body}` : '';
const statusPill = (s) => { if (!s) return ''; const k = /dead|deceas|killed|destroy|erased|pruned/i.test(s) ? 'dead' : /alive|active|intact/i.test(s) ? 'alive' : 'warn'; return `<span class="pill ${k}">${esc(s)}</span>`; };
const pips = (n) => `<span class="pips" aria-label="${n} of 3">${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;
const locked = (what) => `<div class="locked"><svg viewBox="0 0 24 24"><path d="M12 2 4 6v6c0 5 3.4 8.6 8 10 4.6-1.4 8-5 8-10V6l-8-4Z"/></svg><span>${what} hidden by the spoiler shield.</span><button class="btn ghost sm" data-unshield>Lower shield</button></div>`;

// ---------- detail renderers
function renderTitle(t) {
  const u = t.universes?.[0]; const isDoom = t.id === 'avengers-doomsday';
  const cast = (charsByTitle.get(t.id) || []).filter(c => !isDoom || inDoom(c)).map(c => c.id);
  const evs = DATA.events.filter(e => e.title === t.id && (!e.spoiler || !state.shield));
  const prev = leadsFrom.get(t.id) || [];
  const kicker = [t.franchise === 'mcu' ? (t.phase ? `Phase ${t.phase}` : 'MCU') : cap(t.franchise || 'Legacy') + ' legacy', t.saga ? `${t.saga} Saga` : null, cap(t.kind)].filter(Boolean).join(' · ');
  return `<div class="d-kicker" style="--c:${uColor(u)}">${esc(kicker)}</div>
  <h2 class="d-title">${esc(t.title)}</h2>
  <p class="d-sub">Released ${fmtDate(t.release_date)} · set in ${fmtYear(t.in_universe_year)}${t.in_universe_note ? ` <span title="${esc(t.in_universe_note)}">(${esc(t.in_universe_note)})</span>` : ''}</p>
  <div class="stats">
    <div class="stat"><b>${t.runtime_min ? t.runtime_min + 'm' : t.episodes ? t.episodes + ' ep' : '—'}</b><span>${t.runtime_min ? 'Runtime' : 'Episodes'}</span></div>
    <div class="stat"><b>${money(t.box_office_usd)}</b><span>${isDoom ? 'Gross so far' : 'Worldwide'}</span></div>
    <div class="stat"><b>${t.rt_critics != null ? t.rt_critics + '%' : '—'}</b><span>Critics</span></div>
    <div class="stat"><b>${t.rt_audience != null ? t.rt_audience + '%' : '—'}</b><span>Audience</span></div>
  </div>
  ${t.logline ? `<p class="d-lede">${esc(t.logline)}</p>` : ''}
  ${t.summary ? `<p class="d-p">${esc(t.summary)}</p>` : ''}
  <p class="d-p"><b>${t.kind === 'film' ? 'Directed by' : 'Led by'}</b> ${esc(t.director || '—')}${t.budget_usd ? ` · budget ${money(t.budget_usd)}` : ''}</p>
  <div class="actions"><button class="btn primary sm" data-map="title:${esc(t.id)}">Show on the Loom</button>${isDoom ? '<button class="btn ghost sm" data-go="doomsday">Open Doomsday file</button><button class="btn ghost sm" data-dview="timeline">Timeline</button>' : ''}</div>
  ${t.doomsday_relevance != null && !isDoom ? sec('Doomsday homework', `<p class="d-p" style="margin:0">${pips(+t.doomsday_relevance)} &nbsp;${esc(t.doomsday_why || (t.doomsday_relevance >= 2 ? 'Feeds directly into Doomsday.' : 'Background only.'))}</p>`) : ''}
  ${sec('Where it happens', chipList('universe', t.universes || []))}
  ${t.multiverse_role ? sec('Multiverse role', `<p class="d-p" style="margin:0">${esc(t.multiverse_role)}</p>`) : ''}
  ${t.key_events?.length ? sec('What it changed', `<ul class="bul">${t.key_events.map(k => `<li>${esc(k)}</li>`).join('')}</ul>`) : ''}
  ${evs.length ? sec('Nexus events', chipList('event', evs.map(e => e.id))) : ''}
  ${t.post_credits ? sec('After the credits', `<p class="d-p" style="margin:0">${esc(t.post_credits)}</p>`) : ''}
  ${prev.length ? sec('Set up by', chipList('title', prev)) : ''}
  ${t.leads_to?.length ? sec('Leads to', chipList('title', t.leads_to)) : ''}
  ${cast.length ? sec(`Who is in it · ${cast.length}`, chipList('character', cast, 16)) : ''}`;
}
function linkRows(links) {
  return `<div class="links">${links.map(l => { const o = C.get(l.to); if (!o || hid(o)) return ''; return `<button class="link-row" data-open="character:${esc(o.id)}" style="--c:${LINK_COLORS[l.type] || '#9fb3ad'}"><span class="lt">${esc(l.type || 'link')}</span><span><b>${esc(o.name)}</b><span>${esc(l.note || '')}</span></span></button>`; }).join('')}</div>`;
}
function renderCharacter(c) {
  const out = new Set((c.links || []).map(l => l.to)); const extra = (inbound.get(c.id) || []).filter(l => !out.has(l.to)); const seen = new Set();
  const inb = extra.filter(l => !seen.has(l.to) && seen.add(l.to)).slice(0, 8);
  const dd = inDoom(c) ? c.doomsday : null; const titles = (c.titles || []).filter(i => i !== 'avengers-doomsday' || dd).map(i => T.get(i)).filter(Boolean).sort((a, b) => (a.release_date || '').localeCompare(b.release_date || '')).map(t => t.id);
  const doom = dd ? (state.shield
    ? `<p class="d-p" style="margin:0">Confirmed in the film${dd.screen_time ? ` · ${esc(dd.screen_time)} role` : ''}.</p>${locked('Their Doomsday story and fate are')}`
    : `<p class="d-p" style="margin:0">${esc(dd.role_in_doomsday || '')}</p><p class="d-p">${statusPill(dd.fate)} ${esc(dd.fate_note || '')}</p>${dd.new_links?.length ? linkRows(dd.new_links) : ''}`) : '';
  if (hid(c)) return `<div class="d-kicker">Character</div><h2 class="d-title">Classified</h2>${locked('This character is')}`;
  return `<div class="d-kicker" style="--c:${uColor(c.home_universe)}">${esc(cap(c.category || 'character'))} · ${esc(Uv.get(c.home_universe)?.designation || Uv.get(c.home_universe)?.name || '')}</div>
  <h2 class="d-title">${esc(c.name)}</h2>
  <p class="d-sub">${c.real_name && c.real_name !== c.name ? esc(c.real_name) + ' · ' : ''}played by ${esc(c.actor || '—')}</p>
  <div class="stats">
    <div class="stat"><b>${titles.length}</b><span>Appearances</span></div>
    <div class="stat"><b>${(c.links || []).length + inb.length}</b><span>Links</span></div>
    <div class="stat"><b>${esc(c.species || '—')}</b><span>Species</span></div>
  </div>
  ${c.bio ? `<p class="d-lede">${esc(c.bio)}</p>` : ''}
  <div class="actions"><button class="btn primary sm" data-trace="${esc(c.id)}">Trace worldline</button><button class="btn ghost sm" data-web="${esc(c.id)}">See connections</button></div>
  ${sec('Before Doomsday', `<p class="d-p" style="margin:0">${statusPill(c.status_pre_doomsday)} ${esc(c.status_note || '')}</p>`)}
  ${dd ? sec('In Avengers: Doomsday', doom) : ''}
  ${c.powers?.length ? sec('Powers', `<p class="d-p" style="margin:0">${c.powers.map(esc).join(' · ')}</p>`) : ''}
  ${c.teams?.length ? sec('Teams', chipList('team', c.teams)) : ''}
  ${c.links?.length ? sec('Linked to', linkRows(c.links)) : ''}
  ${inb.length ? sec('Also tied to', linkRows(inb)) : ''}
  ${c.universe_crossings?.length ? sec('Crossed into', `<div class="links">${c.universe_crossings.filter(x => !state.shield || (x.title !== 'avengers-doomsday' && !Uv.get(x.to)?.spoiler)).map(x => `<button class="link-row" data-open="universe:${esc(x.to)}" style="--c:${uColor(x.to)}"><span class="lt">Jump</span><span><b>${esc(Uv.get(x.to)?.name || x.to)}</b><span>${esc(x.note || '')}${x.title && T.get(x.title) ? ' · ' + esc(T.get(x.title).title) : ''}</span></span></button>`).join('')}</div>`) : ''}
  ${titles.length ? sec('Appears in', chipList('title', titles, 14)) : ''}`;
}
function renderUniverse(u) {
  const ts = DATA.titles.filter(t => (t.universes || []).includes(u.id)).sort((a, b) => (a.release_date || '').localeCompare(b.release_date || '')).map(t => t.id);
  const res = [...new Set([...(u.notable_residents || []), ...DATA.characters.filter(c => c.home_universe === u.id && !hid(c)).sort((a, b) => (b.importance || 0) - (a.importance || 0)).map(c => c.id)])];
  const evs = DATA.events.filter(e => (e.from_universe === u.id || e.to_universe === u.id) && (!e.spoiler || !state.shield)).map(e => e.id);
  const df = (D.universes_in_film || []).find(x => x.id === u.id);
  if (u.spoiler && state.shield) return `<div class="d-kicker">Universe</div><h2 class="d-title">Classified</h2>${locked('This world is')}`;
  return `<div class="d-kicker" style="--c:${uColor(u.id)}">${esc(cap((u.kind || 'universe').replace('-', ' ')))}${u.signature ? ' · ' + esc(u.signature) : ''}</div>
  <h2 class="d-title">${esc(u.name)}</h2>
  <p class="d-sub">${esc(u.designation || '')}${u._parent ? ` · branches from ${esc(u._parent.name)}${u.branch_year ? ' in ' + fmtYear(u.branch_year) : ''}` : ''}</p>
  ${u.description ? `<p class="d-lede">${esc(u.description)}</p>` : ''}
  <div class="actions"><button class="btn primary sm" data-map="universe:${esc(u.id)}">Show on the Loom</button></div>
  ${sec('Before Doomsday', `<p class="d-p" style="margin:0">${statusPill(u.status_pre_doomsday)} ${esc(u.status_note || '')}</p>`)}
  ${df && (!state.shield || SAFE_WORLDS.has(u.id)) ? sec('In Avengers: Doomsday', state.shield ? locked('What happens to this world is') : `<p class="d-p" style="margin:0">${esc(df.role || '')}</p><p class="d-p">${statusPill(df.fate)}</p>`) : ''}
  ${ts.length ? sec(`Stories set here · ${ts.length}`, chipList('title', ts, 14)) : ''}
  ${res.length ? sec('Who lives here', chipList('character', res, 16)) : ''}
  ${evs.length ? sec('Nexus events', chipList('event', evs, 12)) : ''}`;
}
function renderEvent(e) {
  if (e.spoiler && state.shield) return `<div class="d-kicker">Nexus event</div><h2 class="d-title">Classified</h2>${locked('This Doomsday event is')}`;
  return `<div class="d-kicker" style="--c:${EVENT_COLORS[e.type] || '#fff'}">Nexus event · ${esc((e.type || '').replace('-', ' '))}</div>
  <h2 class="d-title">${esc(e.name)}</h2>
  <p class="d-sub">${e.in_universe_year != null ? 'Story year ' + fmtYear(e.in_universe_year) : 'Outside time'}</p>
  <p class="d-lede">${esc(e.description || '')}</p>
  ${e.consequence ? `<p class="d-p"><b>Consequence:</b> ${esc(e.consequence)}</p>` : ''}
  ${sec('Path', `<div class="chips">${chip('universe', e.from_universe)}${e.to_universe && e.to_universe !== e.from_universe ? '<span style="align-self:center;color:var(--muted)">→</span>' + chip('universe', e.to_universe) : ''}</div>`)}
  ${e.title ? sec('Seen in', chipList('title', [e.title])) : ''}
  ${e.characters?.length ? sec('Who was involved', chipList('character', e.characters)) : ''}
  ${e.doomsday_relevance ? sec('Doomsday homework', `<p class="d-p" style="margin:0">${pips(+e.doomsday_relevance)}</p>`) : ''}`;
}
function renderTeam(t) {
  const df = (D.teams_in_film || []).find(x => x.team_id === t.id);
  return `<div class="d-kicker">Team · ${esc(Uv.get(t.universe)?.name || '')}</div>
  <h2 class="d-title">${esc(t.name)}</h2>
  ${t.description ? `<p class="d-lede">${esc(t.description)}</p>` : ''}
  ${t.status_pre_doomsday ? sec('Before Doomsday', `<p class="d-p" style="margin:0">${esc(t.status_pre_doomsday)}</p>`) : ''}
  ${df ? sec('In Avengers: Doomsday', (state.shield ? locked('Their mission is') : `<p class="d-p" style="margin:0">${esc(df.mission || '')}</p>`) + `<div style="height:8px"></div>` + chipList('character', (df.members || []).filter(m => C.get(m) && inDoom(C.get(m))))) : ''}
  ${t.leader ? sec('Leader', chipList('character', [t.leader])) : ''}
  ${t.members?.length ? sec(`Members · ${t.members.length}`, chipList('character', t.members, 30)) : ''}
  ${t.first_title ? sec('First seen', chipList('title', [t.first_title])) : ''}`;
}
const RENDER = { title: [T, renderTitle], character: [C, renderCharacter], universe: [Uv, renderUniverse], event: [Ev, renderEvent], team: [Tm, renderTeam] };

// ---------- open / close detail
const detail = $('#detail'), detailBody = $('#detail-body');
function open(kind, id, opts = {}) {
  const r = RENDER[kind]; if (!r) return; const item = r[0].get(id); if (!item) return;
  if (state.current && !opts.back && !(state.current.kind === kind && state.current.id === id)) state.history.push(state.current);
  if (opts.fromScene) state.history = [];
  state.current = { kind, id };
  detailBody.innerHTML = r[1](item); detailBody.scrollTop = 0; detail.hidden = false;
  $('#detail-back').hidden = !state.history.length;
  $('#legend').classList.remove('open'); hideHint();
  if (scene && (state.mode === 'loom' || state.mode === 'web') && !opts.noScene) {
    if (kind === 'team') return;
    if (state.mode === 'web' && (kind === 'title' || kind === 'event')) return;
    scene.select(kind, id, { noFly: opts.fromScene && kind !== 'universe' && false });
  }
}
function closeDetail() { if (detail.hidden) return; detail.hidden = true; state.current = null; state.history = []; scene?.clearSelection(); }
$('#detail-close').onclick = closeDetail;
$('#detail-back').onclick = () => { const p = state.history.pop(); if (p) open(p.kind, p.id, { back: true }); };

// ---------- global click delegation
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-open],[data-map],[data-trace],[data-web],[data-go],[data-more],[data-dview]'); if (!el) return;
  if (el.dataset.open) { const [k, id] = el.dataset.open.split(':'); if (!$('#search').hidden) closeSearch(); open(k, id); }
  else if (el.dataset.map) { const [k, id] = el.dataset.map.split(':'); go('loom'); if (state.cur === 'release' && state.value < state.relMax) setValue(state.relMax); setTimeout(() => open(k, id), 60); }
  else if (el.dataset.trace) { const id = el.dataset.trace; go('loom'); if (state.value < state.relMax && state.cur === 'release') setValue(state.relMax); setTimeout(() => { scene?.select('character', id); if (window.innerWidth < 900) { detail.hidden = true; toast(`Worldline: ${C.get(id).name}`); } }, 60); }
  else if (el.dataset.web) { const id = el.dataset.web; go('web'); if (state.value < state.relMax) setValue(state.relMax); setTimeout(() => open('character', id), 60); }
  else if (el.dataset.dview) { state.dview = el.dataset.dview; if (state.mode !== 'doomsday') go('doomsday'); else { if (!detail.hidden) closeDetail(); panel.scrollTop = 0; renderPanel(); } }
  else if (el.dataset.go) go(el.dataset.go);
  else if (el.dataset.more !== undefined) { const span = el.nextElementSibling; el.insertAdjacentHTML('afterend', span.innerHTML); span.remove(); el.remove(); }
  
});
function toast(msg) { const h = $('#hint'); h.textContent = msg; h.classList.remove('off'); clearTimeout(toast.t); toast.t = setTimeout(() => h.classList.add('off'), 4200); }
function hideHint() { $('#hint').classList.add('off'); }

// ---------- modes
const panel = $('#panel'), panelIn = $('#panel-in');
const TL = makeTimeline({ D, C, Uv, esc, chip, uColor, panel, fmtDate });
function syncHash() { app.dataset.tl = state.mode === 'doomsday' && state.dview === 'timeline' ? 'on' : 'off'; try { history.replaceState(null, '', state.mode === 'doomsday' && state.dview === 'timeline' ? '#timeline' : location.pathname + location.search); } catch (e) { /* sandboxed frames may refuse */ } }
function renderPanel() {
  const m = state.mode, tl = m === 'doomsday' && state.dview === 'timeline';
  panelIn.innerHTML = m === 'films' ? filmsHTML() : m === 'recap' ? recapHTML() : tl ? TL.html() : doomsdayHTML();
  if (m === 'films') bindFilms(); if (tl) TL.bind(renderPanel);
  syncHash();
}
function go(mode) {
  if (app.classList.contains('intro-on')) { $('#intro').classList.add('gone'); app.classList.remove('intro-on'); }
  if (mode === state.mode) { if (mode === 'loom' || mode === 'web') return; }
  const was3d = state.mode === 'loom' || state.mode === 'web', is3d = mode === 'loom' || mode === 'web';
  state.mode = mode; app.dataset.mode = mode;
  $$('.tabs button').forEach(b => b.setAttribute('aria-current', b.dataset.go === mode ? 'true' : 'false'));
  if (!detail.hidden) { detail.hidden = true; state.current = null; state.history = []; }
  $('#legend').classList.remove('open');
  if (is3d) {
    panel.hidden = true; scene?.setPaused(false);
    if (mode === 'web' && state.cur === 'story') setCur('release');
    portal(); scene?.setMode(mode); renderLegend(); updateHud();
    if (!was3d) scene?.resize();
  } else {
    panel.hidden = false; panel.scrollTop = 0; scene?.setPaused(true);
    renderPanel();
  }
  syncHash();
}
$$('.tabs button').forEach(b => b.onclick = () => go(b.dataset.go));
$('#brand').onclick = () => { if (state.mode !== 'loom' && state.mode !== 'web') go('loom'); else { closeDetail(); scene?.homeView(); } };

// ---------- legend
function renderLegend() {
  const body = $('#legend-body');
  if (state.mode === 'web') {
    $('#legend-title').textContent = 'Connections';
    const counts = {}; DATA.characters.forEach(c => (c.links || []).forEach(l => counts[l.type] = (counts[l.type] || 0) + 1));
    const wf = scene?.state.webFilter || {};
    body.innerHTML = `<button class="lg-row" data-wf="doomsday" aria-pressed="${!!wf.doomsday}"><span class="dot" style="--c:#3dffa2"></span>In Doomsday only<small>${DATA.characters.filter(c => inDoom(c) && !hid(c)).length}</small></button>
      <div class="lg-sub">Link type — tap to isolate</div>
      ${Object.keys(LINK_COLORS).filter(k => counts[k]).map(k => `<button class="lg-row" data-wt="${k}" aria-pressed="${wf.type === k}"><span class="dot line" style="--c:${LINK_COLORS[k]}"></span>${cap(k)}<small>${counts[k]}</small></button>`).join('')}
      <div class="lg-sub">Home universe</div>
      ${[...new Set(DATA.characters.map(c => c.home_universe))].filter(h => Uv.has(h) && !(Uv.get(h).spoiler && state.shield)).map(h => [h, DATA.characters.filter(c => c.home_universe === h && !hid(c)).length]).sort((a, b) => b[1] - a[1]).map(([h, n]) => `<button class="lg-row" data-open="universe:${h}"><span class="dot" style="--c:${uColor(h)}"></span>${esc(Uv.get(h).name)}<small>${n}</small></button>`).join('')}`;
  } else {
    $('#legend-title').textContent = 'Universes';
    const cnt = (id) => DATA.titles.filter(t => (t.universes || []).includes(id)).length;
    const groups = [['Colliding in Doomsday', (u) => ['earth-616', 'earth-828', 'earth-10005'].includes(u.id)], ['Other universes', (u) => u.kind === 'universe' && !['earth-616', 'earth-828', 'earth-10005'].includes(u.id)], ['Branches', (u) => u.kind === 'branch'], ['Realms outside time', (u) => u.kind === 'realm' || u.kind === 'outside-time']];
    body.innerHTML = `<div class="lg-key"><span><i></i>Film</span><span><i class="ring"></i>Series</span><span><i class="dia"></i>Nexus event</span></div>` + groups.map(([name, f]) => { const us = DATA.universes.filter(u => f(u) && (!u.spoiler || !state.shield)); return us.length ? `<div class="lg-sub">${name}</div>` + us.map(u => `<button class="lg-row" data-open="universe:${u.id}"><span class="dot" style="--c:${uColor(u.id)}"></span>${esc(u.name)}<small>${cnt(u.id) || ''}</small></button>`).join('') : ''; }).join('');
  }
}
$('#legend-body').addEventListener('click', (e) => {
  const a = e.target.closest('[data-wf]'), b = e.target.closest('[data-wt]');
  if (a) { scene.setWebFilter({ doomsday: !scene.state.webFilter.doomsday }); renderLegend(); }
  if (b) { scene.setWebFilter({ type: scene.state.webFilter.type === b.dataset.wt ? null : b.dataset.wt }); renderLegend(); }
});
$('#legend-toggle').onclick = (e) => { if (window.innerWidth <= 900) { $('#legend').classList.remove('open'); return; } const b = e.currentTarget; b.setAttribute('aria-expanded', b.getAttribute('aria-expanded') !== 'true'); };
$('#btn-layers').onclick = () => { $('#legend').classList.toggle('open'); $('#legend-toggle').setAttribute('aria-expanded', 'true'); };

// ---------- time dial
(function buildDial() {
  const tick = (n, r0, r1, every, big) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, l = i % every === 0 ? big : 0; return `<line x1="${(Math.sin(a) * (r0 - l)).toFixed(2)}" y1="${(-Math.cos(a) * (r0 - l)).toFixed(2)}" x2="${(Math.sin(a) * r1).toFixed(2)}" y2="${(-Math.cos(a) * r1).toFixed(2)}"/>`; }).join('');
  const poly = (n, r, o = 0) => `<polygon points="${Array.from({ length: n }, (_, i) => { const a = o + i / n * Math.PI * 2; return `${(Math.sin(a) * r).toFixed(2)},${(-Math.cos(a) * r).toFixed(2)}`; }).join(' ')}"/>`;
  $('#dial-outer').innerHTML = `<circle r="96"/><circle r="84" stroke-width=".6"/>${tick(72, 90, 96, 6, 5)}`;
  $('#dial-mid').innerHTML = `<circle r="70" stroke-width=".7"/>${poly(4, 70)}${poly(4, 70, Math.PI / 4)}<circle r="49.5" stroke-width=".6"/>`;
  $('#dial-in').innerHTML = `${poly(3, 49)}${poly(3, 49, Math.PI)}<circle r="34" stroke-dasharray="2 4"/>`;
})();
const range = () => state.cur === 'release' ? [state.relMin, state.relMax] : [state.storyMin, state.storyMax];
const perTurn = () => state.cur === 'release' ? 5 : 14;
function updateHud() {
  const [a, b] = range(); const p = (state.value - a) / (b - a);
  $('#dial-outer').style.transform = `rotate(${(state.value / perTurn() * 360) % 360}deg)`;
  $('#dial-mid').style.transform = `rotate(${(-state.value / perTurn() * 180) % 360}deg)`;
  $('#dial-in').style.transform = `rotate(${(state.value / perTurn() * 720) % 360}deg)`;
  const r = $('#hud-range'); r.value = Math.round(p * 1000); r.style.setProperty('--p', (p * 100).toFixed(1) + '%');
  $('#dial').setAttribute('aria-valuenow', Math.round(p * 100));
  if (state.cur === 'release') {
    const y = Math.floor(state.value + 1e-6), m = Math.min(11, Math.floor((state.value - y) * 12 + 1e-6));
    const end = state.value >= state.relMax - 0.001;
    $('#hud-kicker').textContent = state.mode === 'web' ? 'Characters introduced by' : 'Revealed through';
    $('#hud-value').textContent = end ? 'DEC 2026' : `${MONTHS[m]} ${y}`;
    const n = DATA.titles.filter(t => t._rel <= state.value).length;
    $('#hud-note').textContent = state.mode === 'web' ? `${DATA.characters.filter(c => c._node && c._node.rel <= state.value).length} of ${DATA.characters.length} characters on screen` : `${n} of ${DATA.titles.length} stories released`;
    $('#dial').setAttribute('aria-valuetext', $('#hud-value').textContent);
  } else {
    $('#hud-kicker').textContent = 'Story year'; $('#hud-value').textContent = state.value <= state.storyMin ? 'PRE-1940' : String(Math.floor(state.value));
    $('#hud-note').textContent = 'Past the gate has not happened yet';
    $('#dial').setAttribute('aria-valuetext', $('#hud-value').textContent);
  }
}
function setValue(v, vel = 0) { const [a, b] = range(); state.value = Math.min(b, Math.max(a, v)); scene?.setCursor(state.cur, state.cur === 'release' && state.value >= state.relMax - 0.001 ? 2027.5 : state.value, vel); updateHud(); }
function setCur(c) { if (c === state.cur) return; stopPlay(); state.cur = c; $$('.seg [data-cur]').forEach(b => b.setAttribute('aria-pressed', b.dataset.cur === c)); const [, b] = range(); setValue(b); }
$$('.seg [data-cur]').forEach(b => b.onclick = () => setCur(b.dataset.cur));
{
  const dial = $('#dial'); let drag = null;
  const ang = (e) => { const r = dial.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)); };
  dial.addEventListener('pointerdown', (e) => { if (e.target.closest('.dial-play')) return; stopPlay(); drag = { a: ang(e) }; dial.setPointerCapture(e.pointerId); hideHint(); });
  dial.addEventListener('pointermove', (e) => { if (!drag) return; const a = ang(e); let d = a - drag.a; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; drag.a = a; setValue(state.value + d / (Math.PI * 2) * perTurn(), d * 6); });
  const end = () => { drag = null; }; dial.addEventListener('pointerup', end); dial.addEventListener('pointercancel', end);
  dial.addEventListener('keydown', (e) => { const s = state.cur === 'release' ? 0.25 : 1; if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { setValue(state.value + s, 1); e.preventDefault(); } if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { setValue(state.value - s, -1); e.preventDefault(); } });
  dial.addEventListener('wheel', (e) => { e.preventDefault(); stopPlay(); setValue(state.value + Math.sign(e.deltaY) * (state.cur === 'release' ? 0.25 : 1), Math.sign(e.deltaY)); }, { passive: false });
  $('#hud-range').addEventListener('input', (e) => { stopPlay(); const [a, b] = range(); const v = a + (b - a) * e.target.value / 1000; setValue(v, (v - state.value) * 0.8); });
}
let playRaf = 0;
function stopPlay() { if (!state.playing) return; state.playing = false; cancelAnimationFrame(playRaf); $('#play-ico').setAttribute('d', 'M8 5v14l11-7Z'); $('#dial-play').setAttribute('aria-label', 'Play the timeline'); }
$('#dial-play').onclick = () => {
  if (state.playing) return stopPlay(); const [a, b] = range(); if (state.value >= b - 0.01) setValue(state.cur === 'release' ? Math.max(a, 2007.9) : 1940);
  state.playing = true; $('#play-ico').setAttribute('d', 'M7 5h4v14H7zM13 5h4v14h-4z'); $('#dial-play').setAttribute('aria-label', 'Pause'); hideHint();
  let last = performance.now(); const speed = state.cur === 'release' ? 1.05 : 4.2;
  const step = (now) => { if (!state.playing) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; setValue(state.value + dt * speed, dt * 9); if (state.value >= b - 0.001) return stopPlay(); playRaf = requestAnimationFrame(step); };
  playRaf = requestAnimationFrame(step);
};

// ---------- portal sparks
const fx = $('#fx'), fctx = fx.getContext('2d');
function portal() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1), W = fx.width = innerWidth * dpr, H = fx.height = innerHeight * dpr; const cx = W / 2, cy = H / 2, R = Math.hypot(W, H) * 0.56;
  const ps = Array.from({ length: 260 }, () => ({ a: Math.random() * 6.283, o: (Math.random() - 0.5) * 0.09, s: 0.6 + Math.random() * 1.8, l: 0.5 + Math.random() * 0.5, w: (Math.random() < 0.5 ? -1 : 1) * (0.8 + Math.random() * 2) }));
  const t0 = performance.now(), dur = 950; scene?.kick(5);
  const step = (now) => { const k = (now - t0) / dur; if (k >= 1) { fctx.clearRect(0, 0, W, H); return; } const e = 1 - Math.pow(1 - k, 3), r = R * e; fctx.clearRect(0, 0, W, H); fctx.globalCompositeOperation = 'lighter';
    for (const p of ps) { const a = p.a + p.w * k * 1.4, rr = r * (1 + p.o); const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr, tl = 26 * dpr * p.s * (1 - k); fctx.strokeStyle = `rgba(${p.s > 1.6 ? '120,255,190' : '255,181,97'},${(1 - k) * p.l})`; fctx.lineWidth = p.s * dpr; fctx.beginPath(); fctx.moveTo(x, y); fctx.lineTo(x - Math.cos(a + 1.35 * Math.sign(p.w)) * tl, y - Math.sin(a + 1.35 * Math.sign(p.w)) * tl); fctx.stroke(); }
    requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

// ---------- spoilers are always visible
scene?.setSpoilers(true);

// ---------- search
const INDEX = [
  ...DATA.characters.map(c => ({ k: 'character', id: c.id, n: c.name, s: [c.real_name !== c.name ? c.real_name : null, c.actor].filter(Boolean).join(' · '), w: (c.importance || 1) + 3, c: uColor(c.home_universe), sp: !!c.spoiler })),
  ...DATA.titles.map(t => ({ k: 'title', id: t.id, n: t.title, s: `${cap(t.kind)} · ${String(t.release_date || '').slice(0, 4)}`, w: 4, c: uColor(t.universes?.[0]) })),
  ...DATA.universes.map(u => ({ k: 'universe', id: u.id, n: u.name, s: u.designation || '', w: 5, c: uColor(u.id), sp: !!u.spoiler })),
  ...DATA.teams.map(t => ({ k: 'team', id: t.id, n: t.name, s: `${(t.members || []).length} members`, w: 4, c: '#9fb3ad' })),
  ...DATA.events.map(e => ({ k: 'event', id: e.id, n: e.name, s: (e.type || '').replace('-', ' '), w: 2, c: EVENT_COLORS[e.type], sp: !!e.spoiler })),
].map(x => ({ ...x, h: (x.n + ' ' + x.s).toLowerCase() }));
function runSearch(q) {
  q = q.trim().toLowerCase(); const box = $('#search-res');
  if (!q) { box.innerHTML = `<p class="empty">Try “Doom”, “Loki”, “Earth-828”, “Endgame” or an actor’s name.</p>`; return; }
  const res = INDEX.filter(x => !state.shield || !x.sp).map(x => { const i = x.h.indexOf(q); if (i < 0) return null; const nm = x.n.toLowerCase(); return { x, sc: (nm === q ? 100 : nm.startsWith(q) ? 50 : nm.includes(q) ? 25 : 0) + x.w }; }).filter(Boolean).sort((a, b) => b.sc - a.sc).slice(0, 40);
  box.innerHTML = res.length ? res.map(({ x }) => `<button class="res" data-open="${x.k}:${esc(x.id)}" style="--c:${x.c}"><small>${x.k}</small><span><b>${esc(x.n)}</b><span>${esc(x.s)}</span></span></button>`).join('') : `<p class="empty">Nothing in this multiverse matches “${esc(q)}”.</p>`;
}
function openSearch() { if (app.classList.contains('intro-on')) { $('#intro').classList.add('gone'); app.classList.remove('intro-on'); } $('#search').hidden = false; $('#q').value = ''; runSearch(''); $('#q').focus(); }
function closeSearch() { $('#search').hidden = true; }
$('#btn-search').onclick = openSearch; $('#search-close').onclick = closeSearch; $('#q').addEventListener('input', (e) => runSearch(e.target.value));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (!$('#search').hidden) closeSearch(); else if (!detail.hidden) closeDetail(); }
  if (e.key === '/' && !/input|select/i.test(document.activeElement.tagName)) { e.preventDefault(); openSearch(); }
});

// ---------- panels
const fState = { fr: 'all', kind: 'all', sort: 'release' };
function filmsHTML() {
  const films = DATA.titles.filter(t => t.kind === 'film'); const bo = DATA.titles.reduce((s, t) => s + (+t.box_office_usd || 0), 0); const mins = films.reduce((s, t) => s + (+t.runtime_min || 0), 0);
  const top = films.filter(t => t.box_office_usd).sort((a, b) => b.box_office_usd - a.box_office_usd)[0];
  return `<p class="p-kicker">Movie data</p><h1 class="p-title">Every story on the map</h1>
  <p class="p-lede">${DATA.titles.length} films, series and specials across the MCU and the legacy universes it has pulled in. Tap any row for the full file.</p>
  <div class="bigstats"><div class="stat"><b>${films.length}</b><span>Films</span></div><div class="stat"><b>${DATA.titles.length - films.length}</b><span>Series and specials</span></div><div class="stat"><b>${money(bo)}</b><span>Combined box office</span></div><div class="stat"><b>${Math.round(mins / 60)}h</b><span>Of film to watch</span></div><div class="stat"><b>${top ? money(top.box_office_usd) : '—'}</b><span>${top ? esc(top.title) : ''}</span></div></div>
  <div class="toolbar">
    <div class="seg" role="group" aria-label="Franchise">${[['all', 'All'], ['mcu', 'MCU'], ['fox', 'Fox'], ['sony', 'Sony'], ['other', 'Other']].map(([k, l]) => `<button data-fr="${k}" aria-pressed="${fState.fr === k}">${l}</button>`).join('')}</div>
    <div class="seg" role="group" aria-label="Kind">${[['all', 'All'], ['film', 'Films'], ['series', 'Series']].map(([k, l]) => `<button data-kind="${k}" aria-pressed="${fState.kind === k}">${l}</button>`).join('')}</div>
    <label class="sr" for="f-sort">Sort</label><select id="f-sort">${[['release', 'Release order'], ['story', 'Story order'], ['box', 'Box office'], ['rt', 'Critics score'], ['doom', 'Doomsday homework'], ['runtime', 'Runtime']].map(([k, l]) => `<option value="${k}" ${fState.sort === k ? 'selected' : ''}>Sort: ${l}</option>`).join('')}</select>
  </div>
  <div class="film-head"><span>${fState.sort === 'story' ? 'Set in' : 'Year'}</span><span>Title</span><span>Worldwide box office</span><span>Critics</span><span>Length</span><span>Homework</span></div>
  <div id="film-list">${filmRows()}</div>${footHTML()}`;
}
function filmRows() {
  let list = DATA.titles.filter(t => (fState.fr === 'all' || t.franchise === fState.fr) && (fState.kind === 'all' || (fState.kind === 'film' ? t.kind === 'film' : t.kind !== 'film')));
  const s = { release: (a, b) => a._rel - b._rel, story: (a, b) => a._year - b._year || a._rel - b._rel, box: (a, b) => (b.box_office_usd || 0) - (a.box_office_usd || 0), rt: (a, b) => (b.rt_critics ?? -1) - (a.rt_critics ?? -1), doom: (a, b) => (b.doomsday_relevance || 0) - (a.doomsday_relevance || 0) || a._rel - b._rel, runtime: (a, b) => (b.runtime_min || 0) - (a.runtime_min || 0) }[fState.sort];
  list = list.slice().sort(s); const max = Math.max(...DATA.titles.map(t => +t.box_office_usd || 0));
  return list.map(t => `<button class="film" data-open="title:${esc(t.id)}" style="--c:${uColor(t.universes?.[0])}">
    <span class="yr">${fState.sort === 'story' ? fmtYear(t._year) : String(t.release_date || '').slice(0, 4)}</span>
    <span class="nm"><b>${esc(t.title)}</b><span>${t.phase ? 'Phase ' + t.phase : cap(t.franchise || '')} · ${esc(cap(t.kind))} · ${esc(t.director || '')}</span></span>
    <span class="bo"><span class="bar"><i style="width:${t.box_office_usd ? Math.max(1.5, t.box_office_usd / max * 100).toFixed(1) : 0}%"></i></span><small>${t.box_office_usd ? money(t.box_office_usd) : t.kind === 'film' ? '—' : 'Streaming'}</small></span>
    <span class="num">${t.rt_critics != null ? t.rt_critics + '%' : '—'}<small>RT</small></span>
    <span class="num rt2">${t.runtime_min ? t.runtime_min + 'm' : t.episodes ? t.episodes + ' ep' : '—'}</span>
    <span class="num">${pips(+t.doomsday_relevance || 0)}</span></button>`).join('') || '<p class="empty">No titles match those filters.</p>';
}
function bindFilms() {
  panelIn.onclick = (e) => { const a = e.target.closest('[data-fr]'), b = e.target.closest('[data-kind]'); if (!a && !b) return; if (a) fState.fr = a.dataset.fr; if (b) fState.kind = b.dataset.kind; $$('[data-fr]', panelIn).forEach(x => x.setAttribute('aria-pressed', x.dataset.fr === fState.fr)); $$('[data-kind]', panelIn).forEach(x => x.setAttribute('aria-pressed', x.dataset.kind === fState.kind)); $('#film-list').innerHTML = filmRows(); };
  $('#f-sort').onchange = (e) => { fState.sort = e.target.value; $('#film-list').innerHTML = filmRows(); $('.film-head span').textContent = fState.sort === 'story' ? 'Set in' : 'Year'; };
}
const QUICK = DATA.quick || [];
function recapHTML() {
  const hw = DATA.titles.filter(t => +t.doomsday_relevance >= 3 && t.id !== 'avengers-doomsday').sort((a, b) => a._rel - b._rel).map(t => t.id);
  return `<p class="p-kicker">Catch-up · everything before Doomsday</p><h1 class="p-title">Previously, across the multiverse</h1>
  <p class="p-lede">${esc(D.premise_spoiler_free || '')}</p>
  ${QUICK.length ? `<h2 class="p-h">The 60-second version</h2><ul class="quick">${QUICK.map(q => `<li><b>${esc(q.h)}</b>${esc(q.t)}</li>`).join('')}</ul>` : ''}
  <h2 class="p-h">What the film builds on</h2>
  <div class="steps">${(D.setup_recap || []).map(s => { const t = T.get(s.title_id); return `<div class="step"><div><h3>${esc(t ? t.title : s.title_id)}</h3><p>${esc(s.what_you_need_to_know)}</p><div class="chips">${t ? chip('title', t.id) + `<button class="chip more" data-map="title:${esc(t.id)}">Show on the Loom</button>` : ''}</div></div></div>`; }).join('')}</div>
  ${hw.length ? `<h2 class="p-h">Essential homework</h2>${chipList('title', hw, 40)}` : ''}${footHTML()}`;
}
function doomsdayHTML() {
  const f = D.facts || {}, r = D.reception || {}, b = D.box_office || {}; const S = state.shield; const list = (a) => Array.isArray(a) ? a.join(', ') : (a || '—');
  const cast = DATA.characters.filter(c => inDoom(c) && !hid(c)).sort((a, b) => ({ lead: 0, major: 1, supporting: 2, cameo: 3 }[a.doomsday.screen_time] ?? 2) - ({ lead: 0, major: 1, supporting: 2, cameo: 3 }[b.doomsday.screen_time] ?? 2) || (b.importance || 0) - (a.importance || 0));
  const acts = { 1: 'Act one', 2: 'Act two', 3: 'Act three' }; let lastAct = 0;
  return `<div class="seg dview" role="group" aria-label="Doomsday view"><button data-dview="file" aria-pressed="true">The file</button><button data-dview="timeline" aria-pressed="false">Timeline</button></div>
  <p class="p-kicker">The Doomsday file${f.mcu_film_number ? ` · MCU film ${f.mcu_film_number}` : ''}</p><h1 class="p-title">${esc(f.title || 'Avengers: Doomsday')}</h1>
  <p class="p-lede">${esc(D.premise_spoiler_free || '')}</p>
  <div class="bigstats"><div class="stat"><b>${f.runtime_min || '—'}m</b><span>Runtime · ${esc(f.rating || '')}</span></div><div class="stat"><b>${money(f.budget_usd)}</b><span>Reported budget</span></div><div class="stat"><b>${money(b.previews_usd)}</b><span>Preview night</span></div><div class="stat"><b>${money(b.opening_weekend_domestic_usd)}</b><span>Domestic opening${b.opening_weekend_domestic_label ? ' · ' + esc(b.opening_weekend_domestic_label) : ''}</span></div><div class="stat"><b>${money(b.opening_weekend_global_usd)}</b><span>Global opening${b.opening_weekend_global_label ? ' · ' + esc(b.opening_weekend_global_label) : ''}</span></div><div class="stat"><b>${r.rt_critics ?? '—'}%<small> / ${r.rt_audience ?? '—'}%</small></b><span>Critics / audience</span></div></div>
  <div class="cols">
    <div class="card"><h3>Made by</h3><p><b>Directors</b> ${esc(list(f.directors))}<br><b>Writers</b> ${esc(list(f.writers))}<br><b>Score</b> ${esc(f.composer || '—')}<br><b>Camera</b> ${esc(f.cinematographer || '—')}<br><b>Released</b> ${fmtDate(f.release_date)}</p>${f.filming ? `<p class="note">${esc(f.filming)}</p>` : ''}${f.sequel ? `<p class="note">Next: ${esc(f.sequel.title)} · ${fmtDate(f.sequel.release_date)}</p>` : ''}</div>
    <div class="card"><h3>Reception</h3><div style="display:flex;gap:22px;flex-wrap:wrap"><div class="meter" style="--c:${r.rt_critics >= 60 ? 'var(--accent)' : 'var(--danger)'}"><b>${r.rt_critics ?? '—'}%</b><span>Critics</span></div><div class="meter"><b>${r.rt_audience ?? '—'}%</b><span>Audience</span></div><div class="meter" style="--c:var(--ember)"><b>${r.metacritic ?? '—'}</b><span>Metacritic</span></div></div><p class="note">${esc(r.consensus_paraphrase || '')}</p>${r.rt_audience_note ? `<p class="note">${esc(r.rt_audience_note)}</p>` : ''}</div>
    <div class="card"><h3>Box office</h3><p>${esc(b.previews_note || '')}</p><p class="note">${esc(b.opening_day_note || '')}</p><p class="note">${esc(b.opening_weekend_domestic_note || '')}</p></div>
  </div>
  <h2 class="p-h">Who is in it · ${cast.length}</h2>
  ${(D.teams_in_film || []).length ? `<div class="cols">${D.teams_in_film.map(t => `<div class="card"><h3>${esc(Tm.get(t.team_id)?.name || cap(String(t.team_id).replace(/-/g, ' ')))}</h3>${S ? '' : `<p>${esc(t.mission || '')}</p>`}${chipList('character', (t.members || []).filter(m => C.get(m) && inDoom(C.get(m))), 30)}</div>`).join('')}</div><h3 class="d-h" style="margin-top:28px">Full roster</h3>` : ''}
  <div class="chips">${cast.map(c => chip('character', c.id, S ? '' : c.doomsday.screen_time)).join('')}</div>
  <h2 class="p-h">Worlds in play</h2>
  <div class="cols">${(D.universes_in_film || []).filter(u => Uv.has(u.id) && u.id !== 'other' && (!S || SAFE_WORLDS.has(u.id))).map(u => `<div class="card" style="--c:${uColor(u.id)}"><h3>${esc(Uv.get(u.id).name)}</h3><p class="note" style="margin:0 0 6px">${esc(u.designation || '')}</p>${S ? `<p>${esc((Uv.get(u.id).description || '').split('. ')[0])}.</p>` : `<p>${esc(u.role || '')}</p><p class="note">${statusPill(u.fate)}</p>`}<div class="chips"><button class="chip more" data-map="universe:${esc(u.id)}">Show on the Loom</button></div></div>`).join('')}</div>
  ${(r.critic_takes || []).length ? `<h2 class="p-h">What critics are saying</h2><div class="takes">${r.critic_takes.map(t => `<a class="take" href="${esc(t.url)}" target="_blank" rel="noopener noreferrer"><b>${esc(t.outlet)}</b>${esc(t.verdict)}</a>`).join('')}</div>` : ''}
  <h2 class="p-h">Full story</h2>
  <p class="note" style="margin:-6px 0 12px">Prefer a map of it? <button class="chip more" data-dview="timeline" style="margin-left:6px">Open the timeline view</button></p>
  ${S ? locked('The plot, deaths, ending and credits scenes are') : `
    <div class="beats">${(D.plot_beats || []).map(p => { const h = p.act !== lastAct ? `<div class="act">${acts[p.act] || 'Act ' + p.act}</div>` : ''; lastAct = p.act; return `${h}<div class="beat"><p>${esc(p.beat)}</p><div class="chips">${(p.universes || []).map(u => chip('universe', u)).join('')}${(p.characters || []).slice(0, 8).map(c => chip('character', c)).join('')}</div></div>`; }).join('')}</div>
    <h2 class="p-h">The ending</h2><p class="p-lede">${esc(D.ending || '')}</p>
    ${(D.revelations || []).length ? `<h2 class="p-h">Revelations</h2><ul class="bul">${D.revelations.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    ${(D.deaths || []).length ? `<h2 class="p-h">Who falls</h2><div class="links">${D.deaths.map(x => C.get(x.character_id) ? `<button class="link-row" data-open="character:${esc(x.character_id)}" style="--c:var(--danger)"><span class="lt">Lost</span><span><b>${esc(C.get(x.character_id).name)}</b><span>${esc(x.how || '')}</span></span></button>` : '').join('')}</div>` : ''}
    ${(D.post_credits || []).length ? `<h2 class="p-h">After the credits</h2><ul class="bul">${D.post_credits.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    ${(D.sets_up_secret_wars || []).length ? `<h2 class="p-h">Setting up Secret Wars</h2><ul class="bul">${D.sets_up_secret_wars.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    ${(D.trivia || []).length ? `<h2 class="p-h">Trivia</h2><ul class="bul">${D.trivia.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    ${(D.uncertain || []).length ? `<h2 class="p-h">Still unsettled</h2><p class="note">The film opened this week, so early reports disagree on a few points.</p><ul class="bul">${D.uncertain.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}`}
  ${footHTML()}`;
}
function footHTML() {
  return `<details class="more-src"><summary>Sources · ${DATA.sources.length}</summary><div class="srcs">${DATA.sources.map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a>`).join('')}</div></details>
  <p class="fine">Unofficial fan-made guide for personal reference. Not affiliated with or endorsed by Marvel or Disney. Character and title names belong to their respective owners. Figures as reported on December 18, 2026.</p>`;
}

// ---------- intro + boot
$('#intro-stats').textContent = `${DATA.universes.length} universes · ${DATA.titles.length} stories · ${DATA.characters.length} characters · ${scene ? scene.stats.links : 0} links`;
const closeIntro = () => { $('#intro').classList.add('gone'); app.classList.remove('intro-on'); setTimeout(() => $('#hint').classList.add('off'), 9000); };
$('#intro-enter').onclick = () => { closeIntro(); portal(); scene?.homeView(); };
$('#intro-recap').onclick = () => { closeIntro(); go('recap'); };
renderLegend(); updateHud();
if (window.innerWidth <= 900) $('#legend-toggle').setAttribute('aria-expanded', 'true');
requestAnimationFrame(() => setTimeout(() => $('#boot').classList.add('gone'), 350));
if (location.hash === '#timeline') { state.dview = 'timeline'; go('doomsday'); }
window.__nexus = { go, open, setValue, state, scene, TL };
