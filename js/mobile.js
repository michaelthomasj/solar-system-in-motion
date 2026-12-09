// Phone layout state. Sets classes on <body> for the header menu (m-menu), the controls sheet (m-more)
// and the details sheet (m-full expanded, m-hide closed), and measures the control bar for the sheet's
// position. Every style that reads these classes sits inside the phone media query in app.css, so on
// wider screens they change nothing.
(() => {
  const PHONE = matchMedia('(max-width: 700px), (max-height: 500px) and (hover: none)');
  const body = document.body, info = $('info'), deck = document.querySelector('.deck');
  const menuBtn = $('mMenu'), moreBtn = $('mMore');
  const has = c => body.classList.contains(c), set = (c, on) => body.classList.toggle(c, on);

  // At most one of the header menu and the controls sheet is open; the details sheet steps aside for either
  function open(which){
    set('m-menu', which === 'menu'); set('m-more', which === 'more');
    menuBtn.setAttribute('aria-expanded', String(which === 'menu'));
    moreBtn.setAttribute('aria-expanded', String(which === 'more'));
  }
  menuBtn.addEventListener('click', () => open(has('m-menu') ? null : 'menu'));
  moreBtn.addEventListener('click', () => open(has('m-more') ? null : 'more'));

  // Tapping the details title expands or collapses the sheet; ✕ closes it until something new is selected
  info.addEventListener('click', e => { if(PHONE.matches && e.target.closest('h2')) set('m-full', !has('m-full')); });
  $('mInfoClose').addEventListener('click', () => { set('m-hide', true); set('m-full', false); });

  // The panel is rebuilt every second; only a new title counts as a new selection. A panel opened from the
  // menu (Tonight, Eclipses, Sky view, Milky Way) opens expanded, since its content is the point.
  let title = null;
  new MutationObserver(() => {
    const h = info.querySelector('h2'), t = h ? h.textContent : '';
    if(t === title) return;
    const fromMenu = has('m-menu'); title = t;
    set('m-hide', false); set('m-full', PHONE.matches && fromMenu);
    if(PHONE.matches) open(null);
  }).observe(info, {childList: true});

  // Choosing something shows its details even when it is the object already selected, whose title does not
  // change, so the observer above does not see it. Covers labels, search (click or Enter), planet and moon
  // buttons, and taps on a body in the scene (below). The menu or More sheet closes so the details are visible.
  function chosen(){ set('m-hide', false); if(PHONE.matches) open(null); }
  document.addEventListener('click', e => { if(e.target.closest('.lbl, #searchList button, .chip, .moonlist button')) chosen(); }, true);
  $('searchIn').addEventListener('keydown', e => { if(e.key === 'Enter') chosen(); }, true);

  // A tap on empty space in the scene (not a drag) closes the menus and collapses the details. A tap on a body
  // selects it (main.js), so it also brings a closed sheet back.
  let down = null;
  const canvas = $('scene'), pick = new THREE.Raycaster();
  canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', e => {
    if(!down || !PHONE.matches) return;
    if(Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 8){
      open(null); set('m-full', false);
      if(!skyMode && !galMode){
        const r = canvas.getBoundingClientRect();
        pick.setFromCamera({x: (e.clientX - r.left)/r.width*2 - 1, y: -(e.clientY - r.top)/r.height*2 + 1}, camera);
        if(pick.intersectObjects(pickables, false).length) chosen();
      }
    }
    down = null;
  });
  addEventListener('keydown', e => { if(e.key === 'Escape' && PHONE.matches){ open(null); set('m-full', false); } });

  // Keeps the details sheet and the tour card just above the control bar, whatever its height
  const root = document.documentElement.style;
  new ResizeObserver(() => root.setProperty('--deckH', deck.offsetHeight + 'px')).observe(deck);
  PHONE.addEventListener('change', () => { open(null); set('m-full', false); set('m-hide', false); });
})();
