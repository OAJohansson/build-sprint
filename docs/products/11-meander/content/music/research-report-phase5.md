# Music corpus and genre skeleton, phase 5 slice 2: build report

## Counts
- Corpus: 405 Wikipedia articles in `corpus/` (13 MB of plain text). 82 are genre articles and 323 are artist (or song) articles. That covers the 20 new genres and their 6 companion articles, 56 re-fetched phase 4 genre articles, 212 re-fetched phase 4 artists and 111 new artists.
- `index.json`: 405 URLs, each with its file, title, kind and section list.
- `genres.json`: `genres` has 20 new genres with 98 artists (4–5 each) and 60 landmark recordings (3 each). `extensions` has 1 entry (trap-music, for the drill hallmark). `left_out` lists 15 links that were looked at and not added. Each genre has `origin_years` and `origin_place`, each with a `{url, section, quote}` source. Each artist has `named_in` (where the genre article names them) and `infobox` hints (birth/death dates and places, years active, origin).
- `links.json`: 57 links, each with at least one new-genre end. 53 are "stated in prose" and 4 are "infobox only". 31 are grew_out_of, 24 fused_with and 2 reacted_against.
- `tools/build.py`: 332 source checks, 0 errors, 0 warnings.
- `tools/validate_full.py` on the phase 4 `docs/products/11-meander/content/music/full.json`: 49 cards, 4,143 sources checked, 6 errors, 46 warnings. All 6 errors are on the Dancehall card. Wikipedia renamed the heading "Early developments - Early 1970s" to "Early developments: Early 1970s" after phase 4. The 46 warnings are hallmark titles and link labels outside the brief's 2–4 words.

## Format notes
- Same line format as phase 4: `[Section] paragraph`, lead `[intro]`, innermost heading for nested sections, `[Infobox] field: value` lines first. See also, References, External links, Notes, Further reading, Bibliography and similar sections are dropped.
- **Two converters.** The 20 new genre articles, their companions and 43 phase 4 genre articles were saved from the Parsoid HTML (REST API). Every other genre article and all artists were saved from batched wikitext (`"via": "wikitext"` in `fetched.jsonl`) by a converter in `tools/wikitext.py`, because the REST API rate-limited us (see Fetching). The wikitext text is slightly cleaner (no footnote markers) but expands only common templates. A rare template's text (some `{{lang}}`, `{{convert}}` or `{{nihongo}}` forms) can be missing or shortened. If a quote "should" be there and isn't, check the HTML version on Wikipedia.
- Infobox field names are the same in both paths ("Stylistic origins", "Cultural origins", "Derivative forms", "Fusion genres", "Years active", `birth_date`/`death_date` as ISO where the infobox uses a birth-date template). Some artist infoboxes give raw text dates ("15 December 1940", "February 12, 1885"), and older composers often have none. The `infobox` hints in genres.json are only a convenience: writers must cite the article.
- Section names follow today's Wikipedia headings, which can differ from what phase 4 saw. `corpus_lib.check` now accepts a section name that differs only in whitespace, dashes or quote marks (e.g. a doubled space, or an em dash for an en dash). Anything else must match exactly.
- The validator also checks that every quote sits inside one section (normalised for case, whitespace, curly quotes and dashes).

## Genre list: merges and drops
The 20 new nodes follow L77:
- classical: baroque-music, classical-period-music, romantic-music, 20th-century-classical-music, minimal-music.
- electronic: deep-house, acid-house, tech-house, eurodance, trip-hop, french-house.
- caribbean-latin: regional-mexican-music, cumbia, latin-pop.
- pop: hindi-film-music, j-pop.
- rock: psychedelic-rock.
- roots: ragtime, swing-music, bebop.

