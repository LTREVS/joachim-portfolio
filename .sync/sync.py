#!/usr/bin/env python3
"""Met le site à jour depuis le dossier Drive de Joachim.

Le dossier Drive contient trois sous-dossiers : Reels, Ads, Horizontal, avec exactement 3 vidéos chacun.
Le nom du fichier devient le titre (un « 1 - » devant sert seulement à choisir l'ordre).

  python3 sync.py liste   <sortie.json>                 liste le Drive (DRIVE_FOLDER) et vérifie la règle des 3
  python3 sync.py prepare <liste.json> <site> <cache>   télécharge ce qui est nouveau, prépare les vidéos, écrit data.js
  python3 sync.py local   <dossier> <liste.json>        même liste, à partir d'un dossier du Mac (pour tester)
"""
import json, os, re, shutil, subprocess, sys, hashlib
from pathlib import Path

MURS = {'reels': 'Reels', 'ads': 'Ads', 'long': 'Horizontal'}
EXT = ('.mp4', '.mov', '.m4v', '.webm')
FF = os.environ.get('FFMPEG', 'ffmpeg')
# Si un fichier garde ce titre, on garde ses réglages (crédit, extrait, départ de la boucle).


def titre(nom):
    t = Path(nom).stem
    t = re.sub(r'^\s*\d{1,2}\s*[-.)]\s*', '', t)
    return t.strip(' _-') or Path(nom).stem


def range_par_mur(fichiers):
    """fichiers : liste de (chemin 'Reels/x.mp4', identifiant)."""
    murs, erreurs = {}, []
    for mur, dossier in MURS.items():
        liste = []
        for chemin, ident in fichiers:
            p = Path(chemin)
            if p.parent.name.strip().lower() == dossier.lower() and p.suffix.lower() in EXT and not p.name.startswith('.'):
                liste.append({'nom': p.name, 'source': ident})
        liste.sort(key=lambda f: f['nom'].lower())
        if len(liste) != 3:
            erreurs.append(f'Dossier {dossier} : {len(liste)} vidéo(s) au lieu de 3.')
        murs[mur] = liste
    if erreurs:
        sys.exit('Le site n’est pas modifié.\n' + '\n'.join(erreurs))
    return murs


def liste_drive(sortie):
    import gdown
    fichiers = gdown.download_folder(id=os.environ['DRIVE_FOLDER'], skip_download=True, quiet=True)
    if not fichiers:
        sys.exit('Impossible de lire le dossier Drive (partage par lien désactivé ?). Le site n’est pas modifié.')
    murs = range_par_mur([(f.path, f.id) for f in fichiers])
    Path(sortie).write_text(json.dumps(murs, ensure_ascii=False, indent=1))


def liste_locale(dossier, sortie):
    fichiers = [(str(p), str(p)) for p in Path(dossier).glob('*/*')]
    Path(sortie).write_text(json.dumps(range_par_mur(fichiers), ensure_ascii=False, indent=1))


def ffmpeg(*args):
    subprocess.run([FF, '-nostdin', '-y', '-loglevel', 'error', *args], check=True, stdin=subprocess.DEVNULL)


def mesure(fichier):
    """(largeur, hauteur, durée) lues dans la sortie de ffmpeg."""
    out = subprocess.run([FF, '-nostdin', '-hide_banner', '-i', str(fichier)], capture_output=True, text=True, errors='replace').stderr
    wh = re.search(r'Video:.*?, (\d{2,5})x(\d{2,5})', out)
    d = re.search(r'Duration: (\d+):(\d+):([\d.]+)', out)
    if not wh or not d:
        sys.exit(f'Vidéo illisible : {Path(fichier).name}. Le site n’est pas modifié.')
    return int(wh[1]), int(wh[2]), int(d[1]) * 3600 + int(d[2]) * 60 + float(d[3])


