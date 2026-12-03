"""Convenience SQLite runner. Local evaluation only, not cloud deployment."""
import os, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
os.chdir(ROOT)
sys.path.insert(0,str(ROOT))
p=ROOT/'.env'
if not p.exists(): raise SystemExit('Execute primeiro: python scripts/configurar.py')
for line in p.read_text(encoding='utf-8').splitlines():
    if line and not line.startswith('#'):
        key,value=line.split('=',1);os.environ.setdefault(key,value)
os.environ['DATABASE_URL']='sqlite:///'+str(ROOT/'data'/'local.db')
os.environ['COOKIE_SECURE']='false'
os.environ['APP_ORIGIN']='http://localhost:8000'
print('TESTE LOCAL: SQLite persistente. Abra http://localhost:8000. Nao e uma publicacao online.')
import uvicorn
uvicorn.run('app.main:app',host='127.0.0.1',port=8000,workers=1)
