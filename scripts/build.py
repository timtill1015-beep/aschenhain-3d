"""Generate the actual game entrypoint and a single offline HTML edition."""
from pathlib import Path
import re,sys
repo=Path(__file__).absolute().parents[1]
src=repo/'src'
frag=(src/'ui.html').read_text()
frag=frag.replace('<div id="ash-play" hidden>','<div id="ash-play" hidden><div id="ash-nav" aria-label="Nächstes Ziel"><i aria-hidden="true">↑</i><span></span></div>')
frag=frag.replace('<button id="pause-info"', '<button id="quality-game" class="ash-quiet" type="button">Grafik: Flüssig</button><button id="pause-info"')
frag=frag.replace('Finde die drei Runen des Hains.','Drei Runen. Eine letzte Pforte.')
css="""html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#18282d;color-scheme:dark}
#game{display:block;width:100%;height:100%;position:fixed;inset:0;touch-action:none}
#ash-nav{position:absolute;top:calc(var(--top) + 52px);left:var(--left);display:flex;align-items:center;gap:6px;padding:4px 8px;color:#fce5b5;background:#0b1416cb;border-radius:4px;font-size:12px;line-height:1.3}
#ash-nav i{font-style:normal;text-align:center;width:15px;font-size:17px;font-weight:800;line-height:18px}
@media (max-width:520px){#ash-nav{top:calc(var(--top) + 62px);font-size:11px}}
""" + (src/'ui.css').read_text()
html="""<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Aschenhain 0.15 · Die Mondpforte</title><meta name="description" content="Ein kompaktes 3D-Fantasy-Abenteuer. Drei Runen und eine letzte Pforte."><meta name="theme-color" content="#17282a">{style}</head><body><canvas id="game" aria-label="3D-Fantasywelt Aschenhain"></canvas><noscript>Aschenhain benötigt JavaScript.</noscript>{ui}{entry}</body></html>"""
escaped=lambda s:s.replace('</script','<\\/script')
(repo/'style.css').write_text(css)
(repo/'index.html').write_text(html.format(style='<link rel="stylesheet" href="./style.css">',ui=frag,entry='<script type="module" src="./src/game.js?v=015"></script>'))
three=(repo/'vendor'/'three.module.js').read_text()
m=re.search(r'\nexport \{ (.+) \};\s*$',three)
assert m
defs=[]
for field in m[1].split(', '):
    names=field.split(' as ')
    defs.append((names[1]+':'+names[0]) if len(names)==2 else names[0])
sections=['const T=(()=>{'+three[:m.start()]+'\nreturn {'+','.join(defs)+'};})();']
for module in ['terrain','ruins','actors','effects','ui','court','relics','cave']:
    code=(src/(module+'.js')).read_text()
    assert not re.search(r'^import ',code,re.M)
    names=re.findall(r'^export function (\w+)\(',code,re.M)
    assert names
    sections.append('const PART_'+module+'=(()=>{\n'+code.replace('export function ','function ')+'\nreturn {'+','.join(names)+'};})();')
game=(src/'game.js').read_text()
game=re.sub(r'^import \* as T .+?;\n','',game,flags=re.M)
game=re.sub(r"^import (\{[^}]+\}) from '\./(\w+)\.js(?:\?v=\d+)?';",r'const \1=PART_\2;',game,flags=re.M)
assert not re.search(r'^import ',game,re.M)
sections.append('(()=>{\n'+game+'\n})();')
license_text=(repo/'vendor'/'LICENSE-Three.txt').read_text()
(repo/'Aschenhain.html').write_text(html.format(style='<!-- Bundled Three.js MIT notice:\n'+license_text+'\n-->\n<style>'+css+'</style>',ui=frag,entry='<script type="module">\n'+escaped('\n'.join(sections))+'\n</script>'))
print('Generated index.html and offline Aschenhain.html')
