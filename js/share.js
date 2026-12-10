// Shareable links. The page address carries the view, so a copied address or the Share button reopens it.
//   t=2027-08-02T10:07Z     date and time, UTC                 view=sky | galaxy (default: space)
//   focus=Saturn            body to fly to, or to look at in Sky view          craft=Voyager 1
//   place=Tokyo             one of the preset places, or a custom place:
//   lat=25.69&lon=32.64     with zone=Africa/Cairo (IANA) or tz=2 (hours), and place=Luxor as its label
//   scale=0..3              Scale menu: fit to screen, true sizes, true distances, true scale
//   speed=0..100            Speed slider position          rev    time runs backwards    paused
//   eclipse=2027-08-02      opens that day's eclipse in Sky view, from where it is greatest (with view=space: in space)
// Values that do not parse are ignored, so a damaged link still opens the app.
(() => {
  const scaleSel = $('scaleSel'), DEFAULT_SPEED = speedEl.defaultValue, DEFAULT_PLACE = OBS.name;
  const DAY_MS = 86400000, MIN_MS = Date.UTC(1000, 0, 1), MAX_MS = Date.UTC(3001, 0, 1);
  const lower = s => (s || '').trim().toLowerCase();
  const bodyNamed = n => n ? Object.values(byName).find(b => lower(b.name) === lower(n)) || null : null;
  const craftNamed = n => n ? CRAFT.find(c => lower(c.name) === lower(n)) || null : null;
  const validZone = z => { try { new Intl.DateTimeFormat('en-US', {timeZone: z}); return true; } catch(e){ return false; } };
  const isoMinute = t => new Date(J2000 + t*DAY_MS).toISOString().slice(0, 16) + 'Z';

  // A date the viewer chose (a link, Go to date, an eclipse) stays in the address while time runs; the live
  // "now" does not, so a bookmark of the plain page still opens at the current time.
  let dateChosen = false;
  const setDate0 = setDate;
  setDate = ms => { dateChosen = Math.abs(ms - Date.now()) > 60000; setDate0(ms); };

  function readLink(){
    const q = new URLSearchParams(location.search);
    if(![...q.keys()].length) return;
    const num = k => { const v = parseFloat(q.get(k)); return isFinite(v) ? v : null; };

    const scale = q.get('scale');
    if(/^[0-3]$/.test(scale || '')){ scaleSel.value = scale; scaleSel.dispatchEvent(new Event('change')); }

    const lat = num('lat'), lon = num('lon'), preset = PRESETS.find(p => lower(p[0]) === lower(q.get('place')));
    if(lat !== null && lon !== null){
      const zone = q.get('zone'), tz = num('tz');
      // a label only: drop anything that could act as markup, since the name is also shown in panels
      OBS.name = (q.get('place') || '').replace(/[<>&"'`]/g, '').trim().slice(0, 60) || 'custom location';
      OBS.lat = +Math.max(-90, Math.min(90, lat)).toFixed(2); OBS.lon = +Math.max(-180, Math.min(180, lon)).toFixed(2);
      OBS.zone = zone && validZone(zone) ? zone : null;
      OBS.tz = tz !== null ? Math.max(-12, Math.min(14, tz)) : Math.round(OBS.lon/15);
      placePin();
    } else if(preset){ setPlace(preset); placePin(); }

    const ms = Date.parse(q.get('t') || '');
    if(isFinite(ms) && ms >= MIN_MS && ms < MAX_MS) setDate(ms);

    const view = lower(q.get('view'));
    if(view === 'sky') setSkyMode(true); else if(view === 'galaxy') setGalMode(true);

    const speed = num('speed');
    if(speed !== null){ speedEl.value = Math.max(0, Math.min(100, Math.round(speed))); setSpeed(); }
    if(q.has('rev')) setTimeDir(-1);
    if(q.has('paused')) setPlay(false);

    // An eclipse sets its own date, place and view; it is found with the app's eclipse search, not stored in the link
    const day = Date.parse((q.get('eclipse') || '') + 'T12:00Z');
    if(isFinite(day) && day >= MIN_MS && day < MAX_MS){
      const t = (day - J2000)/DAY_MS, e = findEclipses(t - 1.5, t + 1.5).sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t))[0];
      if(e){ goEclipse(e, view !== 'space'); dateChosen = true; }
      else toast(`No eclipse found on ${q.get('eclipse')}.`, 6);
    }

    const craft = craftNamed(q.get('craft')), b = bodyNamed(q.get('focus'));
    if(craft && !skyMode && !galMode) flyCraft(craft);
    else if(b && !galMode) focusOn(b);    // in Sky view this turns the view towards the body
  }

  // Parameters for the current view. exact: always include the date and the paused state (the Share button).
  function linkParams(exact){
    const p = new URLSearchParams();
    // A paused view at the present moment needs no date: the link then opens at the time it is opened
    const still = !playing && Math.abs(simT - (Date.now() - J2000)/DAY_MS) > 2/1440;
    if(exact || dateChosen || still) p.set('t', isoMinute(simT));
    if(skyMode) p.set('view', 'sky'); else if(galMode) p.set('view', 'galaxy');
    if(skyMode){
      const n = skySel === sunObj ? 'Sun' : skySel && skySel.b ? skySel.b.name : null;
      if(n) p.set('focus', n);
    } else if(!galMode && focus){
      if(focus.craft) p.set('craft', focus.craft.name);
      else if(focus.name !== 'Sun') p.set('focus', focus.name);
    }
    const preset = PRESETS.find(q => q[0] === OBS.name && q[1] === OBS.lat && q[2] === OBS.lon);
    if(preset){ if(preset[0] !== DEFAULT_PLACE) p.set('place', preset[0]); }
    else {
      // The viewer's own position is rounded to 0.1° (about 10 km) before it goes into a link others may see
      const mine = OBS.name === MY_LOC, r = mine ? 1 : 2;
      p.set('lat', OBS.lat.toFixed(r)); p.set('lon', OBS.lon.toFixed(r));
      if(OBS.zone) p.set('zone', OBS.zone); else p.set('tz', String(OBS.tz));
      if(!mine && OBS.name !== 'custom location') p.set('place', OBS.name);
    }
    if(scaleSel.value !== '0') p.set('scale', scaleSel.value);
    if(String(speedEl.value) !== (skyMode ? '7' : DEFAULT_SPEED)) p.set('speed', speedEl.value);
    if(timeDir < 0) p.set('rev', '');
    if(!playing && p.has('t')) p.set('paused', '');
    return p;
  }
  // URLSearchParams writes a flag as "rev="; the bare "rev" reads the same and is easier to type
  const query = p => p.toString().replace(/=(?=&|$)/g, '').replace(/%3A/g, ':').replace(/%2F/g, '/').replace(/\+/g, '%20');
  // Shown inside another page (the Claude artifact viewer), the page's own address is an internal one that
  // others cannot open, so links use the public address from <link rel="canonical">
  let framed = false; try { framed = window.top !== window; } catch(e){ framed = true; }
  const canonical = (document.querySelector('link[rel="canonical"]') || {}).href;
  const base = () => framed && canonical ? canonical : location.href.split(/[?#]/)[0];
  window.shareURL = (p = linkParams(true)) => base() + (p.toString() ? '?' + query(p) : '');

  // Phones open the system share sheet; elsewhere the link goes to the clipboard
  window.shareLink = url => {
    if(navigator.share && matchMedia('(hover: none)').matches){ navigator.share({title: document.title, url}).catch(() => {}); return; }
    // no blocking dialog: show the link so it can be selected and copied by hand
    const manual = () => toast(`Copy this link: ${url}`, 20);
    if(navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(url).then(() => toast('Link copied.', 3), manual);
    else manual();
  };
  window.eclipseURL = e => base() + '?eclipse=' + new Date(J2000 + e.t*DAY_MS).toISOString().slice(0, 10);
  $('shareBtn').addEventListener('click', () => shareLink(shareURL()));

  readLink();

  // Keep the address current without adding history entries. Every 2 s is well inside the browsers' limits on
  // replaceState (Safari allows 100 per 30 s).
  setInterval(() => {
    if(framed && canonical) return;   // the internal address is not worth updating
    const url = shareURL(linkParams(false));
    if(url !== location.href) try { history.replaceState(null, '', url); } catch(e){}
  }, 2000);
})();
