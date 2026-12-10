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
  { nom: 'arrivee', segs: [[sDernier + 0.15, fin, 2.1, 6]] }
].map((f) => ({ ...f, v: $(`.plan[data-plan="${f.nom}"] video.film`), pret: false }));
function chargeFilm(f, url) {
  return fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.blob(); }).then((b) => new Promise((ok) => {
    const t = f.v.currentTime || 0;
    f.v.preload = 'auto'; f.v.muted = true; f.v.src = URL.createObjectURL(b);
    f.v.addEventListener('loadeddata', () => { f.v.pause(); f.v.currentTime = t; f.pret = true; f.v.classList.add('pret'); reveille(); ok(); }, { once: true });
  }));
}
function tempsFilm(f, p) {
  const d = f.v.duration - 0.05, k = d / f.segs[f.segs.length - 1][3];
  let t = f.segs[0][2];
  for (const [p0, p1, t0, t1] of f.segs) { if (p >= p1) t = t1; else if (p > p0) { t = t0 + (t1 - t0) * (p - p0) / (p1 - p0); break; } else break; }
  return clamp(t * k, 0, d);
}
function majFilm(p) {
  let encore = false;
  for (const f of FILMS) {
    if (!f.pret || !f.v.duration) continue;
    const voulu = tempsFilm(f, p);
    if (Math.abs(f.v.currentTime - voulu) < 1 / 48) continue;
    if (!f.v.seeking) f.v.currentTime = voulu;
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
  const telPlace = (k) => {                          // % de l'écran debout : verticales sur 2 colonnes, horizontales empilées
    if (vert) { const rang = Math.floor(k / 2), seul = items.length % 2 && k === items.length - 1; return { x: seul ? 50 : (k % 2 ? 72 : 28), y: 32 + rang * 36 + (k % 2 && !seul ? 3 : 0), w: 38 }; }
    return { x: k % 2 ? 54 : 46, y: 26 + k * 22.5, w: 84 };
  };
  const cadres = items.map((p, k) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'cadre'; b.tabIndex = -1;
    b.setAttribute('aria-label', libelle(p));
    const decal = m.decal ?? 3;                      // accrochage en quinconce : un cadre plus haut, le suivant plus bas
    const place = m.places ? m.places[k] : [x + larg[k] / 2, m.cy + (k % 2 ? decal : -decal)];
    b.style.left = place[0] + '%'; b.style.top = place[1] + '%';
    const tp = telPlace(k);
    b.style.setProperty('--tl', tp.x + '%'); b.style.setProperty('--tt', tp.y + '%'); b.style.setProperty('--tw', tp.w + '%'); b.style.setProperty('--ra', String(p.ratio));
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
  b.addEventListener('click', () => sauteVers(yPour(i < NB ? debutMur(i) + 0.06 : 0.99)));
  planCases.appendChild(b);
});

/* Le feu du salon : flammes dessinées en direct dans l'âtre, uniquement quand le salon est à l'écran */
const feuCv = $('.feu canvas'), feuCtx = feuCv.getContext('2d'), feuPlan = $('[data-plan="salon"]');
const FW = 227, FH = 57;                               // l'âtre dans l'image 1920 x 1080 : 227 x 57 px
feuCv.width = FW * 2; feuCv.height = FH * 2; feuCtx.scale(2, 2);
let feuId = null;
const FLAMMES = Array.from({ length: 15 }, (_, i) => ({ x: 14 + i * 14.2, h: 12 + ((i * 7) % 9) * 2, ph: i * 1.7, vit: 2.6 + (i % 4) * 0.7, l: 13 + (i % 3) * 3 }));
function dessineFeu(t) {
  const c = feuCtx; c.clearRect(0, 0, FW, FH);
  c.globalCompositeOperation = 'source-over';
  const fond = c.createLinearGradient(0, 4, 0, FH - 4); fond.addColorStop(0, 'rgba(14,8,4,.96)'); fond.addColorStop(1, 'rgba(40,18,6,.96)');
  c.fillStyle = fond; c.fillRect(6, 5, FW - 12, FH - 12);        // masque les flammes fixes de l'image
  c.globalCompositeOperation = 'lighter';
  const base = FH - 8;
  for (const f of FLAMMES) {
    const n = 0.5 + 0.28 * Math.sin(t * f.vit + f.ph) + 0.22 * Math.sin(t * f.vit * 2.3 + f.ph * 1.9);
    const h = f.h * (0.55 + 0.75 * n), dx = Math.sin(t * 1.7 + f.ph) * 3.2, w = f.l * (0.8 + 0.3 * n);
    const g = c.createLinearGradient(0, base, 0, base - h);
    g.addColorStop(0, 'rgba(255,214,120,.95)'); g.addColorStop(0.35, 'rgba(255,150,40,.75)'); g.addColorStop(1, 'rgba(230,60,10,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(f.x - w / 2, base);
    c.quadraticCurveTo(f.x - w / 3 + dx * 0.4, base - h * 0.55, f.x + dx, base - h);
    c.quadraticCurveTo(f.x + w / 3 + dx * 0.4, base - h * 0.55, f.x + w / 2, base); c.closePath(); c.fill();
  }
  const braise = c.createLinearGradient(0, base - 3, 0, FH - 5); braise.addColorStop(0, 'rgba(255,170,60,.55)'); braise.addColorStop(1, 'rgba(120,40,8,.3)');
  c.fillStyle = braise; c.fillRect(8, base - 3, FW - 16, 8);
  // lueur sur la pierre au-dessus et autour : respiration lente
  feuPlan.style.setProperty('--lueur', (0.8 + 0.2 * Math.sin(t * 5.3) * Math.sin(t * 1.9 + 1)).toFixed(3));
}
function boucleFeu(ms) { dessineFeu(ms / 1000); feuId = requestAnimationFrame(boucleFeu); }
function majFeu(visible) {
  if (visible && feuId === null) { if (mqMouv.matches) dessineFeu(1.3); else feuId = requestAnimationFrame(boucleFeu); }
  else if (!visible && feuId !== null) { cancelAnimationFrame(feuId); feuId = null; }
}
const liensMur = [];


/* ------------------------------------------------------------------ */
/* AMBIANCE SONORE : un jazz très doux et le crépitement du feu, fabriqués en direct (Web Audio), aucun fichier.
   Rien ne démarre sans un clic sur le bouton haut-parleur. Le feu se fait entendre en arrivant dans le salon. */
const Son = (() => {
  const bouton = $('.son');
  let ctx = null, sortie = null, mus = null, feu = null, analyse = null, actif = false, timer = null, crepit = null;
  let battement = 0, prochain = 0, volFeu = 0, cibleFeu = 0, bruit = null;
  const BPM = 66, T = 60 / BPM, SWING = 0.18 * T;
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  // Dm9 | G13 | Cmaj9 | Am9 : basse, accord, gamme pour les petites notes aiguës
  const ACC = [
    { b: 38, a: [65, 69, 72, 76], g: [74, 77, 79, 81, 84] },
    { b: 43, a: [65, 69, 71, 76], g: [71, 74, 76, 79, 81] },
    { b: 36, a: [64, 71, 74, 79], g: [72, 76, 79, 81, 83] },
    { b: 45, a: [67, 71, 72, 76], g: [72, 74, 76, 79, 81] }
  ];
  function construit() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    sortie = ctx.createGain(); sortie.gain.value = 0.0; analyse = ctx.createAnalyser(); analyse.fftSize = 512;
    const fin = ctx.createBiquadFilter(); fin.type = 'lowpass'; fin.frequency.value = 5200;
    sortie.connect(fin); fin.connect(analyse); analyse.connect(ctx.destination);
    // réverbération douce : une réponse de bruit qui s'éteint
    const n = Math.floor(ctx.sampleRate * 2.2), imp = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = imp.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6); }
    const rev = ctx.createConvolver(); rev.buffer = imp; const revG = ctx.createGain(); revG.gain.value = 0.34; rev.connect(revG); revG.connect(sortie);
    mus = ctx.createGain(); mus.gain.value = 0.9; mus.connect(sortie); mus.connect(rev);
    feu = ctx.createGain(); feu.gain.value = 0; feu.connect(sortie);
    const len = ctx.sampleRate * 2; bruit = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = bruit.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // le souffle grave du feu, en continu
    const s = ctx.createBufferSource(); s.buffer = bruit; s.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    const g = ctx.createGain(); g.gain.value = 0.5; s.connect(lp); lp.connect(g); g.connect(feu); s.start();
  }
  function piano(m, t, dur, v) {                       // piano électrique doux : une note grave, un timbre cloche qui s'éteint vite
    const f = hz(m), g = ctx.createGain(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2300;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    [[1, 1, 0], [2, 0.22, 3], [4, 0.05, -4]].forEach(([k, a, det]) => {
      const o = ctx.createOscillator(), og = ctx.createGain(); o.type = k === 1 ? 'triangle' : 'sine'; o.frequency.value = f * k; o.detune.value = det; og.gain.value = a;
      o.connect(og); og.connect(g); o.start(t); o.stop(t + dur + 0.1);
    });
    g.connect(lp); lp.connect(mus);
  }
  function basse(m, t, dur, v) {
    const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter(); o.type = 'sine'; o.frequency.value = hz(m); lp.type = 'lowpass'; lp.frequency.value = 520;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(lp); lp.connect(mus); o.start(t); o.stop(t + dur + 0.1);
  }
  function balai(t, v) {                               // un balai sur la caisse claire : du bruit filtré, très court
    const s = ctx.createBufferSource(); s.buffer = bruit; const hp = ctx.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 6200; hp.Q.value = 0.7;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.12);
    s.connect(hp); hp.connect(g); g.connect(mus); s.start(t, Math.random()); s.stop(t + 0.15);
  }
  function mesure(b) {                                 // une mesure (4 temps) de la grille
    const c = ACC[Math.floor(battement / 4) % ACC.length], t0 = prochain, hum = () => (Math.random() - 0.5) * 0.012;
    for (let i = 0; i < 4; i++) {
      const t = t0 + i * T + (i % 2 ? 0 : 0);
      basse(i % 2 ? c.b + 7 : c.b, t + hum(), T * 0.95, 0.15);
      if (i === 1 || i === 3) balai(t, 0.022);
      balai(t + T * 0.5 + SWING * 0.5, 0.01);
    }
    c.a.forEach((m, k) => piano(m, t0 + k * 0.02 + hum(), T * 3.2, 0.032));                          // l'accord, tenu
    if (Math.random() < 0.8) c.a.slice(1).forEach((m, k) => piano(m, t0 + T * 2.5 + SWING + k * 0.015, T * 1.1, 0.02));   // une petite relance
    for (let i = 0; i < 2; i++) if (Math.random() < 0.55) piano(c.g[Math.floor(Math.random() * c.g.length)] + 12, t0 + T * (1 + i * 2) + SWING * (Math.random() < 0.5 ? 1 : 0), T * 1.6, 0.017);   // une note aiguë, de temps en temps
  }
  function planifie() {
    while (prochain < ctx.currentTime + 1.4) { mesure(); prochain += 4 * T; battement += 4; }
  }
  function craque() {                                  // un petit claquement de bûche, à intervalle irrégulier
    if (!actif) return;
    if (volFeu > 0.02) {
      const t = ctx.currentTime, s = ctx.createBufferSource(); s.buffer = bruit;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900 + Math.random() * 4200; bp.Q.value = 1.2 + Math.random() * 3;
      const g = ctx.createGain(), v = (Math.random() < 0.12 ? 0.9 : 0.28) * (0.4 + Math.random() * 0.6), dur = 0.012 + Math.random() * 0.06;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.0015); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
      s.connect(bp); bp.connect(g); g.connect(feu); s.start(t, Math.random() * 1.8); s.stop(t + dur + 0.05);
    }
    crepit = setTimeout(craque, 25 + Math.random() * 230);
  }
  function lisse() {                                   // le volume du feu suit la position, sans à-coup
    volFeu += (cibleFeu - volFeu) * 0.06; if (feu) feu.gain.value = volFeu * 0.8;
  }
  function active(oui) {
    actif = oui; bouton.setAttribute('aria-pressed', String(oui)); $('.son-txt', bouton).textContent = oui ? 'Couper l’ambiance sonore' : 'Activer l’ambiance sonore';
    if (oui) {
      if (!ctx) construit();
      ctx.resume(); prochain = ctx.currentTime + 0.15; battement = 0;
      sortie.gain.cancelScheduledValues(ctx.currentTime); sortie.gain.setTargetAtTime(0.85, ctx.currentTime, 1.2);
      clearInterval(timer); timer = setInterval(() => { planifie(); lisse(); }, 100); planifie();
      clearTimeout(crepit); craque();
    } else if (ctx) {
      sortie.gain.cancelScheduledValues(ctx.currentTime); sortie.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
      setTimeout(() => { if (!actif) { clearInterval(timer); clearTimeout(crepit); ctx.suspend(); } }, 1200);
    }
  }
  bouton.addEventListener('click', () => active(!actif));
  document.addEventListener('visibilitychange', () => { if (!ctx || !actif) return; if (document.hidden) ctx.suspend(); else ctx.resume(); });
  return {
    proximite(p) { cibleFeu = clamp((p - (fin - 0.12)) / 0.1, 0, 1); },
    niveau() { if (!analyse) return -1; const d = new Uint8Array(analyse.fftSize); analyse.getByteTimeDomainData(d); let s = 0; for (const x of d) s += (x - 128) * (x - 128); return Math.sqrt(s / d.length) / 128; }
  };
})();
window.__son = Son;

