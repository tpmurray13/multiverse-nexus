# Multiverse Nexus — shared research schema

All research files go in `/home/user/workspace/multiverse/research/` as valid UTF-8 JSON (validate with `python3 -m json.tool`).
Today is Dec 18, 2026. Avengers: Doomsday released Dec 18, 2026 (previews Dec 17). Use web search — do NOT rely on memory for facts (cast, dates, box office, scores, 2025–2026 releases).
All prose must be ORIGINAL wording (no copied synopsis text, no quotes longer than a few words). Keep text tight.
Every file has top-level `{"items": [...], "sources": [{"title","url"}]}` unless stated otherwise.

## ID conventions (kebab-case, ASCII)
### Universe IDs (fixed)
earth-616 (main MCU / "Sacred Timeline"), earth-828 (Fantastic Four: First Steps), earth-10005 (Fox X-Men films / Deadpool), earth-838 (Illuminati, Multiverse of Madness), earth-96283 (Raimi Spider-Man), earth-120703 (Webb Amazing Spider-Man), ssu (Sony Venom-verse), tva (outside time), void (The Void), quantum-realm, branch-2012 (Loki escapes w/ Tesseract), branch-2014 (Thanos leaves for 2023), branch-steve (timeline where Steve Rogers lived with Peggy), what-if (animated multiverse, grouped), other (misc). If you truly need another, use `earth-NNNN` or a short descriptive slug and mention it in your report.

### Title IDs (films/series). Use exactly these; for anything not listed use kebab-case of title (series seasons get `-s1`, `-s2`).
Phase 1: iron-man, the-incredible-hulk, iron-man-2, thor, captain-america-the-first-avenger, the-avengers
Phase 2: iron-man-3, thor-the-dark-world, captain-america-the-winter-soldier, guardians-of-the-galaxy, avengers-age-of-ultron, ant-man
Phase 3: captain-america-civil-war, doctor-strange, guardians-of-the-galaxy-vol-2, spider-man-homecoming, thor-ragnarok, black-panther, avengers-infinity-war, ant-man-and-the-wasp, captain-marvel, avengers-endgame, spider-man-far-from-home
Phase 4: wandavision, the-falcon-and-the-winter-soldier, loki-s1, black-widow, what-if-s1, shang-chi, eternals, hawkeye, spider-man-no-way-home, moon-knight, doctor-strange-in-the-multiverse-of-madness, ms-marvel, thor-love-and-thunder, she-hulk, werewolf-by-night, black-panther-wakanda-forever, guardians-holiday-special
Phase 5: ant-man-and-the-wasp-quantumania, guardians-of-the-galaxy-vol-3, secret-invasion, loki-s2, the-marvels, what-if-s2, echo, deadpool-and-wolverine, agatha-all-along, what-if-s3, captain-america-brave-new-world, daredevil-born-again-s1, thunderbolts, ironheart
Phase 6: the-fantastic-four-first-steps, eyes-of-wakanda, marvel-zombies, wonder-man, daredevil-born-again-s2, spider-man-brand-new-day, vision-quest (verify what actually released in 2026 and add anything missing), avengers-doomsday
Legacy Fox: x-men, x2, x-men-the-last-stand, x-men-origins-wolverine, x-men-first-class, the-wolverine, x-men-days-of-future-past, deadpool, x-men-apocalypse, logan, deadpool-2, dark-phoenix, the-new-mutants, fantastic-four-2005, fantastic-four-rise-of-the-silver-surfer
Legacy Sony: spider-man-2002, spider-man-2, spider-man-3, the-amazing-spider-man, the-amazing-spider-man-2, venom, venom-let-there-be-carnage, morbius, venom-the-last-dance
Other legacy that matter to the multiverse (e.g. blade, daredevil-2003, elektra) — kebab-case title.

