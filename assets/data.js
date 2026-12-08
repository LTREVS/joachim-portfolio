/* Contenu du portfolio de Joachim. Les murs du parcours et les montages accrochés dessus.
   Positions des cadres : en % de l'image de fond (16:9). cx, cy = centre du groupe, h = hauteur d'un cadre.
   places : centres posés à la main [x, y] quand le mur ne tient pas sur une seule rangée.
   credit : seulement ce que Joachim a confirmé. */
window.J = {
  murs: [
    { id: 'reels', nav: 'Reels', titre: 'Les Reels', fond: 'mur-a', cx: 50, cy: 46.5, h: 41, gap: 2.9 },
    { id: 'ads', nav: 'Ads', titre: 'Les Ads', fond: 'mur-b', cx: 49, cy: 47, h: 40, gap: 3.4 },
    { id: 'long', nav: 'Formats longs', titre: 'En horizontal', fond: 'mur-d', h: 23, places: [[37.4, 36.5], [62.6, 38], [50, 64]] }
  ],
  projets: [
    { id: 'reel-thibault', mur: 'reels', titre: 'Reel personal branding', ratio: 9 / 16 },
    { id: 'reel-lmor', mur: 'reels', titre: 'Reel', ratio: 9 / 16 },
    { id: 'reel-mathieu', mur: 'reels', titre: 'Reel', ratio: 9 / 16 },
    { id: 'ad-alec', mur: 'ads', titre: 'Ad', credit: 'Rushs : Alec Henry', ratio: 4 / 5 },
    { id: 'ad-learn-immo', mur: 'ads', titre: 'Ad', ratio: 9 / 16 },
    { id: 'ad-medhi', mur: 'ads', titre: 'Ad', ratio: 9 / 16 },
    { id: 'social-club', mur: 'long', titre: 'Intro vidéo', credit: 'Pour Le Social Club', ratio: 16 / 9 },
    { id: 'video-harry', mur: 'long', titre: 'Vidéo YouTube', credit: 'Rushs : Harry JMG', ratio: 16 / 9, extrait: true },
    { id: 'trailer-million', mur: 'long', titre: 'Trailer de podcast', ratio: 16 / 9 }
  ]
};
