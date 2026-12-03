"""Builds an explicitly read-only, self-contained HTML preview from the app."""
from pathlib import Path
import sys
ROOT=Path(__file__).resolve().parents[1]
output=Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'PREVIA.html'
html=(ROOT/'static/index.html').read_text(encoding='utf-8')
css=(ROOT/'static/styles.css').read_text(encoding='utf-8')
dark_css=(ROOT/'static/dark-theme.css').read_text(encoding='utf-8')
js=(ROOT/'static/app.js').read_text(encoding='utf-8')
seed=(ROOT/'data/seed.json').read_text(encoding='utf-8').replace('</','<\\/')
html=html.replace('<link rel="icon" href="/static/favicon.svg" type="image/svg+xml">','')
html=html.replace('<link rel="stylesheet" href="/static/styles.css">','<style>'+css+'</style>')
html=html.replace('<link rel="stylesheet" href="/static/dark-theme.css">','<style>'+dark_css+'</style>')
html=html.replace('<script defer src="/static/app.js"></script>','')
html=html.replace('</body>','<script>window.__INSUMOS_PREVIEW__='+seed+';</script>\n<script>'+js+'</script>\n</body>')
output.write_text(html,encoding='utf-8')
print('Read-only preview:',output)
