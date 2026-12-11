// Progressive enhancement: content and controls never depend on motion.
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const motionAnimations = new Map();
function motionIn(element, { x = 0, y = 8, duration = 300, delay = 0, opacity = .35 } = {}) {
  if (!element) return;
  motionAnimations.get(element)?.cancel();
  if (reducedMotion.matches || typeof element.animate !== 'function' || element.contains(document.activeElement)) return;
  const animation = element.animate([
    { opacity, translate: `${x}px ${y}px` },
    { opacity: 1, translate: '0px 0px' }
  ], { duration, delay, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'backwards' });
  motionAnimations.set(element, animation);
  const cleanup = () => { if (motionAnimations.get(element) === animation) motionAnimations.delete(element); };
  animation.onfinish = cleanup;
  animation.oncancel = cleanup;
}
reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches) {
    for (const animation of motionAnimations.values()) animation.cancel();
    motionAnimations.clear();
  }
});

// Practice-only loading transition: show on click and on direct entry.
const practiceSplash = document.querySelector('.rth-practice-splash');
const splashRoot = document.documentElement;
const isPracticePath = path => /\/pages\/practicas\/[^/]+\.html$/i.test(path);
const isPracticeDetail = Boolean(document.querySelector('main.detail-page'));
let splashNavigating = false;
let splashTimer;
function resetPracticeSplash() {
  clearTimeout(splashTimer);
  splashNavigating = false;
  splashRoot.classList.remove('rth-practice-loading', 'rth-practice-ready');
}
if (practiceSplash) {
  if (isPracticeDetail && splashRoot.classList.contains('rth-practice-loading')) {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (!splashRoot.classList.contains('rth-practice-loading')) return;
      splashTimer = setTimeout(() => {
        splashRoot.classList.add('rth-practice-ready');
        splashTimer = setTimeout(resetPracticeSplash, 180);
      }, 260);
    }));
  }
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey || reducedMotion.matches) return;
    const link = event.target.closest('a[href]');
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    const destination = new URL(link.href, location.href);
    if (destination.origin !== location.origin || destination.protocol !== location.protocol ||
        !isPracticePath(destination.pathname) || destination.pathname === location.pathname) return;
    event.preventDefault();
    if (splashNavigating) return;
    splashNavigating = true;
    const title = link.querySelector('h3')?.textContent.trim() || link.dataset.practiceTitle || '';
    practiceSplash.querySelector('.rth-splash-title').textContent = title;
    splashRoot.classList.remove('rth-practice-ready');
    splashRoot.classList.add('rth-practice-loading');
    setTimeout(() => location.assign(destination.href), 180);
    splashTimer = setTimeout(resetPracticeSplash, 2400);
  }, true);
  window.addEventListener('pageshow', event => { if (event.persisted) resetPracticeSplash(); });
  window.addEventListener('pageswap', event => {
    if (splashNavigating) event.viewTransition?.skipTransition();
  });
  reducedMotion.addEventListener('change', () => { if (reducedMotion.matches) resetPracticeSplash(); });
}

// Progressive page navigation motion, with native cross-document transitions.
const pageMotionRoot = document.documentElement;
const pageMotionMain = document.querySelector('main');
const nativePageMotion = /^https?:$/.test(location.protocol) &&
  'onpageswap' in window && 'onpagereveal' in window &&
  typeof document.startViewTransition === 'function';
