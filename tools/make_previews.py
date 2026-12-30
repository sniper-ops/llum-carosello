#!/usr/bin/env python3
"""Crea le anteprime web per una nuova scheda e stampa la voce da incollare in SETS (index.html).

Uso:     python3 tools/make_previews.py "<cartella foto/video>" <prefisso>
Esempio: python3 tools/make_previews.py ~/Downloads/"4.5 5" g1

Il prefisso deve essere nuovo (non usato da un'altra scheda).
Servono Pillow (pip install pillow) e ffmpeg. Gli originali non vengono toccati.
"""
import sys, os, re, json, subprocess, argparse
from PIL import Image, ImageOps

ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('prefix')
ap.add_argument('--out', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'm'))
a = ap.parse_args()
os.makedirs(a.out, exist_ok=True)
run = lambda *c: subprocess.run(c, check=True, capture_output=True, text=True).stdout
items = []
for n, f in enumerate(sorted(os.listdir(a.src))):
    p = os.path.join(a.src, f); b, e = os.path.splitext(f); e = e.lower()
    if f.startswith('.'): continue
    code = b.split('collettivo-')[-1]
    sid = f"{a.prefix}_{n:03d}_{re.sub(r'[^A-Za-z0-9]+', '_', code)[:40].strip('_')}"
    o = os.path.join(a.out, sid)
    it = dict(id=sid, code=code if len(code) <= 22 else code[:20] + '…', fn=f, v=False, img=f'm/{sid}.jpg')
    if e in ('.jpg', '.jpeg', '.png'):
        im = ImageOps.exif_transpose(Image.open(p)); w, h = im.size
        icc = im.info.get('icc_profile')
        im = im.convert('RGB'); im.thumbnail((1200, 1500)); im.save(o + '.jpg', quality=82, icc_profile=icc)
    elif e in ('.mp4', '.mov'):
        run('ffmpeg', '-v', 'error', '-y', '-i', p, '-vf', 'scale=540:-2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'veryfast',
            '-crf', '26', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', o + '.mp4')
        run('ffmpeg', '-v', 'error', '-y', '-ss', '1', '-i', p, '-frames:v', '1', '-vf', 'scale=540:-2', '-q:v', '4', o + '.jpg')
        w, h = Image.open(o + '.jpg').size
        it.update(v=True, vid=f'm/{sid}.mp4')
    else: continue
    it['r'] = round(w / h, 4); items.append(it)
print(f" {a.prefix}:{{label:'NOME SCHEDA',ev:'TITOLO NEL MESSAGGIO',ar:0.8,items:{json.dumps(items, ensure_ascii=False)}}},")
