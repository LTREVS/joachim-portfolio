/* Portfolio de Joachim : la galerie, trois murs de montages, le salon. JavaScript simple, aucune dépendance.
   Trois films pilotés par le scroll (la porte qui s'ouvre, la marche dans la galerie, l'arrivée au salon). */
(() => {
'use strict';
const D = window.J || { murs: [], projets: [] };
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const doux = (t) => t * t * (3 - 2 * t);
const root = document.documentElement;
const parMur = (id) => D.projets.filter((p) => p.mur === id);
const mur = (id) => D.murs.find((m) => m.id === id);
const fichier = (p, suf) => `assets/p/${p.id}${suf}`;

/* ------------------------------------------------------------------ */
/* MODE : parcours au scroll, ou héros fixe (téléphone debout, mouvement réduit) */
const mqMouv = matchMedia('(prefers-reduced-motion: reduce)');
/* La balade est pilotée par la main du visiteur (le scroll) : on ne la coupe plus quand le système demande "moins d'animations",
   seuls les mouvements automatiques sont coupés (voir la feuille de style).
   Écran debout (classe "tel") : mêmes films recadrés en vertical, murs sur 2 colonnes. ?balade=0 force l'entrée fixe. */
const forceBalade = new URLSearchParams(location.search).get('balade');
function modeFixe() { return forceBalade === '0'; }
const ecranDebout = () => innerHeight > innerWidth * 1.05;     // téléphone tenu droit, tablette debout
function appliqueMode() { root.classList.toggle('fixe', modeFixe()); root.classList.toggle('tel', ecranDebout()); }
appliqueMode();

/* ------------------------------------------------------------------ */
/* LE PARCOURS */
const section = $('.balade'), scene = $('.scene');
const DEBUT = 0.28, PAS = 0.23;                      // le premier mur commence à 0.30, puis un mur tous les 0.19
const FILM_FIN = 0.235;                              // le film de la porte occupe le début du parcours
const debutMur = (i) => DEBUT + i * PAS;
const NB = D.murs.length;
const fin = 0.965;                                   // l'arrivée se termine sur le salon
const sDernier = debutMur(NB - 1);

// Images clés de chaque plan : [progression, opacité, échelle, décalage x (%), rotation y (deg)]
// Arrivée devant un mur : la caméra tourne vers la droite. La galerie part à gauche en pivotant,
// le mur arrive de la droite en se redressant. Le fondu est court, c'est le mouvement qui fait la transition.
const TOUR = [1.22, -9, 7];                          // galerie quand la caméra regarde le mur
const tourne = (s, e = 1) => [[s - 0.002, 1, e, 0, 0], [s + 0.045, 1, ...TOUR], [s + 0.15, 1, ...TOUR], [s + 0.185, 1, 1, 0, 0]];
const CLES = {
  porte: [[0, 1, 1], [FILM_FIN, 1, 1], [FILM_FIN + 0.02, 0, 1]],
  marche: [[FILM_FIN - 0.005, 0, 1, 0, 0], [FILM_FIN + 0.01, 1, 1, 0, 0]]
    .concat(...D.murs.slice(0, -1).map((m, i) => tourne(debutMur(i), i ? 1.07 : 1)))
    .concat([[sDernier - 0.002, 1, NB > 1 ? 1.07 : 1, 0, 0], [sDernier + 0.045, 1, ...TOUR], [sDernier + 0.16, 1, ...TOUR], [sDernier + 0.17, 0, ...TOUR]]),
  arrivee: [[sDernier + 0.13, 0, ...TOUR], [sDernier + 0.15, 1, ...TOUR], [sDernier + 0.185, 1, 1, 0, 0], [1, 1, 1, 0, 0]],
  salon: [[fin - 0.005, 0, 1], [fin + 0.01, 1, 1], [1, 1, 1]]
};
D.murs.forEach((m, i) => {
  const s = debutMur(i);
  CLES['mur-' + m.id] = [[s, 0, 1.1, 16, -14], [s + 0.012, 0, 1.08, 13, -11.5], [s + 0.035, 1, 1.01, 2, -1.5], [s + 0.045, 1, 1, 0, 0],
    [s + 0.15, 1, 1, 0, 0], [s + 0.16, 1, 1.01, 2, -1.5], [s + 0.183, 0, 1.08, 13, -11.5], [s + 0.2, 0, 1.1, 16, -14]];
});
// assombrissement passager pendant que la caméra tourne : masque le moment où les deux images se croisent
const voileCam = document.createElement('div'); voileCam.className = 'voile-cam'; voileCam.setAttribute('aria-hidden', 'true');
const bosse = (p, c, l) => Math.max(0, 1 - Math.abs(p - c) / l);
const ORIGINES = {};

/* Films scrubbés : récupérés en entier (Blob), version légère d'abord puis pleine qualité, temps piloté par le scroll.
   segs : [p début, p fin, temps début (s), temps fin (s)] ; entre deux tronçons le film reste immobile. */
const FILMS = [
  { nom: 'porte', segs: [[0, FILM_FIN, 0, 8]] },
  { nom: 'marche', segs: [[FILM_FIN + 0.01, DEBUT, 0, 1.8]].concat(D.murs.slice(1).map((m, i) => [debutMur(i) + 0.16, debutMur(i + 1) + 0.01, 1.8 + 2.1 * i, 1.8 + 2.1 * (i + 1)])) },
  { nom: 'arrivee', segs: [[sDernier + 0.15, fin, 1.1, 6]] }
].map((f) => ({ ...f, v: $(`.plan[data-plan="${f.nom}"] video.film`), pret: false }));
/* Mêmes précautions que sur louisclement.site : Safari sur iPhone ne décode aucune image tant que la vidéo n'a pas été lancée
   une fois (on la lance muette puis pause), et il arrive que la fin d'un saut ne soit jamais signalée. */
const TACTILE = matchMedia('(pointer: coarse)').matches;
function deverrouilleFilm(v) {
  const p = v.play(); return p && p.then ? p.then(() => v.pause()) : Promise.resolve();
}
function chargeFilm(f, url) {
  return fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.blob(); }).then((b) => new Promise((ok) => {
    const v = f.v, t = v.currentTime || 0;
    let fini = false;
    const pret = () => { if (fini || v.readyState < 1) return; fini = true; v.pause(); v.currentTime = t; f.saut = 0; f.pret = true; v.classList.add('pret'); reveille(); ok(); };
    v.preload = 'auto'; v.muted = true; v.playsInline = true; v.setAttribute('webkit-playsinline', '');
    v.addEventListener('loadeddata', pret, { once: true }); v.addEventListener('canplay', pret, { once: true });
    v.src = URL.createObjectURL(b); v.load();
    if (TACTILE) { deverrouilleFilm(v).then(pret).catch(() => {}); setTimeout(() => { pret(); ok(); }, 7000); }
  }));
}
// si le téléphone a refusé le lancement (mode économie d'énergie), le premier toucher déverrouille les films
if (TACTILE) ['touchstart', 'touchend'].forEach((n) => addEventListener(n, () => {
  for (const f of FILMS) { const v = f.v; if (v.src && v.paused && v.readyState < 2) deverrouilleFilm(v).then(reveille).catch(() => {}); }
}, { passive: true }));
function tempsFilm(f, p) {
  const d = f.v.duration - 0.05, k = d / f.segs[f.segs.length - 1][3];
  let t = f.segs[0][2];
  for (const [p0, p1, t0, t1] of f.segs) { if (p >= p1) t = t1; else if (p > p0) { t = t0 + (t1 - t0) * (p - p0) / (p1 - p0); break; } else break; }
  return clamp(t * k, 0, d);
}
/* Porte sur téléphone : une suite d'images au lieu d'un film. Safari laisse souvent la vidéo figée sur sa première image,
   alors qu'une image dessinée au scroll s'affiche partout (même en mode économie d'énergie). */
