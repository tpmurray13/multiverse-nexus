// Doomsday timeline: a vertical "transit map" of the film. Each world is a lane,
// each story beat is a stop, and lanes end or merge where the film ends or merges them.
// Built phone-first: one column, thumb-sized controls, native select and details.

const TITLES = {
  1: 'The distress call', 2: 'A war between two Earths', 3: 'The bomb falls', 4: 'Thirty-six hours',
  5: 'The family in hiding', 6: 'The ship arrives', 7: 'Three teams, three cannons', 8: 'Trust at Xavier’s school',
  9: 'The World Tree', 10: 'The memory Doom left', 11: 'Doom turns the cannons', 12: 'The flood',
  13: 'Scott pulls the plug', 14: 'The third gun fires', 15: 'Last flight of the X-Jet', 16: 'An empty house',
  17: 'The storming of Latveria', 18: 'The vault', 19: 'Sentry goes dark', 20: 'The unmasking',
  21: 'A pure soul', 22: 'The last collision', 23: 'God Emperor', 24: 'The pod opens',
};
const ACTS = { 1: 'Act one', 2: 'Act two', 3: 'Act three' };
const SHORT = { 'earth-616': 'Earth-616', 'earth-828': 'Earth-828', 'earth-10005': 'Earth-10005', tva: 'TVA', 'earth-1127': 'Earth-1127', 'earth-1438': 'Earth-1438', 'branch-steve': 'Steve’s 1940s branch', battleworld: 'Battleworld' };
const LANES = ['earth-616', 'earth-828', 'earth-10005', 'tva', 'earth-1127', 'earth-1438'];
const LEGEND = ['earth-616', 'earth-828', 'earth-10005', 'tva', 'earth-1127', 'earth-1438', 'battleworld'];
// where each lane stops (beat number) and how
const ENDS = { 'earth-1438': [1, 'destroyed'], 'earth-1127': [3, 'destroyed'], tva: [10, 'ruins'], 'earth-10005': [15, 'destroyed'], 'earth-616': [22, 'merge'], 'earth-828': [22, 'merge'] };
const FATES = { 1: ['Earth-1438 destroyed'], 3: ['Earth-1127 destroyed'], 9: ['TVA in ruins'], 15: ['Earth-10005 destroyed'], 22: ['Earth-616 and Earth-828 fused', 'Battleworld created'] };
const FLASH = { 5: 'Includes a flashback', 10: 'Includes a memory' };
// deaths placed on the beat where the film shows or reveals them; `story` moves a death to the backstory row in chronological order
const DEATHS = [
  { id: 'peter-parker-raimi', film: 3 }, { id: 'loki', film: 9, story: 'p5' }, { id: 'mobius', film: 10 }, { id: 'latverian-witches', film: 10 },
  { id: 'valeria-von-doom', film: 10, story: 'p3' }, { id: 'malachi-von-doom', film: 10, story: 'p3' }, { id: 'scott-lang', film: 13 },
  { id: 'hank-mccoy', film: 14 }, { id: 'scott-summers', film: 15 }, { id: 'kurt-wagner', film: 15 }, { id: 'thor', film: 20 }, { id: 'james-rogers', film: 21 },
];
// backstory the film reveals in flashbacks, hoisted to the front in chronological order
const PRELUDE = [
  { key: 'p1', title: 'Steve stays in the past', beat: 'After returning the Infinity Stones, Steve Rogers stays in the 1940s with Peggy Carter.', universes: ['earth-616', 'branch-steve'], characters: ['steve-rogers', 'peggy-carter'], shown: 5 },
  { key: 'p2', title: 'Loki hides the Rogers family', beat: 'Loki moves Steve and Peggy to Earth-828 to keep them from the TVA. They raise a son, James, there for twelve years.', universes: ['branch-steve', 'earth-828', 'tva'], characters: ['loki', 'steve-rogers', 'peggy-carter', 'james-rogers'], shown: 5 },
  { key: 'p3', title: 'The blast in Doom’s lab', beat: 'Their arrival sends an energy wave through Victor von Doom’s lab that kills his wife Valeria and their son. Doom blames Steve’s choice for everything that follows.', universes: ['earth-828'], characters: ['victor-von-doom', 'valeria-von-doom', 'malachi-von-doom', 'steve-rogers'], shown: 10 },
  { key: 'p4', title: 'Doom gathers gods and heroes', beat: 'Doom spends years collecting gods and heroes from across the multiverse to take their power, including a revived Scarlet Witch.', universes: ['earth-828', 'earth-616'], characters: ['victor-von-doom', 'wanda-maximoff'], shown: 18 },
  { key: 'p5', title: 'The World Heart is torn out', beat: 'At the World Tree, Doom rips the World Heart from Loki. Without it the universes begin to collide.', universes: ['tva'], characters: ['victor-von-doom', 'loki'], shown: 9 },
];