let pageLeaving = false;
let pageExitAnimation;
let pageEnterAnimation;
if (nativePageMotion) {
  window.addEventListener('pagereveal', event => {
    if (!event.viewTransition) return;
    if (reducedMotion.matches || isPracticeDetail) { event.viewTransition.skipTransition(); return; }
    pageMotionRoot.classList.add('rth-page-transition');
    event.viewTransition.finished.catch(() => {}).finally(() => {
      pageMotionRoot.classList.remove('rth-page-transition');
    });
  });
} else if (pageMotionMain && typeof pageMotionMain.animate === 'function') {
  if (!reducedMotion.matches) {
    pageMotionRoot.classList.add('rth-page-transition');
    pageEnterAnimation = pageMotionMain.animate([{ opacity: .55 }, { opacity: 1 }],
      { duration: 260, easing: 'cubic-bezier(.2,.75,.25,1)' });
    pageEnterAnimation.finished.catch(() => {}).finally(() => {
      pageMotionRoot.classList.remove('rth-page-transition');
    });
  }
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey || reducedMotion.matches) return;
    const link = event.target.closest('a[href]');
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    const destination = new URL(link.href, location.href);
    const local = destination.protocol === location.protocol && destination.origin === location.origin;
    const htmlPage = /(?:\.html?|\/)$/i.test(destination.pathname);
    if (!local || !htmlPage || !['http:', 'https:', 'file:'].includes(destination.protocol)) return;
    if (destination.pathname === location.pathname && destination.search === location.search) return;
    event.preventDefault();
    if (pageLeaving) return;
    pageLeaving = true;
    pageEnterAnimation?.cancel();
    pageExitAnimation = pageMotionMain.animate([{ opacity: 1 }, { opacity: .68 }],
      { duration: 115, easing: 'ease-out', fill: 'forwards' });
    pageExitAnimation.finished.catch(() => {}).then(() => location.assign(destination.href));
  });
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    pageLeaving = false;
    pageExitAnimation?.cancel();
    pageMotionRoot.classList.remove('rth-page-transition');
  });
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) { pageEnterAnimation?.cancel(); pageExitAnimation?.cancel(); }
  });
}

const themeButton = document.querySelector('.theme-toggle');
const systemTheme = matchMedia('(prefers-color-scheme: dark)');
let theme;
try { theme = localStorage.getItem('rth-theme'); } catch {}

function applyTheme() {
  const dark = theme === 'dark' || (theme !== 'light' && systemTheme.matches);
  document.body.classList.toggle('dark', dark);
  themeButton.setAttribute('aria-pressed', String(dark));
  themeButton.title = dark ? 'Activar modo claro' : 'Activar modo oscuro';
  themeButton.setAttribute('aria-label',themeButton.title);
}

applyTheme();
themeButton.hidden = false;
requestAnimationFrame(() => requestAnimationFrame(() => {
  document.documentElement.classList.add('motion-theme');
}));
themeButton.addEventListener('click', () => {
  theme = document.body.classList.contains('dark') ? 'light' : 'dark';
  applyTheme();
  try { localStorage.setItem('rth-theme', theme); } catch {}
});
systemTheme.addEventListener('change', applyTheme);
const nav=document.querySelector('#main-nav'),menu=document.querySelector('.menu-toggle'),mobileNav=matchMedia('(max-width:700px)');
if(nav && menu){
 document.querySelector('.site-header').classList.add('nav-enhanced');
 let open=false;
 function setMenu(value,focus=false){open=value&&mobileNav.matches;nav.hidden=mobileNav.matches&&!open;menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'Cerrar menú':'Abrir menú');if(open)motionIn(nav,{y:-5,duration:220});if(focus)menu.focus();}
 function sync(){menu.hidden=!mobileNav.matches;setMenu(false);}
 menu.addEventListener('click',()=>setMenu(!open));nav.addEventListener('click',e=>{if(e.target.closest('a'))setMenu(false);});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&open)setMenu(false,true);});document.addEventListener('pointerdown',e=>{if(open&&!e.target.closest('.site-header'))setMenu(false);});mobileNav.addEventListener('change',sync);sync();
 function activeNav(){if(!document.querySelector('.hero'))return;const key=location.hash==='#bloques'?'blocks':'home';nav.querySelectorAll('[data-nav]').forEach(a=>{if(a.dataset.nav===key)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});}window.addEventListener('hashchange',activeNav);activeNav();
}