let porteTel = null;
function voile() {
  // comme sur louisclement.site : sur téléphone, on retient le défilement le temps que la porte soit chargée (8 s au plus)
  if (scrollY > innerHeight * 0.4 || location.hash.length > 1) return;
  const el = document.createElement('p'); el.className = 'voile-porte'; el.setAttribute('role', 'status'); el.textContent = 'Un instant, la porte arrive';
  $('.scene').appendChild(el);
  const retient = (e) => { if (e.cancelable) e.preventDefault(); };
  addEventListener('touchmove', retient, { passive: false });
  const t0 = performance.now();
  const veille = setInterval(() => {
    const n = porteTel ? porteTel.images.filter(Boolean).length : 0;
    el.textContent = `Un instant, la porte arrive ${Math.round(n / 97 * 100)} %`;
    if (n >= 97 || performance.now() - t0 > 8000) { clearInterval(veille); removeEventListener('touchmove', retient); el.hidden = true; }
  }, 150);
}
function chargePorteTel() {
  const toile = document.createElement('canvas'); toile.className = 'suite'; toile.width = 608; toile.height = 1080; toile.setAttribute('aria-hidden', 'true');
  $('.plan[data-plan="porte"]').appendChild(toile);
  porteTel = { toile, ctx: toile.getContext('2d'), vue: -1, images: [] };
  return Promise.all(Array.from({ length: 97 }, (_, i) => new Promise((ok) => {
    const im = new Image();
    im.onload = () => { porteTel.images[i] = im; reveille(); ok(); };
    im.onerror = ok;
    im.src = `assets/porte-tel/${String(i + 1).padStart(3, '0')}.jpg`;
  })));
}
function majPorteTel(p) {
  if (!porteTel) return;
  let i = Math.round(clamp(p / FILM_FIN, 0, 1) * 96);
  while (i > 0 && !porteTel.images[i]) i--;             // pas encore chargée : on montre la précédente
  if (i === porteTel.vue || !porteTel.images[i]) return;
  porteTel.vue = i;
  porteTel.ctx.drawImage(porteTel.images[i], 0, 0, 608, 1080);
  porteTel.toile.classList.add('pret');
}
function majFilm(p) {
  let encore = false;
  majPorteTel(p);
  for (const f of FILMS) {
    if (!f.pret || !f.v.duration) continue;
    const voulu = tempsFilm(f, p);
    if (Math.abs(f.v.currentTime - voulu) < 1 / 48) continue;
    // garde-fou : au bout de 300 ms sans nouvelle de Safari on relance le saut, sinon le film resterait figé
    if (!f.v.seeking || performance.now() - f.saut > 300) { f.v.currentTime = voulu; f.saut = performance.now(); }
    encore = true;                                   // il reste du chemin : on garde la boucle éveillée
  }
  return encore;
}