### Character IDs
kebab-case of the civilian/real name when one is commonly known (tony-stark, steve-rogers, sam-wilson, bucky-barnes, peter-parker, wanda-maximoff, stephen-strange, yelena-belova, reed-richards, sue-storm, johnny-storm, ben-grimm, victor-von-doom, charles-xavier, erik-lehnsherr, scott-summers, hank-mccoy, kurt-wagner, raven-darkholme, remy-lebeau, wade-wilson, logan, bob-reynolds, john-walker, alexei-shostakov, ava-starr, scott-lang, cassie-lang, joaquin-torres, shang-chi, shuri, mbaku, namor, namora, kamala-khan, carol-danvers, bruce-banner, clint-barton, natasha-romanoff, nick-fury, tchalla, peter-quill ...), otherwise the common name (thor, loki, thanos, vision, groot, rocket, gamora, nebula, drax, mantis, ultron, hela, kang, sylvie, mobius, he-who-remains, galactus, silver-surfer-shalla-bal ...).
Variants living in another universe: append a universe tag, e.g. peter-parker-raimi, peter-parker-webb, stephen-strange-838, reed-richards-838, charles-xavier-838, gamora-2014, loki-2012 (the series Loki — treat `loki` as the series/TVA Loki and `loki-616` as the one killed in Infinity War), logan-dw (the Wolverine variant from Deadpool & Wolverine), tony-stark is ONLY Iron Man (Doom is victor-von-doom).

### Team IDs
avengers, new-avengers (ex-Thunderbolts), fantastic-four, x-men, guardians, wakanda, talokan, tva, illuminati, eternals, revengers, young-avengers, shield, hydra, black-order, brotherhood, masters-of-mystic-arts, asgard, ten-rings, defenders, kang-council, midnight-sons, thunderbolts (use new-avengers), other slugs as needed.

## File schemas
### titles_*.json  → items: 
{ "id", "title", "kind": "film"|"series"|"special"|"animated", "franchise": "mcu"|"fox"|"sony"|"other",
  "saga": "Infinity"|"Multiverse"|"Legacy", "phase": 1-6|null, "release_date": "YYYY-MM-DD", "in_universe_year": number (primary year the story takes place; e.g. 1943, 2012, 2023, 2025; use best accepted MCU timeline placement), "in_universe_note": short string if it spans eras,
  "universes": [universe ids, primary first], "director": string (showrunner/head writer for series), "runtime_min": number (films) | "episodes": number (series),
  "box_office_usd": number|null (worldwide gross), "budget_usd": number|null, "rt_critics": number|null (Rotten Tomatoes %), "rt_audience": number|null,
  "logline": one original sentence, "summary": 2–4 original sentences of what happens (spoilers OK for anything before Doomsday),
  "key_events": [3–6 short bullet strings of consequences that matter later], "post_credits": short string|null,
  "leads_to": [title ids this directly sets up], "doomsday_relevance": 0-3 (3 = essential homework), "doomsday_why": short string|null,
  "multiverse_role": short string|null (how it touches time travel / branches / other universes) }

### characters_*.json → items:
{ "id", "name" (hero/common name, e.g. "Iron Man"), "real_name", "actor" (primary; note recasts in bio), "home_universe": universe id, "species": e.g. Human/Mutant/Asgardian/Celestial/Android,
  "teams": [team ids], "category": "hero"|"villain"|"antihero"|"ally"|"cosmic"|"variant",
  "status_pre_doomsday": "alive"|"dead"|"unknown"|"retired"|"displaced"|..., "status_note": short string (where we last saw them BEFORE Doomsday),
  "first_title": title id, "titles": [title ids they appear in, incl. cameos], "powers": [short strings],
  "bio": 2–4 original sentences of their arc so far (pre-Doomsday), "importance": 1-5 (5 = pillar character),
  "links": [ { "to": character id, "type": "family"|"romance"|"ally"|"mentor"|"enemy"|"variant"|"team"|"creator"|"killed"|"successor", "note": few words } ] (4–10 strongest links each),
  "universe_crossings": [ { "to": universe id, "title": title id, "note": few words } ] (only if they have travelled between universes/timelines) }

### universes.json, events.json, doomsday.json — described in the individual briefs.