Merges:
- **Drill folded into Trap (L77)**: Drill music and UK drill are saved as `also_covers` under the `extensions` entry for trap-music, not as a node. It has 6 candidate artists (the trap card has 4, so a writer can add at most 1), one landmark recording ("I Don't Like", 2012) and 6 `facts` quotes for the hallmark (trap → drill, Lex Luger's influence, Young Chop as the defining producer, women in early drill, UK drill and grime).
- **Progressive rock folded into Psychedelic rock (L77)**: the node is named "Psychedelic rock (with prog)" and the Progressive rock article is its `also_covers`. King Crimson and Pink Floyd are the prog artists. The Dark Side of the Moon is the prog landmark album (In the Court of the Crimson King is already a rock-music card recording).
- **Modernism under 20th-century classical (L77)**: Modernism (music) is in `also_covers`. It is short (3 sections), so 20th-century classical music carries the node.
- **Cumbia** adds Cumbia (Colombia) and Mexican cumbia as `also_covers`. The main Cumbia article is a country-by-country survey that names almost no artists, so all 5 artists are named in the companion articles.
- **Filmi** redirects to Hindi film music. **Regional Mexican** redirects to Regional Mexican music.

## Thin coverage
- **Short genre articles**: Tech house (4.9k characters), Deep house (5.5k) and Latin pop (6.7k). Deep house has 5 sections and tech house 6. Their cards will lean on artist articles.
- **Few links**: Latin pop has 1 (pop → Latin pop) and Baroque has 2 (Baroque → Classical, Baroque → 20th-century via neoclassicism). Classical period, Romantic, Regional Mexican, Hindi film music and Cumbia have 2 each. Searches for more are listed under "Links found but left out".
- **Classical articles have no genre infobox.** Origin years and places come from prose. Baroque's place is "originated in Italy" from [History]. The 20th-century article gives no single birthplace, so the place cites Schoenberg in Vienna; read it as "Europe first".
- **Nine recordings have `year: null`** because no saved article gives one cleanly: The Four Seasons, the Surprise Symphony, Erlkönig, Tristan und Isolde, La Cumbia Cienaguera, La Pollera Colorá, Prende la Vela, One O'Clock Jump and Manteca. Some articles give context (Erlkönig performed in March 1821; Tristan written in exile 1849–1858; The Four Seasons in [Mantua and the Four Seasons]), but these are not the date the work was written.
- **Thin artist articles (under 4k characters)**: Terry Francis (866 characters: dates and one paragraph only), Whigfield, Motorbass, Marshall Jefferson, Katie Got Bandz, Kerri Chandler, Young Chop, Jamie Jones, DJ Pierre, Luis Carlos Meyer, Aniceto Molina, José Barros, James Scott, Bob Sinclar, Jacopo Peri, Mr. C and Étienne de Crécy. Writers will struggle to find 2 cited contributions for Terry Francis, Whigfield and Motorbass. Drop to 4 artists if needed.
- **Cumbia recordings are thin**: La Cumbia Cienaguera ("considered the first cumbia recorded outside Colombia"), La Pollera Colorá ("the well-known cumbia song", no performer given) and Lucho Bermúdez's first hit "Prende la Vela". None has a year. La Pollera Colorá has `artist: null`. Its composer is not named in the saved articles, and a Chilean recording by Amparito Jiménez is mentioned in Cumbia (Colombia) [Chile].

## Artists
- **Women included** (where the corpus names one): Clara Schumann (Romantic), Sofia Gubaidulina (20th-century), Pauline Oliveros (Minimalism), Kelli Hand (Deep house), Whigfield (Eurodance), Björk (Trip hop; Beth Gibbons is in Portishead), Selena (Regional Mexican), Gloria Estefan and Shakira (Latin pop), Asha Bhosle and Nazia Hassan (Hindi film), Namie Amuro and Hikaru Utada (J-pop), Jefferson Airplane (fronted by Grace Slick, who is not named in the psych article), Mary Lou Williams (Swing), Sarah Vaughan (Bebop) and Katie Got Bandz (drill extension).
- **No woman named in the genre article(s)**: Baroque, Classical period, Acid house, Tech house, French house, Cumbia and Ragtime. Notes:
  - Cumbia (Colombia) [Famous artists and groups] lists Margarita Vargas, but no article was saved. Carmen Rivero has no English article.
  - Deep house names DJ Heather, but she has no English article, so Kelli Hand stands in.
  - Gubaidulina is only a name in [Other notable 20th-century composers]. Her own article carries her card.
  - Lata Mangeshkar is not named in Hindi film music at all.
- **Origin pioneers for genres born elsewhere**: Jacopo Peri (wrote the first operas; Italy), Lucho Bermúdez, José Barros and Luis Carlos Meyer (Colombian cumbia, with Meyer taking it to Mexico), Charanjit Singh (1982 TB-303 ragas, which came before acid house), Larry Heard (Chicago, for deep house as it spread), Ben Harney (first published rag, 1895) and Kyu Sakamoto (1961, J-pop's roots). Missing pioneers:
  - Acid house: Sleezy D has no article, so he appears only as the artist of "I've Lost Control".
  - Tech house: no Detroit or Chicago pioneer is named. The article names only the London scene (Mr C, Terry Francis).
- **Baby Ford was dropped from Acid house.** The genre article calls the "Oochy Koochy" producer "Peter Ford", but his article names him Peter Frank Adshead, so the match was not safe.
- **Shared with phase 4 cards**: Marshall Jefferson (house), Kelli Hand (techno) and Charlie Parker (jazz). Writers should give them a different angle on the new card. Sgt. Pepper is the Beatles' artist recording on the rock card and is also a psych landmark here. "Alexander's Ragtime Band" appears as an artist recording on the traditional pop card.
- **Recordings by artists not in the artist list** (allowed, but writers should name them carefully): Weber's Der Freischütz, Sleezy D, Acraze, Meduza, Stardust (song article only, no band article), Eslabón Armado with Peso Pluma, Nadeem–Shravan's Aashiqui, the Beatles, Irving Berlin and Coleman Hawkins ("Woody'n You", the first formal bebop recording).
- **DJ Shadow** is named in Trip hop because the term "trip hop" was coined about him (1994 Mixmag). His article backs this up in [Early years (1989–1995)]. Endtroducing..... (1996) is his debut album.

## Links found but left out
Also listed in `genres.json` → `left_out`:
- **Minimalism → techno/house**: Minimal music [In popular music] says the likeness "could easily be accidental". Only The Orb (ambient) is named as a clear case, so the ambient link stays and these do not.
- **Minimalism → rock/pop**: the Velvet Underground and A Rainbow in Curved Air are single-act crossovers, and rock and pop are older than minimalism.
- **Acid house → techno**: the acid house intro lists techno among the styles it influenced, but techno is as old or older.
- **Acid house → drum and bass**: the intro names jungle. Jungle is folded into the d&b node, but no source says acid house → d&b directly.
- **Eurodance ↔ trance**: Trance [Subgenres] only says Eurodance is "closely related to uplifting trance".
- **Reggaeton → Latin pop**: only Shakira's "reggaeton-influenced" "Chantaje", and reggaeton is the newer genre.
- **Salsa/son cubano ↔ cumbia**: cumbia "almost disappeared in Colombia" after salsa arrived, which is competition, not influence. Mexican cumbia lists Cuban son and salsa among many rhythms. Son is older than cumbia's spread.
- **J-pop ↔ K-pop**: K-pop [Etymology] only says the term is the Korean equivalent of J-pop.
- **Hindi film music → acid house** (Charanjit Singh): House music [Influences and precursors] says his album "is not known to have had any influence on the genre".
- **Psychedelic rock → soul/funk** (psychedelic soul): both are older than psych.
- **Prog → synth-pop**: only in the Progressive rock infobox. Synth-pop's own article credits Krautrock.
- **Swing → country** (western swing): country is older.
- **Blues ↔ ragtime**: Ragtime's infobox lists blues, and its intro says ragtime influenced Piedmont blues. Both date from the 1890s, so the direction is unclear.
- **Grime/UK garage → trap (via UK drill)**: drill sits inside the trap node, and grime is newer than trap. Use it in the drill hallmark text instead ("without grime...there would be no UK drill").

## Links to read with care
- **Direction exceptions** (from-node newer than to-node, kept on purpose and allowed in `build.py` `DIRECTION_OK`): disco → Hindi film music and rock → Hindi film music (filmi absorbed disco and rock from the 1960s–80s; the node itself dates from 1931), and trap → Regional Mexican (corridos tumbados in the 2020s). Without them Hindi film music would have no links. Drop them if the older → newer rule is strict.
- **Cumbia → Regional Mexican**: both are old traditions (the build gives both 1600 as a start year). The link rests on Mexican cumbia fusing Colombian cumbia with mariachi, norteño and banda.
- **Romantic → 20th-century classical is reacted_against** ("Many composers reacted to the Post-Romantic and Impressionist styles"; neoclassicism was "a repudiation of ... late Romanticism"). Grew_out_of would also be defensible, since the century opened "characteristically late Romantic in style". The source list cites both.
- **Classical → Romantic is reacted_against** ("used in opposition to the restraint and formality of Classical models"). Romantic music also grew from Beethoven, which writers can mention in the text.
- **20th-century classical → minimalism** cites Nyman's view that minimalism was "a reaction to and made possible by" serialism and indeterminism. It is kept as grew_out_of because minimalism is part of 20th-century music.
- **Bebop → hip-hop** rests on A Tribe Called Quest and Guru citing bebop, which is a later-artists claim and not a genre origin.
- **Acid house → trip hop** comes from one list in the acid house intro. The trip hop article doesn't mention acid house.
- **Ragtime → swing** and **tech house → French house** are infobox only. **Deep house → tech house** is infobox only (both infoboxes).
- **Cumbia → reggaeton** is infobox only (reggaeton's fusion "cumbiatón").
- **Jazz → psychedelic rock** cites Coltrane records as "source material" for psych players plus the infobox.
- **Phase 4 cards get new links.** links.json touches 25 old nodes (most: house 5, jazz 5, disco 4, hip-hop 4, rock 3). Those cards' `links` lists need these links added when the map is rebuilt. `validate_full.py` only enforces the full link set for the new genres.

## Fetching
- MediaWiki APIs with User-Agent "meander-corpus/1.0" and no personal details. No Firecrawl or paid APIs.
- The REST HTML endpoint returned IP-wide 429s (Retry-After about 50 s) after about 80 pages, so the rest came as batched wikitext: `action=query&prop=revisions|pageprops`, 20 titles per request, with redirects and disambiguation resolved in the same call. Raw HTML and wikitext are kept in `raw/` for reconversion.
- Missing pages: DJ Heather, Sleezy D, Carmen Rivero, 67 (band). Redirects: Regional Mexican → Regional Mexican music, Filmi → Hindi film music, Colombian cumbia → Cumbia (Colombia), Tricky (musician) → Tricky (rapper), Stardust (band) → "Music Sounds Better with You" (song).
- **Tools** (run with `python3 -I`):
  - `tools/wp.py` fetches. `genre|artist [--wikitext] [--force] "Title"...` or `--file list.txt`, then `--reindex` rebuilds index.json from `fetched.jsonl`, and `--reconvert` rebuilds `corpus/` from `raw/`.
  - `tools/wikitext.py` converts wikitext.
  - `tools/kwc.py <slug-glob> <regex>` searches the corpus.
  - `tools/data.py` holds the curated genres, extensions, links and left-out notes.
  - `tools/build.py` writes genres.json and links.json and checks every quote, artist mention and link direction.
  - `tools/validate_full.py <file>` checks a writer's full.json-style card array. It checks the shape (recording kind "piece" accepted) and every cited url and section. For new genres it also checks that artists and recordings come from genres.json and that the links match links.json exactly. Flags: `--no-sources`, `--quiet`.
- **Second pass**: add titles to `tools/new-genres.txt` and `tools/new-artists.txt` and fetch them with `--wikitext`. Then add entries to `GENRES` (and start years to `START` in build.py) and rerun `build.py`.