const v5 = (k) => [k[0], k[1], k[2], k[3] || 0, k[4] || 0];
function valeur(cles, p) {
  if (p <= cles[0][0]) return v5(cles[0]);
  for (let i = 0; i < cles.length - 1; i++) {
    const a = v5(cles[i]), b = v5(cles[i + 1]);
    if (p <= b[0]) { const t = doux(clamp((p - a[0]) / (b[0] - a[0] || 1), 0, 1)); return a.map((x, j) => (j ? x + (b[j] - x) * t : p)); }
  }
  return v5(cles[cles.length - 1]);
}

// Construit les murs : fond, voile, cadres posés au bon endroit de l'image
const salonPlan = $('[data-plan="salon"]');
const libelle = (p) => `${p.titre}${p.credit ? ', ' + p.credit : ''}. Ouvrir le montage`;
const murs = D.murs.map((m, i) => {
  const el = document.createElement('div');
  el.className = 'plan mur'; el.dataset.plan = 'mur-' + m.id; el.id = 'mur-' + m.id;
  const boite = document.createElement('div'); boite.className = 'boite';
  boite.innerHTML = `<img class="fond" src="assets/decor/${m.fond}.jpg" alt="" loading="lazy">`;
  const items = parMur(m.id);
  // largeurs en % de la boîte 16:9 : hauteur h% de 9 unités, largeur = h * ratio * 9/16
  const larg = items.map((p) => m.h * p.ratio * 9 / 16);
  const total = larg.reduce((a, b) => a + b, 0) + (m.gap || 0) * (items.length - 1);
  let x = (m.cx || 50) - total / 2;
  const vert = items.length > 0 && items[0].ratio <= 1;
  const telPlace = (k, p) => {                          // % de l'écran debout : verticales sur 2 colonnes, horizontales empilées
    // tout reste dans les ~72 % du haut de l'écran : sur iPhone la barre Safari flottante recouvre le bas de la page
    if (vert) { const n = items.length; return { x: 50 + (k - (n - 1) / 2) * Math.min(31, 93 / n), y: 46 + (k % 2 ? 6 : 0), w: Math.min(26, 78 / n) }; }   // marge aux bords
    return { x: 50, y: 33 + k * 19, h: 15.5 };          // l'une sous l'autre : la hauteur (15,5 %) reste sous l'écart (19 %), donc jamais superposées
  };
  const cadres = items.map((p, k) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'cadre'; b.tabIndex = -1;
    b.setAttribute('aria-label', libelle(p));
    const decal = m.decal ?? 3;                      // accrochage en quinconce : un cadre plus haut, le suivant plus bas
    const place = m.places ? m.places[k] : [x + larg[k] / 2, m.cy + (k % 2 ? decal : -decal)];
    b.style.left = place[0] + '%'; b.style.top = place[1] + '%';
    const tp = telPlace(k, p);
    b.style.setProperty('--tl', tp.x + '%'); b.style.setProperty('--tt', tp.y + '%'); if (tp.h) { b.classList.add('plat'); b.style.setProperty('--th', tp.h + '%'); } else b.style.setProperty('--tw', tp.w + '%'); b.style.setProperty('--ra', String(p.ratio));
    b.style.setProperty('--i', k);
    b.style.width = larg[k] + '%'; b.style.height = (m.h * 1) + '%';
    x += larg[k] + (m.gap || 0);
    b.innerHTML = `<img src="${fichier(p, '-poster.jpg')}" alt="" loading="lazy"><video muted loop playsinline preload="none" aria-hidden="true" tabindex="-1"></video><span class="lire">Regarder</span>`;
    const v = $('video', b); v.dataset.src = fichier(p, '-loop.mp4');
    v.addEventListener('playing', () => v.classList.add('pret'));
    b.addEventListener('mouseenter', () => survole(el, b, p));
    b.addEventListener('mouseleave', () => quitte(el, b));
    b.addEventListener('focus', () => survole(el, b, p));
    b.addEventListener('blur', () => quitte(el, b));
    b.addEventListener('click', () => Fiche.ouvre(p));
    return b;
  });
  cadres.forEach((c) => boite.appendChild(c));
  const assombri = document.createElement('div'); assombri.className = 'assombri';
  boite.insertBefore(assombri, cadres[0] || null);
  el.appendChild(boite);
  // titre du mur
  const bande = document.createElement('div');
  const s = debutMur(i);
  bande.className = 'bande bande-mur'; bande.dataset.bande = [s + 0.035, s + 0.055, s + 0.13, s + 0.155].join(',');
  bande.innerHTML = `<h2>${m.titre}</h2>`;
  scene.insertBefore(el, salonPlan);
  scene.appendChild(bande);
  return { m, el, cadres, s, actif: false, charge: false };
});

