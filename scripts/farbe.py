import glob
from PIL import Image
from collections import Counter
for f in sorted(glob.glob('/tmp/r[0-9][0-9]_*')):
    try: im=Image.open(f); m=im.mode; c=Counter(im.convert('RGBA').getdata()); print('FARBE',f,m,im.size,[(k,round(v/65536,2)) for k,v in c.most_common(3)])
    except Exception as e: print('FARBE',f,'kein Bild')
