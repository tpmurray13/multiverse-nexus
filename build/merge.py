#!/usr/bin/env python3
"""Merge research JSON into site/data.js with validation."""
import json, glob, os, re, sys
R = os.path.join(os.path.dirname(__file__), '..', 'research')
OUT = os.path.join(os.path.dirname(__file__), '..', 'site', 'data.js')
def load(p):
    try:
        with open(p) as f: return json.load(f)
    except Exception as e:
        print('!! cannot load', p, e); return None
def items(d): 
    if d is None: return []
    return d['items'] if isinstance(d, dict) and 'items' in d else (d if isinstance(d, list) else [])
sources = []
def addsrc(d):
    if isinstance(d, dict):
        for s in d.get('sources', []) or []:
            if isinstance(s, dict) and s.get('url'): sources.append({'title': s.get('title') or s['url'], 'url': s['url']})
            elif isinstance(s, str) and s.startswith('http'): sources.append({'title': s, 'url': s})
ALIAS = {}
ap = os.path.join(os.path.dirname(__file__), 'aliases.json')
if os.path.exists(ap): ALIAS = json.load(open(ap))
def al(kind, i): return ALIAS.get(kind, {}).get(i, i)

titles = {}
for p in sorted(glob.glob(R + '/titles_*.json')):
    d = load(p); addsrc(d)
    for t in items(d):
        t['id'] = al('title', t['id'])
        if t['id'] in titles: print('dup title', t['id'], p); continue
        titles[t['id']] = t
chars = {}
for p in sorted(glob.glob(R + '/characters_*.json')):
    d = load(p); addsrc(d)
    for c in items(d):
        c['id'] = al('char', c['id'])
        if c['id'] in chars:
            print('dup char', c['id'], p)
            o = chars[c['id']]
            o['titles'] = sorted(set(o.get('titles', []) + c.get('titles', [])))
            seen = {l['to'] for l in o.get('links', [])}
            o.setdefault('links', []).extend(l for l in c.get('links', []) if l['to'] not in seen)
            continue
        chars[c['id']] = c
d = load(R + '/universes.json'); addsrc(d); universes = {u['id']: u for u in items(d)}
d = load(R + '/events.json'); addsrc(d); events = items(d)
d = load(R + '/teams.json'); addsrc(d); teams = {t['id']: t for t in items(d)}
doom = load(R + '/doomsday.json') or {}
addsrc(doom)
quick = load(os.path.join(os.path.dirname(__file__), 'quick.json')) or []
# Doomsday-only universes (hidden behind the spoiler shield)
for du in doom.get('universes_in_film', []) or []:
    uid = al('universe', du.get('id'))
    if uid and uid not in universes:
        universes[uid] = {'id': uid, 'name': du.get('designation') or uid, 'designation': du.get('designation') or uid, 'kind': 'universe', 'branches_from': None, 'branch_year': None,
                          'first_title': 'avengers-doomsday', 'titles': [], 'description': du.get('role'), 'status_pre_doomsday': 'unknown', 'status_note': None, 'notable_residents': [], 'spoiler': True}
# Doomsday timeline links become spoiler-gated nexus events
TL = {'incursion': 'incursion', 'travel': 'universe-crossing', 'branch': 'branch', 'destroyed': 'incursion', 'merge': 'merge'}
for i, tl in enumerate(doom.get('timeline_links', []) or []):
    note = tl.get('note') or ''
    events.append({'id': f'doomsday-link-{i+1}', 'name': (note.split(';')[0].split('.')[0][:58] or 'Doomsday event'), 'in_universe_year': 2026.72 + i * 0.012, 'release_order': 900 + i, 'title': 'avengers-doomsday',
                   'type': TL.get(tl.get('type'), 'universe-crossing'), 'from_universe': tl.get('from_universe'), 'to_universe': tl.get('to_universe'), 'characters': [],
                   'description': note, 'consequence': ('World destroyed.' if tl.get('type') == 'destroyed' else None), 'doomsday_relevance': 3, 'spoiler': True})