const cartel = $('.cartel');
function survole(el, b, p) {
  el.classList.add('survol'); $$('.cadre', el).forEach((c) => c.classList.toggle('dessus', c === b));
  cartel.innerHTML = `<b>${p.titre}</b>${p.credit || mur(p.mur).titre}`; cartel.classList.add('on');
}
function quitte(el, b) { b.classList.remove('dessus'); if (!$('.cadre.dessus', el)) { el.classList.remove('survol'); cartel.classList.remove('on'); } }

scene.insertBefore(voileCam, $('.voile-bas'));
const plans = $$('.plan', scene).map((el) => ({ el, cles: CLES[el.dataset.plan], o: -1, s: '' }));
plans.forEach((p) => { if (ORIGINES[p.el.dataset.plan]) p.el.style.transformOrigin = ORIGINES[p.el.dataset.plan]; });
const bandes = $$('.bande', scene).map((el) => ({ el, r: el.dataset.bande.split(',').map(Number), o: -1 }));
const jauge = $('.jauge span');
/* Plan de la galerie : une case par mur, plus le salon. Le point "Tu es ici" suit la progression, un clic mène à la case. */
const cartePlan = $('.carte-plan'), planIci = $('.plan-ici', cartePlan), planCases = $('.plan-cases', cartePlan);
const NC = NB + 1;
cartePlan.style.setProperty('--n', NC);
const PLAN_PTS = [[0, 0]];
D.murs.forEach((m, i) => { const s = debutMur(i); PLAN_PTS.push([s + 0.045, (i + 0.5) / NC], [s + 0.15, (i + 0.5) / NC]); });
PLAN_PTS.push([fin, (NB + 0.5) / NC], [1, (NB + 0.5) / NC]);
let planOn = false, planCase = -2, planX = -1;
function majPlan(p) {
  let f = 1;
  for (let i = 1; i < PLAN_PTS.length; i++) { const a = PLAN_PTS[i - 1], b = PLAN_PTS[i]; if (p <= b[0]) { f = a[1] + (b[1] - a[1]) * clamp((p - a[0]) / (b[0] - a[0] || 1), 0, 1); break; } }
  const x = Math.round(f * 1000) / 10; if (x !== planX) { planIci.style.left = x + '%'; planX = x; }
  const k = clamp(Math.floor(f * NC), 0, NC - 1); if (k !== planCase) { planCase = k; $$('button', planCases).forEach((b, i) => b.classList.toggle('actif', i === k)); }
  const on = p > 0.12; if (on !== planOn) { planOn = on; cartePlan.classList.toggle('on', on); }
}
D.murs.concat([{ nav: 'Salon' }]).forEach((m, i) => {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = m.nav; b.setAttribute('aria-label', 'Aller : ' + m.nav);
  b.addEventListener('click', () => { if (parEtapes()) sauteVers(yPour(ARRETS[i + 1])); else sauteVers(yPour(i < NB ? debutMur(i) + 0.06 : 0.99)); });
  planCases.appendChild(b);
});

/* Le feu du salon : c'est celui de la photo, le même que dans le film d'arrivée. On ne dessine rien dessus,
   seule la lueur sur la pierre respire doucement, uniquement quand le salon est à l'écran. */
const feuPlan = $('[data-plan="salon"]');
let feuId = null;
function dessineFeu(t) {
  feuPlan.style.setProperty('--lueur', (0.84 + 0.14 * Math.sin(t * 5.3) * Math.sin(t * 1.9 + 1)).toFixed(3));
}
function boucleFeu(ms) { dessineFeu(ms / 1000); feuId = requestAnimationFrame(boucleFeu); }
/* Les flammes : une courte boucle filmée, cadrée exactement sur la cheminée de la photo. Elle n'apparaît qu'une fois en lecture,
   sinon (économie d'énergie, animations réduites) la photo reste telle quelle. */
const flammes = $('.flammes', feuPlan);
flammes.muted = true;
flammes.addEventListener('playing', () => flammes.classList.add('pret'));
function majFeu(visible) {
  if (visible && !mqMouv.matches) { if (flammes.paused) flammes.play().catch(() => {}); }
  else if (!flammes.paused) flammes.pause();
  if (visible && feuId === null) { if (mqMouv.matches) dessineFeu(1.3); else feuId = requestAnimationFrame(boucleFeu); }
  else if (!visible && feuId !== null) { cancelAnimationFrame(feuId); feuId = null; }
}
const liensMur = [];


/* ------------------------------------------------------------------ */
/* AMBIANCE SONORE : la musique choisie (en boucle) et le crépitement d'un vrai feu (fichiers dans assets/son/).
   Rien ne démarre sans un clic sur le bouton haut-parleur. Le feu se fait entendre en arrivant dans le salon. */
