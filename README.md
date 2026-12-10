# Solar System in Motion

A 3D solar system simulator, orrery and night-sky map that runs in the browser. It needs no install and no build step.

Created with Claude Opus 5.5 (Anthropic).

![The Solar System in the default view, with planet orbits, the asteroid belt and the Kuiper belt](docs/screenshot.jpg)

The live version is linked under **About**, at the top right of the repository page.

## What it does

- Shows the Sun, the eight planets, Pluto and 23 moons on their real orbits, for any date you pick.
- Runs time forwards or backwards at speeds from about 3.6 minutes to 5.5 years per second, or jumps to any date.
- Switches between a fit-to-screen view, true sizes, and true distances.
- Draws the night sky from any place and time, with constellations, the Sun's path and an atmosphere.
- Lists what is above the horizon tonight for a chosen place.
- Finds solar and lunar eclipses in the next four years, and opens the sky view from the best place to watch each one.
- Draws the path of totality or annularity on the globe from a day before to a day after a central solar eclipse, with the path's width and longest duration in the eclipse list.
- Places spacecraft from the ISS and JWST to Voyager 1, with NASA 3D models of 15 of them.
- Follows the Sun's path through the Milky Way, and shows named stars, nebulae and galaxies.
- Compares planet sizes, searches planets, moons, stars, galaxies, spacecraft and places by name, and has a guided tour.
- Shares any view as a link: the Share button copies one, and each eclipse in the list has its own.

| Saturn and its moons | Sky view |
|---|---|
| ![Saturn close up, with Titan, Rhea, Iapetus and other moons on their orbits](docs/saturn.jpg) | ![Night sky from New York with constellations and the list of planets above the horizon](docs/sky.jpg) |

## Links to a view

The page address records what is on screen, so it can be bookmarked or sent. **Share** copies the link (on phones it opens the share sheet). Examples:

- [https://michaelthomasj.github.io/solar-system-in-motion/?focus=Saturn](https://michaelthomasj.github.io/solar-system-in-motion/?focus=Saturn): Saturn and its moons, now
- [https://michaelthomasj.github.io/solar-system-in-motion/?eclipse=2027-08-02](https://michaelthomasj.github.io/solar-system-in-motion/?eclipse=2027-08-02): the 2 August 2027 total solar eclipse, in Sky view from where it is greatest
- [https://michaelthomasj.github.io/solar-system-in-motion/?t=2027-08-02T10:07Z&view=sky&lat=25.69&lon=32.64&zone=Africa/Cairo&place=Luxor&focus=Sun&paused](https://michaelthomasj.github.io/solar-system-in-motion/?t=2027-08-02T10:07Z&view=sky&lat=25.69&lon=32.64&zone=Africa/Cairo&place=Luxor&focus=Sun&paused): the same eclipse from Luxor
- [https://michaelthomasj.github.io/solar-system-in-motion/?craft=Voyager%201&t=1990-02-14T04:48Z&paused](https://michaelthomasj.github.io/solar-system-in-motion/?craft=Voyager%201&t=1990-02-14T04:48Z&paused): Voyager 1 on 14 February 1990
- [https://michaelthomasj.github.io/solar-system-in-motion/?view=galaxy](https://michaelthomasj.github.io/solar-system-in-motion/?view=galaxy): the Milky Way view

| Parameter | Meaning |
|---|---|
| `t` | Date and time in UTC, for example `2027-08-02T10:07Z`. Without it the view opens at the current time. |
| `view` | `sky` or `galaxy`. The default is the space view. |
| `focus` | A body to fly to, or to look at in Sky view: `Saturn`, `Moon`, `Titan`, `Halley` |
| `craft` | A spacecraft to fly to: `Voyager 1`, `JWST`, `ISS` |
| `place` | A preset place (`Tokyo`), or the label of a custom place |
| `lat`, `lon` | A custom place, in degrees (north and east positive) |
| `zone`, `tz` | Its time zone: an IANA name such as `Africa/Cairo`, or a fixed offset in hours |
| `scale` | `1` true sizes, `2` true distances, `3` true scale |
| `speed` | Speed slider position, 0 to 100 |
| `rev`, `paused` | Time runs backwards; time is stopped |
| `eclipse` | The date of an eclipse. It opens in Sky view from where the eclipse is greatest, or in space with `view=space`. |

A link built from "My location" rounds the position to 0.1° (about 10 km). The app ignores a value it cannot read and opens the rest of the link.

## Running it

Serve the folder over HTTP and open `index.html`, for example:

```
python -m http.server
```

Opened straight from disk, the app still runs, but browsers block WebGL from reading local image files. It then draws procedural planet maps and turns the 3D spacecraft models off, and says so in the footer.

Nothing is fetched from other servers. three.js, its loaders, the mesh decoder and the fonts are all in the folder.

## Layout

| Path | Contents |
|---|---|
| `index.html` | Page markup and the script list. The order of the scripts matters: each one uses names defined by the ones before it. |
| `css/app.css` | Layout and colours. |
| `css/fonts.css` | Syne, Instrument Sans and IBM Plex Mono as embedded WOFF2. |
| `js/ephemeris.js` | Time scales (ΔT), planet and moon positions, precession, rotation models, eclipse search. Needs only THREE's vector maths, so the tests load it without a page. |
| `js/share.js` | Reads a link when the page opens, keeps the address up to date, and builds links for Share. |
| `js/*.js` (others) | Scene, textures, bodies, UI, sky view, eclipses panel, deep sky, galaxy view, spacecraft, panels, frame loop. `start.js` runs last and starts the frame loop. |
| `js/data/` | Star catalogue, land map, the built-in 2K Moon map, and `satellites.js` (generated moon and Pluto elements). |
| `js/vendor/` | three.js r128 (`three.min.js`, `OrbitControls.js`, `GLTFLoader.js`) and the meshoptimizer 1.3.0 decoder. Licences in `LICENSE.txt`. |
| `tex/` | Planet and Moon maps at 2K, 4K and 8K. Only one 8K map is kept in GPU memory at a time. |
| `models/` | NASA 3D Resources spacecraft. Each is a glTF file plus its geometry as base64 text (`*.geometry.txt`), compressed with `gltfpack -c` (EXT_meshopt_compression). |
| `test/` | Ephemeris regression tests and the browser smoke test. |
| `docs/` | Screenshots for this README and for link previews. |
| `tools/` | Scripts that regenerate the test reference data. |

The scripts are classic scripts, not ES modules, because module scripts do not load from `file://`.

## Accuracy

| Quantity | Method | Checked against |
|---|---|---|
| Planets | JPL Keplerian elements with rates, Table 2a/2b (Standish), valid 3000 BC – AD 3000 | astropy/ERFA (`test/reference.js`, once generated) |
| Pluto | Mean elements with rates and two periodic terms, fitted to JPL DE441 (`tools/fit_satellites.py`) | JPL Horizons, AD 1000–3000: worst 0.23° longitude, 0.06° latitude |
| Moon | Meeus ch. 47 (main ELP terms) | NASA eclipse times, 2024–2027 |
| Eclipse paths | Moon's shadow traced across a spherical Earth at 1-minute steps; limits offset by the shadow radius across the track | Published path width and central duration, 4 eclipses 2024–2027 (NASA for 2024-04-08, Wikipedia for the others): width within +4.6% (worst 2026-08-12, Sun low over Iceland), duration within 2 s |
| 22 moons (all except ours) | Mean elements fitted to JPL Horizons in each moon's reference plane, with precessing node and periapsis. Periodic terms where needed: Mimas–Tethys resonance (Mimas ±43°, 70.7 yr), Miranda, and the Sun's pull on Nereid (`tools/fit_satellites.py`, output `js/data/satellites.js`) | JPL Horizons, 1900–2100, on dates not used in the fit: worst 0.65° (Enceladus); 18 of 22 within 0.3° |
| ΔT | Espenak & Meeus polynomials, observed values 2005–2025 | Observed ΔT 2000 and 2020; continuity at every join |
| Precession | IAU 1976 (Lieske) | astropy FK5 (`test/reference.js`, once generated) |

## Tests

```
node test/run-node.js
```

or open `test/index.html` in a browser. Each check reports pass, FAIL or NOT RUN. NOT RUN means a reference file is missing, which is never counted as a pass. The Node runner exits with code 1 if any check fails.

The reference data are generated, not hand-edited:

```
python tools/make_reference.py            # needs astropy; writes test/reference.js
python tools/make_horizons_reference.py   # queries JPL Horizons; writes test/horizons.js
python tools/fit_satellites.py CACHE_DIR  # refits moon and Pluto elements from Horizons; writes js/data/satellites.js
```

Tolerances are in the `TOL` table at the top of `test/ephemeris.test.js`.

### Browser smoke test

`test/smoke.mjs` opens the site in headless Chromium at desktop size (1400 × 900) and as an iPhone 13 (touch). It uses Tonight, Eclipses, Sky view, the Milky Way, every tour stop, a drag over the pole, the phone menu and controls sheet, a spacecraft model and a shared eclipse link. It fails on any uncaught page error, console error, failed request, missing file or request to another site. The page is served from the repository folder through Playwright, so no web server is needed.

```
npm install --no-save playwright
npx playwright install --with-deps chromium
node test/smoke.mjs                    # or --channel=msedge to use an installed Edge
```

Screenshots of failed checks go to `test-results/`. CI runs both test suites on every push and pull request.

## Rebuilding the models

The models were packed with gltfpack 1.3 (`npm install gltfpack`):

```
gltfpack -i in.gltf -o out.gltf -tr -c
```

`-tr` keeps the original texture files. The packed `.bin` is then base64-encoded into `<name>.geometry.txt`, and the buffer `uri` in the JSON is renamed to match. The app's loader (`loadCraftModel` in `js/models.js`) inlines it as a data URI.

## Credits

- Planet maps: [Solar System Scope](https://www.solarsystemscope.com/textures/) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), based on NASA mission data; resized and converted to JPEG.
- Mars: NASA/USGS Viking MDIM2.1.
- Earth: NASA Blue Marble Next Generation.
- Moon: NASA LRO (SVS CGI Moon Kit).
- Stars: Hipparcos, via d3-celestial by Olaf Frohn (BSD 3-Clause, `js/data/LICENSE-d3-celestial.txt`).
- Spacecraft models: NASA 3D Resources.
- three.js r128 (MIT) and meshoptimizer (MIT): `js/vendor/LICENSE.txt`.
- Fonts: SIL Open Font License 1.1 (`css/fonts-LICENSE.txt`).

## Licence

The project's own code is under the MIT licence (`LICENSE`). Each bundled library, font and data set keeps its own licence, listed above.

NASA images and models are used under NASA's media guidelines, which ask for credit to NASA. This project is not affiliated with or endorsed by NASA.