ANNOUNCED = ['Robert Downey Jr', 'Chris Evans', 'Chris Hemsworth', 'Pedro Pascal', 'Paul Rudd', 'Anthony Mackie', 'Florence Pugh', 'Vanessa Kirby', 'Ebon Moss-Bachrach', 'Wyatt Russell', 'Channing Tatum', 'Simu Liu', 'Hayley Atwell', 'Ian McKellen', 'Tom Hiddleston', 'James Marsden', 'Patrick Stewart', 'Joseph Quinn', 'Sebastian Stan', 'David Harbour', 'Letitia Wright', 'Lewis Pullman', 'Kelsey Grammer', 'Kathryn Newton', 'Danny Ramirez', 'Winston Duke', 'Alan Cumming', 'Hannah John-Kamen', 'Rebecca Romijn', 'Mabel Cadena', 'Tenoch Huerta', 'Iman Vellani', 'Owen Wilson', 'Alex Livinalli']
# --- Doomsday characters merge
for dc in doom.get('characters', []) or []:
    cid = al('char', dc['id']); dc['id'] = cid
    info = {k: dc.get(k) for k in ('role_in_doomsday', 'fate', 'fate_note', 'screen_time', 'team')}
    info['new_links'] = dc.get('new_links', [])
    if cid not in chars:
        print('doomsday-only char', cid)
        chars[cid] = {'id': cid, 'name': dc.get('name') or cid, 'real_name': dc.get('real_name'), 'actor': dc.get('actor'),
                      'home_universe': dc.get('home_universe') or 'other', 'species': None, 'teams': [dc['team']] if dc.get('team') else [],
                      'category': 'hero', 'status_pre_doomsday': 'unknown', 'status_note': None, 'first_title': 'avengers-doomsday',
                      'titles': [], 'powers': [], 'bio': None, 'importance': 2, 'links': [], 'universe_crossings': [], 'doomsday_only': True}
    c = chars[cid]
    info['announced'] = any(a in (dc.get('actor') or c.get('actor') or '') for a in ANNOUNCED) and not c.get('doomsday_only')
    c['doomsday'] = info
    if c.get('doomsday_only'): c['spoiler'] = True
    if 'avengers-doomsday' not in c.get('titles', []): c.setdefault('titles', []).append('avengers-doomsday')

# --- validate
def chk(kind, ref, pool, ctx):
    if ref not in pool: print(f'  unresolved {kind}: {ref}  ({ctx})'); return False
    return True
print('== validating')
for t in titles.values():
    t['universes'] = [al('universe', u) for u in t.get('universes') or ['earth-616']]
    t['universes'] = [u for u in t['universes'] if chk('universe', u, universes, 'title ' + t['id'])] or ['earth-616']
    t['leads_to'] = [x for x in (al('title', x) for x in t.get('leads_to') or []) if chk('title', x, titles, 'leads_to ' + t['id'])]
for c in chars.values():
    c['home_universe'] = al('universe', c.get('home_universe') or 'other')
    if not chk('universe', c['home_universe'], universes, 'char ' + c['id']): c['home_universe'] = 'other'
    c['titles'] = [x for x in dict.fromkeys(al('title', x) for x in c.get('titles') or []) if chk('title', x, titles, 'char ' + c['id'])]
    ft = al('title', c.get('first_title') or '')
    c['first_title'] = ft if ft in titles else (c['titles'][0] if c['titles'] else None)
    c['teams'] = [al('team', x) for x in c.get('teams') or []]
    for x in c['teams']:
        if x not in teams: teams[x] = {'id': x, 'name': x.replace('-', ' ').title(), 'universe': c['home_universe'], 'description': None, 'members': [], 'auto': True}
    L = []
    for l in c.get('links') or []:
        l['to'] = al('char', l['to'])
        if l['to'] != c['id'] and chk('char', l['to'], chars, 'link from ' + c['id']): L.append(l)
    c['links'] = L
    c['universe_crossings'] = [x for x in c.get('universe_crossings') or [] if chk('universe', al('universe', x.get('to')), universes, 'crossing ' + c['id'])]
    for x in c['universe_crossings']:
        x['to'] = al('universe', x['to']); x['title'] = al('title', x.get('title') or '')
        if x['title'] not in titles: x['title'] = None
    if c.get('doomsday'):
        c['doomsday']['new_links'] = [l for l in c['doomsday'].get('new_links') or [] if chk('char', al('char', l.get('to')), chars, 'doom link ' + c['id'])]
        for l in c['doomsday']['new_links']: l['to'] = al('char', l['to'])