const Son = (() => {
  const bouton = $('.son');
  let ctx = null, sortie = null, analyse = null, jazz = null, feu = null, gJazz = null, gFeu = null, actif = false, timer = null;
  let volFeu = 0, cibleFeu = 0, reprise = false;
  function piste(src) { const a = new Audio(src); a.loop = true; a.preload = 'auto'; a.crossOrigin = 'anonymous'; return a; }
  function construit() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    sortie = ctx.createGain(); sortie.gain.value = 0; analyse = ctx.createAnalyser(); analyse.fftSize = 512;
    sortie.connect(analyse); analyse.connect(ctx.destination);
    jazz = piste('assets/son/ambiance.m4a'); feu = piste('assets/son/crepitement.mp3');
    gJazz = ctx.createGain(); gJazz.gain.value = 0.22; gFeu = ctx.createGain(); gFeu.gain.value = 0;
    ctx.createMediaElementSource(jazz).connect(gJazz); gJazz.connect(sortie);
    ctx.createMediaElementSource(feu).connect(gFeu); gFeu.connect(sortie);
  }
  function lisse() {                                   // le volume du feu suit la position, sans à-coup
    volFeu += (cibleFeu - volFeu) * 0.06; if (gFeu) gFeu.gain.value = volFeu * 1.1;
  }
  function active(oui) {
    actif = oui; bouton.setAttribute('aria-pressed', String(oui)); $('.son-txt', bouton).textContent = oui ? 'Couper l’ambiance sonore' : 'Activer l’ambiance sonore';
    if (oui) {
      if (!ctx) construit();
      ctx.resume(); jazz.play().catch(() => {}); feu.play().catch(() => {});
      sortie.gain.cancelScheduledValues(ctx.currentTime); sortie.gain.setTargetAtTime(0.85, ctx.currentTime, 1.0);
      clearInterval(timer); timer = setInterval(lisse, 100);
    } else if (ctx) {
      sortie.gain.cancelScheduledValues(ctx.currentTime); sortie.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
      setTimeout(() => { if (!actif) { clearInterval(timer); jazz.pause(); feu.pause(); } }, 1200);
    }
  }
  bouton.addEventListener('click', () => active(!actif));
  document.addEventListener('visibilitychange', () => { if (!ctx || !actif) return; if (document.hidden) { jazz.pause(); feu.pause(); } else { jazz.play().catch(() => {}); feu.play().catch(() => {}); } });
  return {
    /* un montage s'ouvre : on coupe l'ambiance pour qu'on entende la vidéo, et on la relance à la fermeture si elle jouait */
    suspend() { if (actif) { reprise = true; active(false); } },
    reprend() { if (reprise) { reprise = false; active(true); } },
    proximite(p) { cibleFeu = clamp((p - (fin - 0.12)) / 0.1, 0, 1); },
    niveau() { if (!analyse) return -1; const d = new Uint8Array(analyse.fftSize); analyse.getByteTimeDomainData(d); let s = 0; for (const x of d) s += (x - 128) * (x - 128); return Math.sqrt(s / d.length) / 128; }
  };
})();
window.__son = Son;

/* Petite bulle à l'arrivée : conseille d'activer l'ambiance. Elle se ferme seule, ou dès qu'on touche au son. */
(() => {
  const invite = $('.invite-son'); if (!invite) return;
  let fin = null;
  const ferme = () => { clearTimeout(fin); invite.classList.remove('vue'); setTimeout(() => { invite.hidden = true; }, 500); };
  setTimeout(() => {
    if ($('.son').getAttribute('aria-pressed') === 'true') return;
    invite.hidden = false; void invite.offsetWidth; invite.classList.add('vue');
    fin = setTimeout(ferme, 12000);
  }, 1500);
  $('.invite-oui', invite).addEventListener('click', () => $('.son').click());
  $('.invite-non', invite).addEventListener('click', ferme);
  $('.son').addEventListener('click', ferme);
})();

const suite = document.createElement('button');
suite.type = 'button'; suite.className = 'suite-etape'; suite.textContent = 'Continuer';
$('.scene', section).appendChild(suite);
let cible = 0, vue = 0, rafId = null, dernier = 0;
/* Longueur de scroll de chaque tronçon : [fin du tronçon en progression, vh de scroll par unité de progression].
   Entre les murs on défile court ; l'arrivée au salon garde sa lenteur. */
