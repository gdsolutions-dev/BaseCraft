# Static 300 to 900 instances of the bundled variable fonts, for src/shared/font-metrics-variable.json (report layout measures with them).
# usage: python scripts/variable-font-instances.py <dir of the shipped variable files> <output dir>, then
#        BC_VARIABLE_FONT_INSTANCES=<output dir> BC_WRITE_FONT_METRICS=1 npx vitest run src/shared/ttf
import sys, os
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
for f in sorted(os.listdir(src)):
    if not f.endswith('.ttf'): continue
    font = TTFont(os.path.join(src, f))
    if 'fvar' not in font:  # single-weight fonts (Archivo Black, Instrument Serif): the file is its own instance
        font.save(os.path.join(out, f.replace('.ttf', '-400.ttf'))); font.save(os.path.join(out, f.replace('.ttf', '-700.ttf'))); continue
    wght = next(a for a in font['fvar'].axes if a.axisTag == 'wght')
    for w in (300, 400, 500, 600, 700, 800, 900):   # a weight outside the font's axis is the nearest one it has, as a browser draws it
        limits = {a.axisTag: (min(wght.maxValue, max(wght.minValue, w)) if a.axisTag == 'wght' else a.defaultValue) for a in font['fvar'].axes}
        instancer.instantiateVariableFont(TTFont(os.path.join(src, f)), limits).save(os.path.join(out, f.replace('.ttf', f'-{w}.ttf')))