const filters = document.querySelector('.practice-filters');
if (filters) {
  const search = document.querySelector('#practice-search');
  const block = document.querySelector('#practice-block');
  const role = document.querySelector('#practice-role');
  const status = document.querySelector('.practice-status');
  const empty = document.querySelector('.practice-empty');
  const normalize = text => text.toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '');
  const groups = [...document.querySelectorAll('.practice-group')].map(section => ({ section,
    cards: [...section.querySelectorAll('article[data-roles]')].map(card => ({ card, roles:card.dataset.roles.split(',').map(v=>v.trim()), text:normalize(card.textContent) }))
  }));
  const roles = [...new Set(groups.flatMap(group=>group.cards.flatMap(entry=>entry.roles)))].sort((a,b)=>a.localeCompare(b,'es'));
  for (const label of roles) role.add(new Option(label,label));
  const shortcuts = document.querySelector('.role-shortcuts');
  const buttons = ['',...roles].map(value=>{
    const button=document.createElement('button'); button.type='button'; button.textContent=value||'Todos';
    button.addEventListener('click',()=>{role.value=value;updateResults();}); shortcuts.append(button); return {button,value};
  });
  let ready=false;
  function updateResults() {
    const words=normalize(search.value).trim().split(/\s+/).filter(Boolean);
    let matches=0; const entering=[];
    for(const {section,cards} of groups) {
      let count=0;
      for(const {card,roles,text} of cards) {
        const visible=(!block.value||block.value===card.dataset.block)&&(!role.value||roles.includes(role.value))&&words.every(word=>text.includes(word));
        if(visible&&(card.hidden||section.hidden)) entering.push(card);
        if(!visible) motionAnimations.get(card)?.cancel();
        card.hidden=!visible; if(visible)count++;
      }
      section.hidden=count===0; matches+=count;
      section.querySelector('.practice-group-count').textContent=count+(count===1?' práctica':' prácticas');
    }
    const message=matches===1?'1 práctica encontrada':matches===0?'No hay prácticas que coincidan con estos filtros.':matches+' prácticas encontradas';
    if(ready&&status.textContent!==message)motionIn(status,{y:3,duration:200,opacity:.6});
    status.textContent=message; empty.hidden=matches!==0;
    buttons.forEach(({button,value})=>button.setAttribute('aria-pressed',String(role.value===value)));
    if(ready) entering.filter(card=>{const r=card.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight;}).forEach((card,i)=>motionIn(card,{duration:280,delay:Math.min(i*30,90)}));
    ready=true;
  }
  function clear(){search.value='';block.value='';role.value='';updateResults();}
  function applyHash(event){
    const id=location.hash.slice(1); const target=document.getElementById(id);
    search.value='';role.value='';block.value=[...block.options].some(o=>o.value===id)?id:'';updateResults();
    const scrollOptions={behavior:event&&!reducedMotion.matches?'smooth':'instant'};
    if(target)target.scrollIntoView(scrollOptions); else if(block.value)document.querySelector('.practice-results').scrollIntoView(scrollOptions);
    if(target===role)role.focus({preventScroll:true});
  }
  filters.hidden=false;filters.addEventListener('submit',event=>event.preventDefault());filters.addEventListener('input',updateResults); filters.addEventListener('change',updateResults);
  document.querySelectorAll('.clear-filters').forEach(button=>button.addEventListener('click',clear));
  window.addEventListener('hashchange',applyHash);applyHash();
}

