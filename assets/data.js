/* Contenu du portfolio de Joachim. Les murs du parcours et les montages accrochés dessus.
   Positions des cadres : en % de l'image de fond (16:9). cx, cy = centre du groupe, h = hauteur d'un cadre. */
window.J = {
  murs: [
    { id: 'reels', nav: 'Reels', titre: 'Les Reels', sous: '', fond: 'mur-a', cx: 50, cy: 46.5, h: 41, gap: 2.6 },
    { id: 'ads', nav: 'Ads', titre: 'Les Ads', sous: '', fond: 'mur-b', cx: 49, cy: 47, h: 40, gap: 3 },
    { id: 'long', nav: 'Formats longs', titre: 'En horizontal', sous: '', fond: 'mur-c', cx: 50, cy: 46, h: 22.5, gap: 3, decal: 0.6 }
  ],
  projets: [
    { id: 'reel-thibault', mur: 'reels', titre: 'Personal brand', client: 'Thibault', ratio: 9 / 16 },
    { id: 'reel-lmor', mur: 'reels', titre: 'Reel', client: 'LMOR', ratio: 9 / 16 },
    { id: 'reel-mathieu', mur: 'reels', titre: 'Reel', client: 'Mathieu Jacquemoud', ratio: 9 / 16 },
    { id: 'ad-alec', mur: 'ads', titre: 'Ad', client: 'Alec Henry', ratio: 4 / 5 },
    { id: 'ad-learn-immo', mur: 'ads', titre: 'Ad', client: 'Learn Immo', ratio: 9 / 16 },
    { id: 'ad-medhi', mur: 'ads', titre: 'Subconscient', client: 'Medhi', ratio: 9 / 16 },
    { id: 'trailer-million', mur: 'long', titre: 'Trailer de podcast', client: 'Le million ou rien', ratio: 16 / 9 },
    { id: 'video-harry', mur: 'long', titre: 'Vidéo YouTube', client: 'Harry JMG', ratio: 16 / 9, extrait: true }
  ]
};
