import sys
from PIL import Image
S = sys.argv[1] + '/'
im = Image.new('RGB', (1820, 1000))
for j, p in enumerate(['5554', '5556']):
    for i in range(7):
        try: im.paste(Image.open(S+'%s-p%d.png' % (p, i+1)).convert('RGB').resize((256, 160)), (i*260, j*165))
        except Exception as e: print(p, i+1, e)
    for i, n in enumerate(['4', '5', '6']):
        try: im.paste(Image.open(S+p+'-'+n+'.png').convert('RGB').resize((300, 480)), (j*910+i*303, 335))
        except Exception as e: print(p, n, e)
im.save(S+'n.png')