// PDF preview works without a browser PDF plugin; originals remain downloadable.
document.querySelectorAll('[data-pdf-viewer]').forEach(viewer=>{
  const sheets=[...viewer.querySelectorAll('.pdf-sheet')]; const controls=viewer.querySelector('.pdf-controls');
  if(sheets.length<2)return;
  const previous=viewer.querySelector('[data-prev]'),next=viewer.querySelector('[data-next]'),status=viewer.querySelector('[data-page-status]');
  let active=0;
  function show(index,animate=true){
    if(index<0||index>=sheets.length)return;
    const direction=index>active?1:-1; active=index;
    sheets.forEach((sheet,i)=>{sheet.hidden=i!==active;});
    status.textContent=(active+1)+' / '+sheets.length; previous.disabled=active===0;next.disabled=active===sheets.length-1;
    if(animate)motionIn(sheets[active],{x:direction*7,y:0,duration:300});
  }
  const stage=viewer.querySelector('.pdf-stage'),zoom=viewer.querySelector('.pdf-zoom');
  if(stage&&zoom){let level=100;const minus=zoom.querySelector('[data-zoom-out]'),plus=zoom.querySelector('[data-zoom-in]'),reset=zoom.querySelector('[data-zoom-reset]');function resize(value){level=Math.max(100,Math.min(200,value));stage.style.setProperty('--pdf-scale',level/100);stage.classList.toggle('is-zoomed',level>100);reset.textContent=level+'%';minus.disabled=level===100;plus.disabled=level===200;if(level===100)stage.scrollLeft=0;}minus.addEventListener('click',()=>resize(level-25));plus.addEventListener('click',()=>resize(level+25));reset.addEventListener('click',()=>resize(100));zoom.hidden=false;resize(100);}
  controls.hidden=false; previous.addEventListener('click',()=>show(active-1));next.addEventListener('click',()=>show(active+1));show(0,false);
});

const cellRoute = document.querySelector('.cell-route');
if (cellRoute) {
  const steps = [...cellRoute.querySelectorAll('.route-steps button')];
  const panels = steps.map(step => document.getElementById(step.getAttribute('aria-controls')));
  const previous = cellRoute.querySelector('.route-previous');
  const next = cellRoute.querySelector('.route-next');
  const status = cellRoute.querySelector('.route-status');
  let active = 0;
  let routeReady = false;

  function showStage(index) {
    if (index < 0 || index >= panels.length) return;
    if (routeReady && index === active) return;
    const direction = index > active ? 1 : -1;
    active = index;
    steps.forEach((step, position) => {
      if (position === active) step.setAttribute('aria-current', 'step');
      else step.removeAttribute('aria-current');
      panels[position].hidden = position !== active;
      if (position !== active) {
        for (const child of panels[position].children) motionAnimations.get(child)?.cancel();
      }
    });
    previous.setAttribute('aria-disabled', String(active === 0));
    next.setAttribute('aria-disabled', String(active === panels.length - 1));
    status.textContent = 'Paso ' + (active + 1) + ' de ' + panels.length;
    if (routeReady) {
      motionIn(panels[active].querySelector('.scene-copy'), { x: direction * 10, y: 0, duration: 320 });
      motionIn(panels[active].querySelector('.route-art'), { x: direction * 6, y: 0, duration: 360 });
      motionIn(status, { y: 3, duration: 200, opacity: .6 });
    }
    routeReady = true;
  }

  steps.forEach((button, index) => button.addEventListener('click', () => showStage(index)));
  previous.addEventListener('click', () => showStage(active - 1));
  next.addEventListener('click', () => showStage(active + 1));
  showStage(0);
  cellRoute.querySelector('.route-steps').hidden = false;
  cellRoute.querySelector('.route-controls').hidden = false;
}

// Reveal once, without pre-hiding content or interfering with anchor navigation.
if ('IntersectionObserver' in window && !reducedMotion.matches) {
  const observer = new IntersectionObserver(entries => {
    let order = 0;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      if (pageMotionRoot.classList.contains('rth-page-transition')) continue;
      if (location.hash && document.getElementById(location.hash.slice(1))?.contains(entry.target)) continue;
      motionIn(entry.target, { y: 10, duration: 380, delay: Math.min(order++ * 35, 105) });
    }
  }, { threshold: .08 });
  document.querySelectorAll('.cell-route > h2, .library-steps li, .library-example, .blocks-heading, ' +
    '.block-card, .trust-objectives article, .trust-steps li, .trust-side-card, .trust-case-figure, .trust-comment')
    .forEach(element => observer.observe(element));
}