export function makeTimeline({ D, C, Uv, esc, chip, uColor, panel, fmtDate }) {
  const beats = (D.plot_beats || []).slice().sort((a, b) => a.n - b.n);
  const how = new Map((D.deaths || []).map(d => [d.character_id, d.how]));
  const st = { order: 'film', world: '', who: '' };
  let seq = [], ys = [], cur = -1, ro = null, raf = 0;
  const pad2 = (n) => String(n).padStart(2, '0');
  const name = (id) => C.get(id)?.name || id;
  const col = (u) => uColor(u);

  // characters worth following: anyone in three or more beats
  const counts = new Map(); beats.forEach(b => (b.characters || []).forEach(c => counts.set(c, (counts.get(c) || 0) + 1)));
  const follow = [...counts].filter(([id, n]) => n >= 3 && C.has(id)).sort((a, b) => b[1] - a[1]);
  const dupes = new Set(follow.map(([id]) => name(id)).filter((n, i, a) => a.indexOf(n) !== i));
  const label = (id) => dupes.has(name(id)) && C.get(id).real_name ? `${name(id)} (${C.get(id).real_name})` : name(id);

  function build() {
    const rows = beats.map(b => ({ key: 'b' + b.n, n: b.n, act: b.act, title: TITLES[b.n] || `Beat ${b.n}`, beat: b.beat, universes: b.universes || [], characters: b.characters || [], fates: FATES[b.n] || [], flash: st.order === 'film' ? FLASH[b.n] : null, deaths: DEATHS.filter(d => d.film === b.n && !(st.order === 'story' && d.story)).map(d => d.id) }));
    if (st.order !== 'story') return rows;
    const pre = PRELUDE.map(p => ({ ...p, pre: true, fates: [], deaths: DEATHS.filter(d => d.story === p.key).map(d => d.id) }));
    return [...pre, ...rows];
  }

  function rowHTML(r, i) {
    const where = r.universes.map(u => `<span style="--c:${col(u)}">${esc(SHORT[u] || Uv.get(u)?.name || u)}</span>`).join('');
    const tags = [
      r.pre ? `<span class="tl-tag fb">Revealed in beat ${pad2(r.shown)}</span>` : '',
      r.flash ? `<span class="tl-tag fb">${esc(r.flash)}</span>` : '',
      ...r.fates.map(f => `<span class="tl-tag fate">${esc(f)}</span>`),
      ...r.deaths.map(id => `<span class="tl-tag lost">Lost · ${esc(name(id))}</span>`),
    ].join('');
    const lost = r.deaths.map(id => `<p class="tl-how"><b>${esc(name(id))}</b> ${esc(how.get(id) || '')}</p>`).join('');
    const u0 = r.universes.find(u => Uv.has(u));
    return `<article class="tl-row${r.pre ? ' pre' : ''}" data-i="${i}" id="tl-${r.key}" style="--c:${col(r.universes[0])}">
      <div class="tl-card">
        <div class="tl-top"><span class="tl-n">${r.pre ? 'Before' : pad2(r.n)}</span><span class="tl-where">${where}</span></div>
        <h3>${esc(r.title)}</h3>
        <p>${esc(r.beat)}</p>
        ${tags ? `<div class="tl-tags">${tags}</div>` : ''}
        <details><summary>${r.characters.length} ${r.characters.length === 1 ? 'character' : 'characters'} and where to find them</summary>
          <div class="chips">${r.universes.map(u => chip('universe', u)).join('')}${r.characters.map(c => chip('character', c)).join('')}</div>
          ${lost}
          ${u0 ? `<div class="chips"><button class="chip more" data-map="universe:${esc(u0)}">Show ${esc(SHORT[u0] || 'this world')} on the Loom</button></div>` : ''}
        </details>
      </div>
    </article>`;
  }

  function html() {
    seq = build(); let act = 0, pre = false;
    const f = D.facts || {};
    const rows = seq.map((r, i) => {
      let h = '';
      if (r.pre && !pre) { pre = true; h = `<div class="tl-act" data-act="0">Before the film<small>Pieced together from flashbacks. The film does not give exact dates, so the order of some of these is a best reading.</small></div>`; }
      if (!r.pre && r.act !== act) { act = r.act; h = `<div class="tl-act" data-act="${act}">${ACTS[act] || 'Act ' + act}</div>`; }
      return h + rowHTML(r, i);
    }).join('');
    const pc = (D.post_credits || []).map(x => `<li>${esc(x)}</li>`).join('');
    return `<div class="tl" id="tl">
      <div class="seg dview" role="group" aria-label="Doomsday view"><button data-dview="file" aria-pressed="false">The file</button><button data-dview="timeline" aria-pressed="true">Timeline</button></div>
      <p class="p-kicker">Doomsday timeline · full spoilers</p><h1 class="p-title">Beat by beat, world by world</h1>
      <p class="p-lede">Every line is a universe. Scroll down through the film and watch which worlds meet, which ones end, and where the last two become one.</p>
      <div class="tl-ctl">
        <div class="seg" role="group" aria-label="Order"><button data-tl-order="film" aria-pressed="${st.order === 'film'}">Film order</button><button data-tl-order="story" aria-pressed="${st.order === 'story'}">Backstory first</button></div>
        <label class="tl-sel"><span>Follow</span><select id="tl-who" aria-label="Follow a character"><option value="">Everyone</option>${follow.map(([id, n]) => `<option value="${esc(id)}"${st.who === id ? ' selected' : ''}>${esc(label(id))} · ${n}</option>`).join('')}</select></label>
      </div>
      <div class="tl-legend" role="group" aria-label="Highlight a world">${LEGEND.map(u => `<button class="tl-lane" data-tl-world="${u}" aria-pressed="${st.world === u}" style="--c:${col(u)}">${esc(SHORT[u])}</button>`).join('')}</div>
      <div class="tl-bar" id="tl-bar">
        <div class="tl-bar-top"><b id="tl-pos">Beat 01 of ${beats.length}</b><span id="tl-match"></span>
          <span class="tl-jump" role="group" aria-label="Jump to act">${[1, 2, 3].map(a => `<button data-tl-act="${a}" aria-label="Jump to ${ACTS[a]}">${'I'.repeat(a)}</button>`).join('')}</span></div>
        <button class="tl-prog" id="tl-prog" aria-label="Story progress. Tap to jump.">${seq.map((r, i) => `<i data-i="${i}" class="${r.pre ? 'pre' : 'a' + r.act}"></i>`).join('')}</button>
      </div>
      <div class="tl-body" id="tl-body"><svg class="tl-svg" id="tl-svg" aria-hidden="true"></svg><div class="tl-rows">${rows}
        <div class="tl-end"><h3>To be continued</h3><p>${esc(D.ending || '')}</p>${pc ? `<ul class="bul">${pc}</ul>` : ''}${f.sequel ? `<p class="note">Next: ${esc(f.sequel.title)} · ${fmtDate(f.sequel.release_date)}</p>` : ''}</div>
      </div></div>
    </div>`;
  }

  // ---------- lane drawing
  function draw() {
    const body = document.getElementById('tl-body'), svg = document.getElementById('tl-svg'); if (!body || !svg) return;
    const rowEls = [...body.querySelectorAll('.tl-row')]; if (!rowEls.length) return;
    const narrow = body.clientWidth < 560, gap = narrow ? 11 : 20, pad = narrow ? 9 : 16, W = pad * 2 + gap * (LANES.length - 1);
    body.style.setProperty('--lane-w', W + 'px');
    const H = body.offsetHeight, bodyTop = body.getBoundingClientRect().top;
    ys = rowEls.map(r => r.getBoundingClientRect().top - bodyTop + 24);
    const X = (u) => pad + gap * LANES.indexOf(u), xb = (X('earth-616') + X('earth-828')) / 2;
    const iOf = (n) => seq.findIndex(r => r.n === n), yOf = (n) => ys[iOf(n)];
    const yM = yOf(22), yPod = yOf(24), endY = H - 14;
    const laneX = (u) => u === 'battleworld' ? xb : u === 'branch-steve' ? X('earth-616') : X(u);
    let lines = '', dots = '', marks = '', links = '';
    LANES.forEach(u => {
      const x = X(u), [n, kind] = ENDS[u], yE = yOf(n), c = col(u); let d;
      if (kind === 'merge') d = `M${x} 0V${yM - 46}C${x} ${yM - 20} ${xb} ${yM - 26} ${xb} ${yM}`;
      else if (u === 'tva') d = `M${x} 0V${yOf(9)}`;
      else d = `M${x} 0V${yE}`;
      lines += `<g class="ln" data-u="${u}"><path d="${d}" stroke="${c}"/>`;
      if (u === 'tva') lines += `<path d="M${x} ${yOf(9)}V${yE}" stroke="${c}" stroke-dasharray="2 5" opacity=".7"/>`;
      if (u === 'earth-1438') lines += `<path d="M${x} ${yE}V${yPod - 44}C${x} ${yPod - 14} ${xb + 18} ${yPod - 22} ${xb + 5} ${yPod - 3}" stroke="${c}" stroke-dasharray="1 6" stroke-linecap="round" opacity=".85"/>`;
      lines += '</g>';
      if (kind === 'destroyed') marks += `<g class="burst" data-u="${u}" transform="translate(${x} ${yE})">${[0, 45, 90, 135].map(a => `<path d="M-9 0H9" transform="rotate(${a})"/>`).join('')}</g>`;
      if (kind === 'ruins') marks += `<g class="ruin" data-u="${u}" transform="translate(${x} ${yE})"><path d="M-5 -5L5 5M5 -5L-5 5"/></g>`;
    });
    lines += `<g class="ln bw" data-u="battleworld" style="color:${col('battleworld')}"><path d="M${xb} ${yM}V${endY}" stroke="currentColor"/><path d="M${xb - 6} ${endY - 7}L${xb} ${endY}L${xb + 6} ${endY - 7}" stroke="currentColor"/></g>`;
    seq.forEach((r, i) => {
      const y = ys[i]; let us = r.universes.slice();
      if (us.includes('battleworld')) us = ['battleworld'];
      const xs = us.map(laneX);
      if (xs.length > 1) links += `<path d="M${Math.min(...xs)} ${y}H${Math.max(...xs)}"/>`;
      us.forEach((u, k) => {
        const x = laneX(u), c = col(u);
        if (u === 'branch-steve') dots += `<circle class="dot ring" data-i="${i}" data-u="earth-616" cx="${x}" cy="${y}" r="7.5" style="stroke:${c}"/>`;
        else if (u === 'battleworld') dots += `<circle class="dot big" data-i="${i}" data-u="${u}" cx="${x}" cy="${y}" r="${r.n === 22 ? 7 : 5.5}" fill="${c}"/>`;
        else dots += `<circle class="dot" data-i="${i}" data-u="${u}" cx="${x}" cy="${y}" r="${k === 0 ? 4.6 : 3.6}" fill="${c}"/>`;
      });
    });
    svg.setAttribute('width', W); svg.setAttribute('height', H); svg.style.width = W + 'px'; svg.style.height = H + 'px'; svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = `<g class="lns">${lines}</g><g class="lks">${links}</g><g class="mks">${marks}</g><g class="dts">${dots}</g><g id="tl-play"><path class="scan" d="M2 0H${W - 2}"/><circle r="10"/></g>`;
    paint(); track(true);
  }

  // ---------- filters and playhead
  const match = (r) => (!st.world || r.universes.includes(st.world)) && (!st.who || r.characters.includes(st.who));
  function paint() {
    const root = document.getElementById('tl'); if (!root) return;
    const on = !!(st.world || st.who); let n = 0;
    root.querySelectorAll('.tl-row').forEach((el, i) => { const m = match(seq[i]); if (m) n++; el.classList.toggle('dim', on && !m); });
    root.querySelectorAll('.tl-prog i').forEach((el, i) => el.classList.toggle('dim', on && !match(seq[i])));
    root.querySelectorAll('.tl-lane').forEach(b => b.setAttribute('aria-pressed', b.dataset.tlWorld === st.world));
    const svg = document.getElementById('tl-svg');
    svg.classList.toggle('has-f', !!st.world);
    svg.querySelectorAll('[data-u]').forEach(g => g.classList.toggle('on', g.dataset.u === st.world));
    svg.querySelectorAll('.dot').forEach(d => d.classList.toggle('off', on && !match(seq[+d.dataset.i])));
    document.getElementById('tl-match').textContent = on ? `${n} of ${seq.length} stops match` : '';
  }
  const stickyH = () => { const bar = document.getElementById('tl-bar'); return (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--top')) || 56) + (bar ? bar.offsetHeight : 0); };
  function track(force) {
    const body = document.getElementById('tl-body'); if (!body) return;
    const line = panel.getBoundingClientRect().top + stickyH() + 60, bodyTop = body.getBoundingClientRect().top;
    let i = 0; for (let k = 0; k < ys.length; k++) { if (bodyTop + ys[k] - 24 <= line) i = k; else break; }
    if (i === cur && !force) return; cur = i; const r = seq[i];
    body.querySelectorAll('.tl-row.now').forEach(el => el.classList.remove('now'));
    body.querySelector(`.tl-row[data-i="${i}"]`)?.classList.add('now');
    document.querySelectorAll('#tl-prog i').forEach((el, k) => { el.classList.toggle('done', k < i); el.classList.toggle('now', k === i); });
    const nPre = seq.filter(x => x.pre).length;
    document.getElementById('tl-pos').textContent = r.pre ? `Backstory ${i + 1} of ${nPre}` : `Beat ${pad2(r.n)} of ${beats.length} · ${ACTS[r.act] || ''}`;
    const play = document.getElementById('tl-play'), dot = document.querySelector(`#tl-svg .dot[data-i="${i}"]`);
    if (play && dot) { play.setAttribute('transform', `translate(0 ${ys[i]})`); play.querySelector('circle').setAttribute('cx', dot.getAttribute('cx')); play.style.color = r.universes[0] ? col(r.universes[0]) : '#fff'; }
  }
  function jump(i) {
    const el = document.querySelector(`.tl-row[data-i="${i}"]`); if (!el) return;
    const top = panel.scrollTop + el.getBoundingClientRect().top - panel.getBoundingClientRect().top - stickyH() - 14;
    panel.scrollTo({ top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  function bind(rerender) {
    const root = document.getElementById('tl'); if (!root) return; cur = -1;
    root.querySelectorAll('[data-tl-order]').forEach(b => b.onclick = () => { if (st.order === b.dataset.tlOrder) return; st.order = b.dataset.tlOrder; const y = panel.scrollTop; rerender(); panel.scrollTop = Math.min(y, document.getElementById('tl-body').offsetTop); });
    root.querySelectorAll('[data-tl-world]').forEach(b => b.onclick = () => { st.world = st.world === b.dataset.tlWorld ? '' : b.dataset.tlWorld; paint(); const i = seq.findIndex(match); if (st.world && i >= 0) jump(i); });
    root.querySelector('#tl-who').onchange = (e) => { st.who = e.target.value; paint(); const i = seq.findIndex(match); if (st.who && i >= 0) jump(i); };
    root.querySelectorAll('[data-tl-act]').forEach(b => b.onclick = () => jump(seq.findIndex(r => r.act === +b.dataset.tlAct)));
    root.querySelector('#tl-prog').onclick = (e) => { const t = e.currentTarget.getBoundingClientRect(); jump(Math.max(0, Math.min(seq.length - 1, Math.floor((e.clientX - t.left) / t.width * seq.length)))); };
    ro?.disconnect(); ro = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); }); ro.observe(document.getElementById('tl-body'));
    document.fonts?.ready?.then(draw);
    draw();
  }
  panel.addEventListener('scroll', () => { if (document.getElementById('tl')) track(false); }, { passive: true });

  return { html, bind, state: st, jump };
}