let cible = 0, vue = 0, rafId = null, dernier = 0;
/* Longueur de scroll de chaque tronçon : [fin du tronçon en progression, vh de scroll par unité de progression].
   Entre les murs on défile court ; l'arrivée au salon garde sa lenteur. */
const TRONCONS = [[DEBUT, 1520]];
D.murs.forEach((m, i) => {
  const s = debutMur(i);
  TRONCONS.push([s + 0.045, 2000], [s + 0.15, 780]);   // arrivée devant le mur, puis arrêt face au mur
  if (i < NB - 1) TRONCONS.push([s + PAS, 2600]);      // retour dans la galerie, vers le mur suivant
});
TRONCONS.push([1, 1600]);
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
    const proche = p > w.s - 0.1 && p < w.s + 0.2;
    w.cadres.forEach((c) => {
      const v = $('video', c);
      if (proche) { if (!v.src) { v.preload = 'auto'; v.src = v.dataset.src; } if (v.paused) v.play().catch(() => {}); }
      else if (!v.paused) v.pause();
    });
  });
  jauge.style.transform = `scaleX(${p.toFixed(4)})`;
  majPlan(p); majFeu(p > fin - 0.012); Son.proximite(p);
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
mqMouv.addEventListener('change', appliqueMode);
cible = vue = progression(); rend(vue);
// le film ne se charge que sur grand écran, version légère puis pleine qualité (sauf économie de données)
if (!root.classList.contains('fixe')) {
  const debout = ecranDebout();                      // films recadrés en vertical, version légère seulement
  const econome = debout || !!(navigator.connection && navigator.connection.saveData);
  const L = debout ? '-m' : '-l';
  const [fp, fm, fa] = FILMS;
  const hd = (f) => (econome ? null : chargeFilm(f, `assets/${f.nom}-scrub.mp4`).catch(() => {}));
  chargeFilm(fp, `assets/porte-scrub${L}.mp4`).catch(() => {})
    .then(() => chargeFilm(fm, `assets/marche-scrub${L}.mp4`).catch(() => {}))
    .then(() => chargeFilm(fa, `assets/arrivee-scrub${L}.mp4`).catch(() => {}))
    .then(() => hd(fp)).then(() => hd(fm)).then(() => hd(fa));
}

/* Aller à un mur : fondu, saut, fondu (jamais de défilement en accéléré) */
const rideau = $('.rideau');
function yPour(p) { return section.getBoundingClientRect().top + scrollY + (interpole(p, 1, 0) / COURSE) * (section.offsetHeight - innerHeight); }
function sauteVers(y) {
  rideau.classList.add('on');
  setTimeout(() => { scrollTo({ top: y, behavior: 'instant' }); cible = vue = progression(); rend(vue); requestAnimationFrame(() => rideau.classList.remove('on')); }, 460);
}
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
  d.addEventListener('close', () => { if (!d.open) media.innerHTML = ''; });
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  d.addEventListener('keydown', (e) => { if (e.target.tagName === 'VIDEO') return; if (e.key === 'ArrowRight') pas(1); if (e.key === 'ArrowLeft') pas(-1); });
  return { ouvre(p) { construit(p); d.showModal(); remplit(p); } };
})();

/* ------------------------------------------------------------------ */
/* FORMULAIRE : pas encore branché, on le dit honnêtement */
$('.formulaire').addEventListener('submit', (e) => {
  e.preventDefault();
  $('.retour').textContent = 'Le formulaire n’est pas encore branché. Il le sera très vite.';
});
})();