def encode(source, dest, mur, reglage):
    large = mur == 'long'
    _, _, duree = mesure(source)
    debut = min(reglage.get('debut', duree * 0.15), max(duree - 6, 0))
    coupe = ['-t', '120'] if reglage.get('extrait') and duree > 125 else []
    sc = "scale='min(1920,iw)':-2" if large else "scale='min(1080,iw)':-2"
    v = ['-c:v', 'libx264', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart']
    ffmpeg('-i', str(source), *coupe, '-map', '0:v:0', '-map', '0:a:0?', '-vf', sc, *v, '-crf', '19', '-c:a', 'aac', '-b:a', '160k', str(dest / 'video.mp4'))
    ffmpeg('-ss', f'{debut:.2f}', '-i', str(source), '-t', '6', '-an', '-vf', f"scale={960 if large else 540}:-2,fps=30", *v, '-crf', '23', str(dest / 'loop.mp4'))
    for nom, w, q in (('poster.jpg', 1920 if large else 1080, '3'), ('m.jpg', 800 if large else 480, '4')):
        ffmpeg('-ss', f'{debut:.2f}', '-i', str(source), '-frames:v', '1', '-vf', f'scale={w}:-2', '-q:v', q, str(dest / nom))


def lit_data(chemin):
    js = chemin.read_text()
    code = 'const window={};' + js + ';process.stdout.write(JSON.stringify(window.J))'
    return js, json.loads(subprocess.run(['node', '-e', code], capture_output=True, text=True, check=True).stdout)


def prepare(liste, site, cache):
    murs = json.loads(Path(liste).read_text())
    site, cache = Path(site), Path(cache)
    js, data = lit_data(site / 'assets/data.js')
    anciens = {p['titre'].strip(' _').lower(): p for p in data['projets']}
    projets, sorties = [], []
    for mur, fichiers in murs.items():
        for f in fichiers:
            t = titre(f['nom'])
            vieux = anciens.get(t.lower(), {})
            cle = hashlib.sha1(f"{f['source']}|{mur}|{t}".encode()).hexdigest()[:10]
            dossier = cache / cle
            if not (dossier / 'ok').exists():
                dossier.mkdir(parents=True, exist_ok=True)
                source = Path(f['source'])
                if not source.exists():
                    import gdown
                    source = dossier / ('source' + Path(f['nom']).suffix.lower())
                    if not gdown.download(id=f['source'], output=str(source), quiet=True):
                        sys.exit(f"Téléchargement impossible : {f['nom']}. Le site n’est pas modifié.")
                print('Préparation :', t, flush=True)
                encode(source, dossier, mur, vieux)
                if source.parent == dossier:
                    source.unlink()
                (dossier / 'ok').touch()
            w, h, _ = mesure(dossier / 'video.mp4')
            if (mur == 'long') != (w > h):
                sens = 'horizontale' if mur == 'long' else 'verticale'
                sys.exit(f"« {t} » doit être une vidéo {sens} pour le dossier {MURS[mur]}. Le site n’est pas modifié.")
            ident = f'{mur}-{cle}'
            p = {'id': ident, 'mur': mur, 'titre': t, 'ratio': round(w / h, 4)}
            p.update({k: vieux[k] for k in ('credit', 'extrait', 'debut') if k in vieux})
            projets.append(p)
            sorties.append((dossier, ident))

    # Tout est prêt : on remplace les médias du site
    medias = site / 'assets/p'
    shutil.rmtree(medias, ignore_errors=True)
    medias.mkdir(parents=True)
    for dossier, ident in sorties:
        for src, suf in (('video.mp4', '.mp4'), ('loop.mp4', '-loop.mp4'), ('poster.jpg', '-poster.jpg'), ('m.jpg', '-m.jpg')):
            shutil.copy(dossier / src, medias / (ident + suf))
    debut = js.index('  projets: [')
    fin = js.index('\n  ]', debut) + len('\n  ]')
    lignes = ',\n'.join('    ' + json.dumps(p, ensure_ascii=False) for p in projets)
    (site / 'assets/data.js').write_text(js[:debut] + '  projets: [\n' + lignes + '\n  ]' + js[fin:])
    print('OK', len(projets), 'vidéos')


if __name__ == '__main__':
    commande = {'liste': liste_drive, 'local': liste_locale, 'prepare': prepare}[sys.argv[1]]
    commande(*sys.argv[2:])
