"""prova_link.py <porta A> <porta B> <cartella>: A mostra il QR, B lo inquadra con la fotocamera, poi si scambiano prodotti."""
import sys, time, os, re, subprocess
src = open('tools/prova.py', encoding='utf-8').read().split('if __name__')[0]
a, b, out = sys.argv[1:4]
def device(p):
    env = {}; argv, sys.argv = sys.argv, ['x', p, out]; exec(src, env); sys.argv = argv; return env
A, B = device(a), device(b)
for d in (A, B):
    d['sh']('settings put system accelerometer_rotation 0'); d['sh']('settings put system user_rotation 0'); d['sh']('logcat -c'); d['sh']('pm clear it.casa.frigo')
    for p in ('CAMERA', 'POST_NOTIFICATIONS'): d['sh']('pm grant it.casa.frigo android.permission.' + p)
    d['sh']('am start -W -n it.casa.frigo/.MainActivity')
time.sleep(4)
A['tap']('Aggiungi senza codice'); A['tap']('Mele'); A['tap']('Aggiungi'); time.sleep(1)
A['tap']('Collega dispositivi'); A['shot']('L1'); A['tap']('Condividi questo frigo'); time.sleep(4); A['shot']('L2')
from PIL import Image
im = Image.open(os.path.join(out, a + '-L2.png')).convert('RGB'); w, h = im.size
px = im.load(); white = lambda c: min(c) > 252
rows = [y for y in range(h) if sum(white(px[x, y]) for x in range(0, w, 4)) > w / 4 * .1]
im.save(os.path.join(out, 'qr-intero.png'))
bb = eval(os.environ.get('QR', 'None')) or None
if not bb:  # riquadro bianco del QR: la zona più grande di bianco puro
    xs = [x for x in range(w) if sum(px[x, y] == (255, 255, 255) for y in range(0, h, 4)) > 60]; ys = [y for y in range(h) if sum(px[x, y] == (255, 255, 255) for x in range(0, w, 4)) > 60]
    bb = (min(xs), min(ys), max(xs), max(ys))
print('riquadro', bb)
s = max(bb[2] - bb[0], bb[3] - bb[1]); q = Image.new('RGB', (s + 80, s + 80), 'white'); q.paste(im.crop(bb), (40, 40)); q.resize((1024, 1024)).save(os.path.join(out, 'qr.png'))
B['adb']('emu', 'virtualscene-image', 'wall', os.path.join(out, 'qr.png').replace('\\', '/'))
B['tap']('Collega dispositivi'); B['tap']('Inquadra il QR'); time.sleep(5); B['shot']('L3')
print('finestra dopo il QR:', B['find']('Collega questo dispositivo')); B['tap']('Collega'); time.sleep(5); B['shot']('L4')
print('mele arrivate su B:', B['find']('Mele'))
B['tap']('Aggiungi senza codice'); B['tap']('Pane'); B['tap']('Aggiungi'); A['shot']('L5'); A['tap']('Fatto'); time.sleep(11)
print('pane arrivato su A:', A['find']('Pane')); A['tap']('Dispositivi'); time.sleep(2); A['shot']('L6')
for d in (A, B): print('errori:', [l for l in d['sh']('logcat -d').splitlines() if 'FATAL' in l or 'CONSOLE' in l or 'fallita' in l][:5])