const TRONCONS = [[DEBUT, 1520]];
D.murs.forEach((m, i) => {
  const s = debutMur(i);
  TRONCONS.push([s + 0.045, 2000], [s + 0.15, 780]);   // arrivée devant le mur, puis arrêt face au mur
  if (i < NB - 1) TRONCONS.push([s + PAS, 2600]);      // retour dans la galerie, vers le mur suivant
});
TRONCONS.push([1, 3000]);
const POINTS = [[0, 0]];                               // [vh de scroll, progression]
TRONCONS.forEach(([p, k]) => { const [v0, p0] = POINTS[POINTS.length - 1]; POINTS.push([v0 + (p - p0) * k, p]); });
const COURSE = POINTS[POINTS.length - 1][0];
section.style.height = (COURSE + 100).toFixed(1) + 'vh';
function interpole(x, de, vers) {
  for (let i = 1; i < POINTS.length; i++) {
    const a = POINTS[i - 1], b = POINTS[i];
    if (x <= b[de]) return a[vers] + (b[vers] - a[vers]) * clamp((x - a[de]) / (b[de] - a[de] || 1), 0, 1);
  }
  return POINTS[POINTS.length - 1][vers];
}
function progression() {
  const r = section.getBoundingClientRect(), course = section.offsetHeight - innerHeight;
  return interpole(clamp(-r.top / (course || 1), 0, 1) * COURSE, 0, 1);
}
function rend(p) {
  const encore = majFilm(p);
  for (const pl of plans) {
    if (!pl.cles) continue;
    const [, o, s, tx, ry] = valeur(pl.cles, p);
    const oo = Math.round(o * 1000) / 1000;
    const tr = `perspective(1600px) translateX(${tx.toFixed(2)}%) rotateY(${ry.toFixed(2)}deg) scale(${s.toFixed(4)})`;
    if (oo !== pl.o) { pl.el.style.opacity = oo; pl.el.style.visibility = oo < 0.002 ? 'hidden' : 'visible'; pl.o = oo; }
    if (tr !== pl.s) { pl.el.style.transform = tr; pl.s = tr; }
  }
  let vc = 0;
  murs.forEach((w) => { vc = Math.max(vc, bosse(p, w.s + 0.024, 0.024), bosse(p, w.s + 0.17, 0.02)); });
  vc = Math.round(doux(vc) * 0.55 * 1000) / 1000;
  if (vc !== voileCam._o) { voileCam.style.opacity = vc; voileCam._o = vc; }
  for (const b of bandes) {
    const [a, bb, c, d] = b.r;
    let o = p < a ? 0 : p < bb ? (bb === a ? 1 : (p - a) / (bb - a)) : p <= c ? 1 : p < d ? 1 - (p - c) / (d - c) : 0;
    o = Math.round(doux(clamp(o, 0, 1)) * 1000) / 1000;
    if (o !== b.o) { b.el.style.opacity = o; b.el.classList.toggle('visible', o > 0.6); b.o = o; }
  }
  murs.forEach((w, i) => {
    const actif = p > w.s + 0.04 && p < w.s + 0.15;
    const accroche = p > w.s + 0.036 && p < w.s + 0.158;
    if (accroche !== w.accroche) {
      w.accroche = accroche; w.el.classList.toggle('accroche', accroche); w.el.classList.remove('pose');
      clearTimeout(w.tPose); if (accroche) w.tPose = setTimeout(() => w.el.classList.add('pose'), 900);
    }
    if (actif !== w.actif) {
      w.actif = actif; w.el.classList.toggle('actif', actif);
      w.cadres.forEach((c) => (c.tabIndex = actif ? 0 : -1));
      if (!actif) { w.el.classList.remove('survol'); w.cadres.forEach((c) => c.classList.remove('dessus')); cartel.classList.remove('on'); }
      liensMur[i] && liensMur[i].classList.toggle('ici', actif);
    }
    // montages en boucle : sur téléphone, seulement face au mur (les iPhone décodent peu de vidéos à la fois)
    const tel = root.classList.contains('tel');
    const proche = tel ? p > w.s + 0.03 && p < w.s + 0.17 : p > w.s - 0.1 && p < w.s + 0.2;
    w.cadres.forEach((c) => {
      const v = $('video', c);
      if (proche) { if (!v.src) { v.preload = 'auto'; v.src = v.dataset.src; } if (v.paused) v.play().catch(() => {}); }
      else if (tel && v.getAttribute('src')) { v.pause(); v.removeAttribute('src'); v.load(); v.classList.remove('pret'); }   // libère le décodeur quand on s'éloigne
      else if (!v.paused) v.pause();
    });
  });
  jauge.style.transform = `scaleX(${p.toFixed(4)})`;
  majPlan(p); majSuite(p); majFeu(p > fin - 0.012); Son.proximite(p);
  return encore;
}
function tick(t) {
  const dt = Math.min(64, t - (dernier || t)); dernier = t;
  vue += (cible - vue) * (1 - Math.exp(-dt / 110));
  if (Math.abs(cible - vue) < 0.00005) vue = cible;
  const encore = rend(vue);
  rafId = vue === cible && !encore ? null : requestAnimationFrame(tick);
  if (rafId === null) dernier = 0;
}
function reveille() { if (rafId === null && !root.classList.contains('fixe')) rafId = requestAnimationFrame(tick); }
addEventListener('scroll', () => { cible = progression(); reveille(); }, { passive: true });
addEventListener('resize', () => { appliqueMode(); cible = progression(); reveille(); });
if (mqMouv.addEventListener) mqMouv.addEventListener('change', appliqueMode); else if (mqMouv.addListener) mqMouv.addListener(appliqueMode);   // Safari avant 14
cible = vue = progression(); rend(vue);
// le film ne se charge que sur grand écran, version légère puis pleine qualité (sauf économie de données)
if (!root.classList.contains('fixe')) {
  const debout = ecranDebout();                      // films recadrés en vertical, version légère seulement
  const econome = debout || !!(navigator.connection && navigator.connection.saveData);
  const L = debout ? '-m' : '-l';
  const [fp, fm, fa] = FILMS;
  const hd = (f) => (econome ? null : chargeFilm(f, `assets/${f.nom}-scrub.mp4`).catch(() => {}));
  (debout ? chargePorteTel() : chargeFilm(fp, `assets/porte-scrub${L}.mp4`).catch(() => {}))
    .then(() => chargeFilm(fm, `assets/marche-scrub${L}.mp4`).catch(() => {}))
    .then(() => chargeFilm(fa, `assets/arrivee-scrub${L}.mp4`).catch(() => {}))
    .then(() => { if (debout) $$('.mur img').forEach((im) => { im.loading = 'eager'; if (im.decode) im.decode().catch(() => {}); }); })   // murs prêts avant d'y arriver
    .then(() => hd(fp)).then(() => hd(fm)).then(() => hd(fa));
  if (debout) voile();
}

