# Schneidet geladene Commons-Videos klein und schreibt daten/videos.json. Aufruf: python3 build/videos.py <Ordner mit schnitt.txt, wahl.txt, meta.json, roh/>
import json, os, re, subprocess, sys, urllib.parse
from concurrent.futures import ThreadPoolExecutor
D = sys.argv[1]; Z = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
m = json.load(open(f'{D}/meta.json')); w = {z.split('|')[0]: z.strip().split('|')[1:] for z in open(f'{D}/wahl.txt')}
os.makedirs(f'{Z}/video', exist_ok=True)
def lizenz(l): # Link passend zum angezeigten Namen
    if l == 'CC0': return 'https://creativecommons.org/publicdomain/zero/1.0/'
    t = re.fullmatch(r'CC (BY(?:-SA)?) (\d\.\d)', l)
    if t: return f'https://creativecommons.org/licenses/{t[1].lower()}/{t[2]}/'
    if l == 'Public domain': return ''
    raise ValueError(f'Lizenz unbekannt: {l}')
def eins(z):
    k, i, ab, lang = z.split(); t = w[k][int(i)]; v = m[t]; aus = f'{Z}/video/{k}.mp4'; marke = f'{D}/fertig/{k}'
    os.makedirs(f'{D}/fertig', exist_ok=True)
    if not os.path.exists(aus) or not os.path.exists(marke) or open(marke).read() != z:
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-threads', '1', '-ss', ab, '-t', lang, '-i', f'{D}/roh/{k}-{i}', '-an', '-map_metadata', '-1', '-vf', "scale='min(640,iw)':-2,fps=25,format=yuv420p", '-c:v', 'libx264', '-profile:v', 'main', '-crf', '28', '-preset', 'slow', '-movflags', '+faststart', aus], check=True)
        open(marke, 'w').write(z)
    n = next((i for i, l in enumerate(v['liz']) if 'GFDL' not in l), 0)
    return k, dict(von=re.sub(r'https?://\S*?/([^/\s]+)/?(?=\s|$)', r'\1', v['von'])[:90], liz=v['liz'][n].strip(), lizurl=lizenz(v['liz'][n].strip()), titel=re.sub(r'\.\w+$', '', t), seite='https://commons.wikimedia.org/wiki/File:' + urllib.parse.quote(t.replace(' ', '_')))
with ThreadPoolExecutor(3) as p: r = dict(p.map(eins, [z.strip() for z in open(f'{D}/schnitt.txt') if z.strip()]))
json.dump(r, open(f'{Z}/daten/videos.json', 'w'), ensure_ascii=False, indent=0, sort_keys=True); print(len(r), 'Videos', sum(os.path.getsize(f'{Z}/video/{k}.mp4') for k in r) // 1000, 'kB')
