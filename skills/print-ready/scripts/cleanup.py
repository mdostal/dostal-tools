"""Second keying pass after key-green.py (background removal only, nothing drawn):
- if the approved art has none of the key colour, clear leftover enclosed key-colour pockets
- despill a 3 px ring next to transparency
- drop tiny detached specks (< 400 px), re-trim with 24 px margin
usage: python3 -I cleanup.py <keyed.png> <approved.png> <out.png>
The key colour is magenta when "magenta" is in the keyed file's name (print-ready.mjs names it so), else chroma green.
<approved.png> is the approved candidate the render came from: it tells the script whether the art itself contains the
key colour, in which case enclosed pockets are left alone. Prints a JSON line with what it changed."""
import sys, json, numpy as np
from PIL import Image
from scipy import ndimage
src, appr, out = sys.argv[1:4]; mag = 'magenta' in src
im = np.asarray(Image.open(src).convert('RGBA')).astype(np.float32); r,g,b,a=[im[...,i].copy() for i in range(4)]
ap = np.asarray(Image.open(appr).convert('RGB')).astype(np.float32)
def keyness(r,g,b): return np.minimum(r,b)-g if mag else g-np.maximum(r,b)
ar,ag,ab = ap[...,0],ap[...,1],ap[...,2]
design_has_key = ((keyness(ar,ag,ab)>30)&((np.minimum(ar,ab) if mag else ag)>90)).mean() > 0.0005
k = keyness(r,g,b); info = dict(designHasKey=bool(design_has_key), cleared=0, specks=0)
if not design_has_key:
    pocket = (k>35)&((np.minimum(r,b) if mag else g)>90)&(a>0)
    pocket = ndimage.binary_dilation(pocket, iterations=1) & (k>15)
    info['cleared']=int(pocket.sum()); a[pocket]=0
ring = ndimage.binary_dilation(a<=24, iterations=3) & (a>0)
k = keyness(r,g,b); sp = ring & (k>0)
if mag:
    r=np.where(sp, r-k, r); b=np.where(sp, b-k, b)
    pink = ring & (r>b) & (b>g+8)            # orange/cream edge mixed with magenta reads pink: pull blue back to green
    b=np.where(pink, g, b)
else:
    g=np.where(sp, g-k, g)
    olive = ring & (g>b+10) & (g>0.85*r)     # warm edge mixed with green reads olive: pull green back to the red/blue mean
    g=np.where(olive, np.minimum(g, np.maximum(b, 0.5*(r+b))), g)
info['rim']=int((pink if mag else olive).sum())
vis = a>24; lab,n = ndimage.label(vis); sizes = ndimage.sum(vis, lab, range(1,n+1))
small = np.isin(lab, np.nonzero(sizes<400)[0]+1); info['specks']=int(small.sum()); a[small]=0
img = Image.fromarray(np.dstack([r,g,b,a]).clip(0,255).astype(np.uint8),'RGBA')
box = Image.fromarray(np.where(a>24,255,0).astype(np.uint8)).getbbox(); pad=24
box=(max(0,box[0]-pad),max(0,box[1]-pad),min(img.width,box[2]+pad),min(img.height,box[3]+pad))
img.crop(box).save(out, optimize=True, dpi=(300,300)); info['size']=img.crop(box).size
print(json.dumps(info))