/* Aller à un mur : fondu, saut, fondu (jamais de défilement en accéléré) */
const rideau = $('.rideau');
function yPour(p) { return section.getBoundingClientRect().top + scrollY + (interpole(p, 1, 0) / COURSE) * (section.offsetHeight - innerHeight); }
function sauteVers(y) {
  rideau.classList.add('on');
  setTimeout(() => { scrollTo({ top: y, behavior: 'instant' }); cible = vue = progression(); rend(vue); requestAnimationFrame(() => rideau.classList.remove('on')); }, 460);
}
/* ------------------------------------------------------------------ */
/* TÉLÉPHONE : un geste = une section. La page avance seule jusqu'à l'arrêt suivant : l'entrée, chaque mur, le salon.
   Après le salon (et sur ordinateur), le défilement reste normal. */
const ESSAI = new URLSearchParams(location.search).has('etapes');   // à l'essai : actif seulement avec ?etapes=1 dans l'adresse
function parEtapes() { return ESSAI && root.classList.contains('tel') && !root.classList.contains('fixe'); }
const ARRETS = [0].concat(D.murs.map((m, i) => debutMur(i) + 0.09), [1]);
let trajet = null;
const pIci = () => progression();
function vaA(p) {
  cancelAnimationFrame(trajet);
  const u0 = interpole(pIci(), 1, 0), u1 = interpole(p, 1, 0);
  const pixels = Math.abs(u1 - u0) / COURSE * (section.offsetHeight - innerHeight);
  const duree = mqMouv.matches ? 1 : clamp(pixels / innerHeight * 300, 1600, 4200);
  let t0 = null;
  const pas = (t) => {
    if (t0 === null) t0 = t;
    const k = clamp((t - t0) / duree, 0, 1), e = k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k);
    const haut = section.getBoundingClientRect().top + scrollY;
    scrollTo({ top: haut + (u0 + (u1 - u0) * e) / COURSE * (section.offsetHeight - innerHeight), behavior: 'instant' });
    trajet = k < 1 ? requestAnimationFrame(pas) : null;
  };
  trajet = requestAnimationFrame(pas);
}
let but = 0;
function etape(sens) {
  const ref = trajet !== null ? but : pIci();           // un second geste pendant le trajet vise l'arrêt d'après
  const p = sens > 0 ? ARRETS.find((a) => a > ref + 0.01) : [...ARRETS].reverse().find((a) => a < ref - 0.01);
  if (p === undefined) return;
  but = p; vaA(p);
}
suite.addEventListener('click', () => etape(1));
root.classList.toggle('etapes', ESSAI);
if (parEtapes() && $('.indice')) $('.indice').textContent = 'Glisse pour entrer';
let doigt = null;
addEventListener('touchstart', (e) => {
  doigt = e.touches.length === 1 && parEtapes() && !e.target.closest('dialog') ? { x: e.touches[0].clientX, y: e.touches[0].clientY, pris: null } : null;
}, { passive: true });
addEventListener('touchmove', (e) => {
  if (!doigt || e.touches.length !== 1) return;
  const dx = e.touches[0].clientX - doigt.x, dy = e.touches[0].clientY - doigt.y;
  if (doigt.pris === null) {
    const fin_ = yPour(1), avance = dy < 0;
    const libre = Math.abs(dx) > Math.abs(dy) || scrollY > fin_ + 4 || (avance && scrollY >= fin_ - 4) || (!avance && pIci() < 0.002);
    doigt.pris = !libre;
  }
  if (doigt.pris && e.cancelable) e.preventDefault();
}, { passive: false });
addEventListener('touchend', (e) => {
  if (!doigt || !doigt.pris) return;
  const dy = e.changedTouches[0].clientY - doigt.y; doigt = null;
  if (Math.abs(dy) > 30) etape(dy < 0 ? 1 : -1);
});
function majSuite(p) { suite.classList.toggle('on', p > 0.12 && p < 0.97); }

const nav = $('.liens'), ctaNav = $('.cta-nav');
D.murs.forEach((m, i) => {
  const a = document.createElement('a'); a.href = '#mur-' + m.id; a.textContent = m.nav;
  a.addEventListener('click', (e) => {
    if (root.classList.contains('fixe')) { e.preventDefault(); sauteVers($('#galerie-' + m.id).getBoundingClientRect().top + scrollY - 90); return; }
    e.preventDefault(); sauteVers(yPour(debutMur(i) + 0.06));
  });
  nav.insertBefore(a, ctaNav); liensMur.push(a);
});
$$('a[href="#contact"], a[href="#haut"], a[href="#index"]').forEach((a) => a.addEventListener('click', (e) => {
  const t = $(a.getAttribute('href')); if (!t) return;
  const y = a.getAttribute('href') === '#haut' ? 0 : t.getBoundingClientRect().top + scrollY - 20;
  if (Math.abs(y - scrollY) > innerHeight * 2) { e.preventDefault(); sauteVers(y); }
}));

