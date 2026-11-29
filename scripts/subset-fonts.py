#!/usr/bin/env python3
"""Self-hosted font subsets (dev only): python scripts/subset-fonts.py

Cuts the full fonts in design/source-assets/fonts down to what the site sets (uk + en) and writes woff2 files to
src/assets/fonts, which src/config/fonts.ts loads with next/font/local. Outlines and metrics stay as in the source
files: only glyphs outside the ranges below are dropped.
- Dela Gothic One is a Japanese face: next/font/google emitted ~120 @font-face rules for it into the render-blocking CSS.
- Fixel ships Latin Extended and extended Cyrillic the site never prints.
- Source Serif 4 is variable in weight and optical size; the site only sets it at 400 (checked on every page, both
  widths), so the weight axis is pinned at 400 and the optical-size axis kept (font-optical-sizing: auto picks the cut
  for each size, as before). Its OpenType features are the ones Google Fonts serves for it.

Ranges: Google Fonts' latin and cyrillic subsets, plus the symbols the copy uses (messages/*.json, src/). If the copy
gets a new symbol, add it to EXTRA and re-run. Needs fonttools and brotli: pip install fonttools brotli
"""
import pathlib
import subprocess
import sys
import tempfile

from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'design/source-assets/fonts'
OUT = ROOT / 'src/assets/fonts'

LATIN = ('U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0300-0304,U+0308-0309,U+0323,U+0329,'
         'U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD')
CYRILLIC = 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116'
EXTRA = 'U+00D7,U+014C-014D,U+016B,U+03A3,U+20B4,U+2192,U+2248,U+2264-2265,U+2318,U+2605,U+2713'
# What the site prints (2026-11-22, messages/*.json and src/content): basic ASCII, the Ukrainian alphabet only (no ъ ы э ё:
# nothing Russian is set), the punctuation, currency and arrows of the copy, and the few Latin letters in the photo
# credits. Every glyph a page sets comes from here: a visitor's own text in the brief form falls back to the system face
# for other letters, which is fine. A new symbol in the copy: add it below and re-run (a missing glyph shows in the
# fallback face, the e2e visual baselines catch it).
ASCII = 'U+0020-007E'
UKRAINIAN = 'U+0404,U+0406-0407,U+0410-0429,U+042C,U+042E-0449,U+044C,U+044E-044F,U+0454,U+0456-0457,U+0490-0491,U+02BC'
SYMBOLS = ('U+00A0,U+00A7,U+00A9,U+00AB,U+00AE,U+00B0,U+00B7,U+00BB,U+00D7,U+014C-014D,U+016B,U+2009,U+2011,U+2013-2014,'
           'U+2018-201E,U+2022,U+2026,U+202F,U+20AC,U+20B4,U+2116,U+2122,U+2190-2193,U+2212,U+2248,U+2264-2265,U+2318,U+2605,'
           'U+2713,U+FEFF,U+FFFD')
UNICODES = ','.join((ASCII, UKRAINIAN, SYMBOLS))
ALL_FEATURES = '*'
GOOGLE_SERIF_FEATURES = 'ccmp,dnom,frac,liga,locl,numr,pnum,tnum,kern,mark,mkmk'

# source file -> (output file, layout features, axes to pin)
FONTS = {
    'DelaGothicOne-Regular.ttf': ('DelaGothicOne-Regular.woff2', ALL_FEATURES, None),
    'FixelDisplay-Black.woff2': ('FixelDisplay-Black.woff2', ALL_FEATURES, None),
    'FixelText-Regular.woff2': ('FixelText-Regular.woff2', ALL_FEATURES, None),
    'FixelText-Medium.woff2': ('FixelText-Medium.woff2', ALL_FEATURES, None),
    'FixelVariable.woff2': ('FixelVariable.woff2', ALL_FEATURES, None),
    'SourceSerif4[opsz,wght].ttf': ('SourceSerif4-Regular-opsz.woff2', GOOGLE_SERIF_FEATURES, {'wght': 400}),
}


def subset(src: pathlib.Path, out: pathlib.Path, features: str, flavor: str | None, hinting: bool = True) -> None:
    args = [sys.executable, '-m', 'fontTools.subset', str(src), f'--unicodes={UNICODES}',
            f'--layout-features={features}', f'--output-file={out}']
    if flavor:
        args.append(f'--flavor={flavor}')
    if not hinting:
        args.append('--no-hinting')
    subprocess.run(args, check=True)


for name, (out_name, features, pin) in FONTS.items():
    src, out = SRC / name, OUT / out_name
    if pin is None:
        subset(src, out, features, 'woff2')
    else:
        # subset first (the instancer needs the variation data of every glyph it keeps), then pin the axes;
        # unhinted, as Google Fonts serves this family (what the site rendered before)
        with tempfile.TemporaryDirectory() as tmp:
            cut = pathlib.Path(tmp) / 'cut.ttf'
            subset(src, cut, features, None, hinting=False)
            font = instancer.instantiateVariableFont(TTFont(cut), pin)
            font.flavor = 'woff2'
            font.save(out)
    print(f'{out_name}: {src.stat().st_size // 1024} KB -> {out.stat().st_size // 1024} KB')