for tm in teams.values():
    tm['members'] = [x for x in (al('char', m) for m in tm.get('members') or []) if chk('char', x, chars, 'team ' + tm['id'])]
    if tm.get('leader'): 
        tm['leader'] = al('char', tm['leader'])
        if tm['leader'] not in chars: tm['leader'] = None
    if tm.get('universe') not in universes: tm['universe'] = 'earth-616'
    if tm.get('first_title') not in titles: tm['first_title'] = None
# team membership from characters
for c in chars.values():
    for x in c['teams']:
        if c['id'] not in teams[x]['members']: teams[x]['members'].append(c['id'])
for u in universes.values():
    u['titles'] = [x for x in (al('title', t) for t in u.get('titles') or []) if chk('title', x, titles, 'universe ' + u['id'])]
    u['notable_residents'] = [x for x in (al('char', t) for t in u.get('notable_residents') or []) if chk('char', x, chars, 'universe ' + u['id'])]
    if u.get('branches_from') and u['branches_from'] not in universes: u['branches_from'] = None
    if u.get('first_title') not in titles: u['first_title'] = None
E = []
for e in events:
    e['title'] = al('title', e.get('title') or '')
    if not chk('title', e['title'], titles, 'event ' + e['id']): e['title'] = None
    e['from_universe'] = al('universe', e.get('from_universe') or 'earth-616')
    if not chk('universe', e['from_universe'], universes, 'event ' + e['id']): e['from_universe'] = 'earth-616'
    if e.get('to_universe'):
        e['to_universe'] = al('universe', e['to_universe'])
        if not chk('universe', e['to_universe'], universes, 'event ' + e['id']): e['to_universe'] = None
    e['characters'] = [x for x in (al('char', m) for m in e.get('characters') or []) if chk('char', x, chars, 'event ' + e['id'])]
    E.append(e)
# doomsday refs
for k, key in (('plot_beats', 'characters'),):
    for b in doom.get(k, []) or []:
        b[key] = [x for x in (al('char', m) for m in b.get(key) or []) if chk('char', x, chars, 'doom beat')]
        b['universes'] = [x for x in (al('universe', m) for m in b.get('universes') or []) if chk('universe', x, universes, 'doom beat')]
for t in doom.get('teams_in_film', []) or []:
    t['members'] = [x for x in (al('char', m) for m in t.get('members') or []) if chk('char', x, chars, 'doom team')]
for t in doom.get('deaths', []) or []:
    t['character_id'] = al('char', t.get('character_id')); chk('char', t['character_id'], chars, 'doom death')
for t in doom.get('setup_recap', []) or []:
    t['title_id'] = al('title', t.get('title_id')); chk('title', t['title_id'], titles, 'doom recap')
for t in doom.get('universes_in_film', []) or []:
    t['id'] = al('universe', t.get('id')); chk('universe', t['id'], universes, 'doom universes')
for t in doom.get('timeline_links', []) or []:
    for k in ('from_universe', 'to_universe'):
        if t.get(k): t[k] = al('universe', t[k]); chk('universe', t[k], universes, 'doom tl link')
RECAP_FIX = {'loki-s2': "Loki took the throne at the End of Time and became a living tree that holds every branch of the multiverse together."}
for t in doom.get('setup_recap', []) or []:
    if t.get('title_id') in RECAP_FIX: t['what_you_need_to_know'] = RECAP_FIX[t['title_id']]
doom.pop('characters', None)
seen = set(); S = []
for s in sources + (doom.get('sources') or []):
    if isinstance(s, dict) and s.get('url') and s['url'] not in seen: seen.add(s['url']); S.append({'title': s.get('title') or s['url'], 'url': s['url']})
doom.pop('sources', None)
data = {'universes': list(universes.values()), 'titles': list(titles.values()), 'characters': list(chars.values()),
        'teams': list(teams.values()), 'events': E, 'doomsday': doom, 'quick': quick, 'sources': S}
with open(OUT, 'w') as f:
    f.write('export const DATA = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')
print('== wrote', OUT, {k: (len(v) if isinstance(v, list) else 'obj') for k, v in data.items()}, os.path.getsize(OUT) // 1024, 'KB')