/* ------------------------------------------------------------------ */
/* INDEX : les galeries par mur */
const galeries = $('.galeries');
D.murs.forEach((m) => {
  const g = document.createElement('div'); g.className = 'galerie'; g.id = 'galerie-' + m.id;
  g.innerHTML = `<h3>${m.titre}</h3><div class="vignettes"></div>`;
  parMur(m.id).forEach((p) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'vignette';
    b.style.aspectRatio = String(p.ratio);
    b.setAttribute('aria-label', libelle(p));
    b.innerHTML = `<img src="${fichier(p, '-m.jpg')}" alt="" loading="lazy">`;
    b.addEventListener('click', () => Fiche.ouvre(p));
    $('.vignettes', g).appendChild(b);
  });
  galeries.appendChild(g);
});

/* ------------------------------------------------------------------ */
/* FICHE MONTAGE : lecteur, jamais de lecture automatique avec le son */
const Fiche = (() => {
  const d = $('.fiche'), media = $('.fiche-media', d), rangee = $('.fiche-rangee', d);
  let courant = null, liste = [];
  function remplit(p) {
    courant = p; media.innerHTML = '';
    const v = document.createElement('video');
    v.controls = true; v.playsInline = true; v.preload = 'metadata'; v.poster = fichier(p, '-poster.jpg'); v.src = fichier(p, '.mp4');
    v.style.aspectRatio = String(p.ratio);
    media.appendChild(v);
    $('.fiche-mur', d).textContent = mur(p.mur).titre;
    $('.fiche-titre', d).textContent = p.titre;
    $('.fiche-client', d).textContent = p.credit || '';
    $('.fiche-note', d).textContent = p.extrait ? 'Extrait de 2 minutes.' : '';
    $$('button', rangee).forEach((b) => b.setAttribute('aria-current', String(b.dataset.id === p.id)));
    const cur = $('[aria-current="true"]', rangee);
    if (cur) rangee.scrollTo({ left: cur.offsetLeft - (rangee.clientWidth - cur.offsetWidth) / 2, behavior: 'smooth' });
  }
  /* en bas : tous les autres montages, ceux du même mur en premier */
  function construit(p) {
    const rang = (q) => (D.murs.findIndex((m) => m.id === q.mur) - D.murs.findIndex((m) => m.id === p.mur) + D.murs.length) % D.murs.length;
    liste = D.projets.slice().sort((a, b) => rang(a) - rang(b));
    rangee.innerHTML = '';
    liste.forEach((q) => {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.id = q.id; b.setAttribute('aria-label', libelle(q));
      b.style.aspectRatio = String(q.ratio);
      b.innerHTML = `<img src="${fichier(q, '-m.jpg')}" alt="" loading="lazy">`;
      b.addEventListener('click', () => remplit(q));
      rangee.appendChild(b);
    });
  }
  function pas(k) { remplit(liste[(liste.indexOf(courant) + k + liste.length) % liste.length]); }
  $$('[data-pas]', d).forEach((b) => b.addEventListener('click', () => pas(+b.dataset.pas)));
  $('.fermer', d).addEventListener('click', () => d.close());
  d.addEventListener('close', () => { if (!d.open) media.innerHTML = ''; Son.reprend(); });
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  d.addEventListener('keydown', (e) => { if (e.target.tagName === 'VIDEO') return; if (e.key === 'ArrowRight') pas(1); if (e.key === 'ArrowLeft') pas(-1); });
  return { ouvre(p) { Son.suspend(); construit(p); if (!d.open) d.showModal(); remplit(p); } };
})();

/* ------------------------------------------------------------------ */
/* FORMULAIRE : le message part sur WhatsApp, prêt à envoyer (comme sur le portfolio de Louis) */
const WHATSAPP = '33749600068';
$('.formulaire').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.currentTarget, retour = $('.retour', f);
  const prenom = f.elements.prenom.value.trim(), message = f.elements.message.value.trim(), mail = f.elements.email.value.trim();
  const besoins = $$('input[name="besoin"]:checked', f).map((c) => c.value);
  if (!prenom || !message) { retour.textContent = 'Il manque ton prénom ou ton message.'; return; }
  const texte = `Bonjour Joachim, c’est ${prenom}.` + (besoins.length ? `\nJ’ai besoin de : ${besoins.join(', ')}.` : '') + `\n\n${message}` + (mail ? `\n\nMon e-mail : ${mail}` : '');
  const url = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(texte)}`;
  retour.innerHTML = `WhatsApp s’ouvre avec ton message prêt à envoyer. Rien ne s’ouvre ? <a href="${url}" target="_blank" rel="noopener">Clique ici</a>.`;
  if (!window.open(url, '_blank', 'noopener')) location.href = url;
});
})();
