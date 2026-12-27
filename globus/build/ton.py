"""Spricht alle Sätze aus saetze.json ein: ../ton/*.mp3 und ../daten/ton.json.
Braucht: pip install sherpa-onnx numpy, ffmpeg und das Modell sherpa-onnx-supertonic-3-tts-int8-2026-05-11
(github.com/k2-fsa/sherpa-onnx, Release tts-models).
Aufruf: python ton.py MODELLORDNER ZWISCHENORDNER [Teil Anzahl] | python ton.py fertig ZWISCHENORDNER
Bereits gesprochene Sätze liegen im Zwischenordner und werden wiederverwendet."""
import json, os, re, subprocess, sys
import numpy as np
HIER = os.path.dirname(os.path.abspath(__file__))
STIMME, SCHRITTE, TEMPO, SR = 1, 8, .82, 44100
KANN = set('en ko ja ar bg cs da de el es et fi fr hi hr hu id it lt lv nl pl pt ro ru sk sl sv tr uk vi'.split())
E = ['null', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf', 'dreizehn', 'vierzehn', 'fünfzehn', 'sechzehn', 'siebzehn', 'achtzehn', 'neunzehn']
Z = ['', '', 'zwanzig', 'dreißig', 'vierzig', 'fünfzig', 'sechzig', 'siebzig', 'achtzig', 'neunzig']
def u100(n): return E[n] if n < 20 else (E[n % 10] + 'und' if n % 10 else '') + Z[n // 10]
def u1000(n): return (E[n // 100] + 'hundert' if n >= 100 else '') + (u100(n % 100) if n % 100 or n == 0 else '')
def wort(n, hundert=False):
    if hundert and 1100 <= n < 2000: w = E[n // 100] + 'hundert' + (u100(n % 100) if n % 100 else '')
    elif n >= 1000: w = u1000(n // 1000) + 'tausend' + (u1000(n % 1000) if n % 1000 else '')
    else: w = u1000(n)
    return w + 's' if n % 100 == 1 else w
def ordnung(n): return {1: 'ersten', 3: 'dritten', 7: 'siebten'}.get(n) or wort(n) + ('ten' if n < 20 else 'sten')
MON = 'Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember'
def sprechtext(t):
    t = t.replace('St. ', 'Sankt ').replace('D.C.', 'D C').replace('K2', 'K zwei').replace('Formel-1-', 'Formel-eins-').replace('N\'Djamena', 'Ndschamena').replace('T. rex', 'T rex')
    t = re.sub(r'(\d{1,2})\. (?=' + MON + ')', lambda m: ordnung(int(m[1])) + ' ', t)
    t = re.sub(r'(\d{4})er-', lambda m: wort(int(m[1]), True) + 'er ', t)
    t = re.sub(r'\d{1,3}(?:\.\d{3})+', lambda m: wort(int(m[0].replace('.', ''))), t)
    t = re.sub(r'(\d+),(\d+)', lambda m: wort(int(m[1])) + ' Komma ' + ' '.join(wort(int(z)) for z in m[2]), t)
    return re.sub(r'\d+', lambda m: wort(int(m[0]), True), t)
def zuschneiden(x):
    h = np.where(np.abs(x) > .012)[0]
    if not len(h): return x
    x = x[max(0, h[0] - int(.03 * SR)):h[-1] + int(.09 * SR)].copy()
    n = min(len(x), int(.02 * SR)); x[:n] *= np.linspace(0, 1, n); x[-n:] *= np.linspace(1, 0, n)
    laut = np.sqrt(np.mean(x[np.abs(x) > .02] ** 2)) if (np.abs(x) > .02).any() else .1
    return x * min(.13 / laut, .95 / max(1e-6, np.abs(x).max()))
def modell(M):
    import sherpa_onnx as so
    p = lambda n: os.path.join(M, n)
    return so, so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(num_threads=1, provider='cpu', supertonic=so.OfflineTtsSupertonicModelConfig(
        duration_predictor=p('duration_predictor.int8.onnx'), text_encoder=p('text_encoder.int8.onnx'), vector_estimator=p('vector_estimator.int8.onnx'), vocoder=p('vocoder.int8.onnx'),
        tts_json=p('tts.json'), unicode_indexer=p('unicode_indexer.bin'), voice_style=p('voice.bin')))))
def sprechen(so, tts, t, lang):
    best = None
    for versuch in range(4):
        g = so.GenerationConfig(); g.sid = STIMME; g.num_steps = SCHRITTE; g.speed = TEMPO - (.1 if len(t) <= 18 else .05 if len(t) <= 35 else 0)  # kurze Sätze noch ruhiger
        g.extra['lang'] = lang
        x = zuschneiden(np.array(tts.generate(t, g).samples, dtype=np.float32)); d = len(x) / SR; r = len(t) / max(d, .01)
        gut = .25 < d and (6.5 < r < 20 if len(t) > 25 else d < 1.2 + len(t) * .13)
        if best is None or gut: best = x
        if gut: break
    return best
if __name__ == '__main__':
    D = json.load(open(HIER + '/saetze.json'))
    if sys.argv[1] != 'fertig':
        M, Zw = sys.argv[1:3]; teil, anz = (int(a) for a in sys.argv[3:5]) if len(sys.argv) > 4 else (0, 1)
        os.makedirs(Zw, exist_ok=True); so, tts = modell(M)
        alle = [p for f in sorted(D['saetze'], key=lambda f: (len(f) == 2, f)) for p in D['saetze'][f]][teil::anz]
        for i, (k, s) in enumerate(alle):
            z = f'{Zw}/{k}.npy'
            if os.path.exists(z): continue
            lang = 'de'; t = s
            if s.startswith('gruss:'): c = s[6:]; ech, laut = D['gruss'][c]; q = {'bs': 'hr', 'sr': 'hr', 'cnr': 'hr'}.get(c, c); lang, t = (q, 'Zdravo!' if q != c else ech) if q in KANN else ('de', laut + '!')
            else: t = sprechtext(s)
            x = sprechen(so, tts, t, lang); np.save(z + '.tmp.npy', (x * 32767).astype(np.int16)); os.replace(z + '.tmp.npy', z)
            if i % 50 == 0: print(i, len(alle), flush=True)
    else:
        Zw = sys.argv[2]; os.makedirs(HIER + '/../ton', exist_ok=True); V = {}
        for f, l in D['saetze'].items():
            st = np.zeros(int(.2 * SR), np.int16); teile = [st]; n = len(st); V[f] = []
            for k, s in l: x = np.load(f'{Zw}/{k}.npy'); V[f].append([k, round(n / SR, 2), round(len(x) / SR + .1, 2)]); teile += [x, st]; n += len(x) + len(st)
            subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '32k', f'{HIER}/../ton/{f}.mp3'], input=np.concatenate(teile).tobytes(), check=True)
        open(HIER + '/../daten/ton.json', 'w').write('{\n' + ',\n'.join(json.dumps(f) + ':' + json.dumps(v, separators=(',', ':')) for f, v in V.items()) + '\n}\n')
        print(len(V), 'Dateien')
