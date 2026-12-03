import os, uuid
from pathlib import Path
from datetime import datetime
from zoneinfo import ZoneInfo
import pytest
from fastapi.testclient import TestClient

os.environ['DATABASE_URL']='sqlite:////tmp/insumos-pytest.db'
os.environ['ADMIN_EMAIL']='admin@example.test'
os.environ['ADMIN_PASSWORD']='AdminTestOnly!924'
os.environ['COOKIE_SECURE']='false'
os.environ['APP_ORIGIN']='http://testserver'
from app.main import app
from app.db import Base,engine,Session,Product,Draft,Movement,Audit

@pytest.fixture()
def client():
    Base.metadata.drop_all(engine)
    with TestClient(app) as c:
        r=c.post('/api/login',json={'email':'admin@example.test','password':'AdminTestOnly!924'})
        assert r.status_code==200,r.text
        c.headers['X-CSRF-Token']=r.json()['csrf']
        yield c

def movement(client,kind='inventario',quantity='100',pid='INS-001',**extra):
    id=str(uuid.uuid4())
    fields={'date':datetime.now(ZoneInfo('America/Sao_Paulo')).date().isoformat(),'product_id':pid,
            'kind':kind,'quantity':quantity,'reuse_quantity':'20','sector':'Conferencia','notes':'Contagem inicial teste',**extra}
    r=client.put('/api/drafts/'+id,json={'version':0,'fields':fields})
    assert r.status_code==200,r.text
    return id,r.json(),client.post('/api/drafts/'+id+'/commit',json={'version':r.json()['version']})

def data(client): return client.get('/api/state?source=operacao').json()
def pstock(client,pid='INS-001'): return next(p for p in data(client)['products'] if p['id']==pid)

def test_requires_login():
    with TestClient(app) as c:
        assert c.get('/api/state').status_code==401
        assert c.get('/static/app.js').status_code==200
        assert c.get('/').status_code==200
        assert c.get('/api/health').status_code==200

def test_seed_and_date_quarantine(client):
    s=client.get('/api/state?source=historico&month=2026-09').json()
    assert len(s['movements'])==40
    assert s['report']['imported_records']==424
    assert s['report']['excluded_records']==32
    assert all(m['sheet']!='OUTUBRO 102026' for m in s['movements'])
    assert all(not p['initialized'] and p['stock']==0 for p in s['products'])
    assert len(client.get('/api/state?month=2026-10').json()['movements'])==0

def test_autosave_is_not_stock_commit_and_retry_is_idempotent(client):
    id=str(uuid.uuid4()); fields={'product_id':'INS-001','quantity':'10'}
    first=client.put('/api/drafts/'+id,json={'version':0,'fields':fields})
    assert first.status_code==200
    retry=client.put('/api/drafts/'+id,json={'version':0,'fields':fields})
    assert retry.status_code==200
    assert first.json()['version']==retry.json()['version']
    assert not pstock(client)['initialized']
    assert not data(client)['movements']
    assert len(client.get('/api/drafts').json())==1

def test_conflicting_draft_is_preserved(client):
    id=str(uuid.uuid4());f={'quantity':'1'}
    first=client.put('/api/drafts/'+id,json={'version':0,'fields':f}).json()
    updated=client.put('/api/drafts/'+id,json={'version':first['version'],'fields':{'quantity':'2'}})
    assert updated.status_code==200
    conflict=client.put('/api/drafts/'+id,json={'version':first['version'],'fields':{'quantity':'3'}})
    assert conflict.status_code==409
    assert client.get('/api/drafts').json()[0]['fields']['quantity']=='2'

def test_inventory_and_idempotent_confirmation(client):
    id,d,r=movement(client)
    assert r.status_code==200,r.text
    assert pstock(client)['stock']==100
    assert pstock(client)['reuse_stock']==20
    assert pstock(client)['initialized']
    retry=client.post('/api/drafts/'+id+'/commit',json={'version':d['version']})
    assert retry.status_code==200 and retry.json()['already_saved']
    assert pstock(client)['stock']==100
    assert len(data(client)['movements'])==1
    assert not client.get('/api/drafts').json()

def test_insufficient_stock_does_not_commit(client):
    movement(client,quantity='5')
    id,d,r=movement(client,kind='saida',quantity='8')
    assert r.status_code==409
    assert pstock(client)['stock']==5
    assert len(data(client)['movements'])==1
    assert any(x['id']==id for x in client.get('/api/drafts').json())

def test_stock_and_reuse_are_separate(client):
    movement(client)
    assert movement(client,kind='saida',quantity='10')[2].status_code==200
    assert movement(client,kind='reuso_saida',quantity='4')[2].status_code==200
    assert movement(client,kind='reuso_entrada',quantity='3')[2].status_code==200
    assert pstock(client)['stock']==90
    assert pstock(client)['reuse_stock']==19

def test_no_implicit_initial_stock(client):
    assert movement(client,kind='entrada')[2].status_code==422
    assert pstock(client)['stock']==0

def test_unit_needs_review(client):
    assert movement(client,pid='INS-006')[2].status_code==422

def test_invalid_and_future_quantities(client):
    assert movement(client,quantity='-1')[2].status_code==422
    assert movement(client,quantity='0.0001')[2].status_code==422
    assert movement(client,quantity='NaN')[2].status_code==422
    assert movement(client,date='2099-12-01')[2].status_code==422

def test_reversal_is_atomic_and_keeps_original(client):
    movement(client)
    id,d,r=movement(client,kind='saida',quantity='10')
    assert pstock(client)['stock']==90
    reverse=client.post('/api/movements/'+id+'/reverse',json={'reason':'Correcao de teste'})
    assert reverse.status_code==200
    assert pstock(client)['stock']==100
    rows=data(client)['movements']
    assert next(m for m in rows if m['id']==id)['reversed']
    assert next(m for m in rows if m['reversal_of']==id)['kind']=='estorno'
    assert client.post('/api/movements/'+id+'/reverse',json={'reason':'Tentativa repetida'}).json()['already_saved']
    assert pstock(client)['stock']==100

def test_csrf_and_cross_site(client):
    csrf=client.headers.pop('X-CSRF-Token')
    assert client.put('/api/drafts/'+str(uuid.uuid4()),json={'version':0,'fields':{}}).status_code==403
    client.headers['X-CSRF-Token']=csrf
    assert client.post('/api/logout',headers={'Origin':'https://evil.test'}).status_code==403

def create_person(client,role):
    r=client.post('/api/users',json={'name':'Pessoa Teste','email':role+'@example.test','password':'UserTestOnly!934','role':role})
    assert r.status_code==200,r.text
    return r.json()

def person_client(role):
    c=TestClient(app)
    r=c.post('/api/login',json={'email':role+'@example.test','password':'UserTestOnly!934'})
    assert r.status_code==200
    c.headers['X-CSRF-Token']=r.json()['csrf'];return c

def test_viewer_cannot_write_and_other_user_sees_shared_data(client):
    create_person(client,'viewer');movement(client)
    with person_client('viewer') as other:
        assert pstock(other)['stock']==100
        assert other.put('/api/drafts/'+str(uuid.uuid4()),json={'version':0,'fields':{}}).status_code==403
        assert other.get('/api/users').status_code==403
        assert other.get('/api/export').status_code==403

def test_operator_cannot_inventory_or_edit_others_draft(client):
    create_person(client,'operator')
    id=str(uuid.uuid4());client.put('/api/drafts/'+id,json={'version':0,'fields':{'notes':'Privado'}})
    with person_client('operator') as other:
        assert movement(other)[2].status_code==403
        assert other.put('/api/drafts/'+id,json={'version':1,'fields':{'notes':'Alterado'}}).status_code==404
        assert all(d['id']!=id for d in other.get('/api/drafts').json())

def test_logout_and_deactivation(client):
    u=create_person(client,'operator')
    other=person_client('operator')
    assert other.get('/api/me').status_code==200
    assert client.put('/api/users/'+u['id']+'/access',json={'active':False,'role':'operator'}).status_code==200
    assert other.get('/api/me').status_code==401
    assert client.post('/api/logout').status_code==200
    assert client.get('/api/me').status_code==401

def test_product_edit_conflict_and_price_snapshots(client):
    movement(client)
    p=pstock(client)
    body={k:p[k] for k in ('name','category','unit','price','minimum','unit_verified','version')}
    body['price']=3
    assert client.put('/api/products/'+p['id'],json=body).status_code==200
    assert client.put('/api/products/'+p['id'],json={**body,'price':4}).status_code==409
    assert movement(client,kind='saida',quantity='1')[2].status_code==200
    rows=data(client)['movements']
    assert next(m for m in rows if m['kind']=='inventario')['price']==1.17
    assert next(m for m in rows if m['kind']=='saida')['price']==3

def test_data_survives_app_restart_without_reseeding(client):
    movement(client,quantity='123')
    from app.main import initialize
    initialize()
    assert pstock(client)['stock']==123
    assert client.get('/api/system').json()['history_records']==424

def test_operational_export_and_audit(client):
    movement(client)
    r=client.get('/api/export')
    assert r.status_code==200
    export=r.json()
    assert len(export['history'])==424 and len(export['movements'])==1
    assert all('password_hash' not in u for u in export['users'])
    assert export['drafts'][0]['committed']
    assert len(client.get('/api/audit').json())>=3

def test_unit_change_after_inventory_is_rejected(client):
    movement(client);p=pstock(client)
    body={k:p[k] for k in ('name','category','unit','price','minimum','unit_verified','version')}
    body['unit']='fardo'
    assert client.put('/api/products/'+p['id'],json=body).status_code==422

def test_month_validation(client):
    assert client.get('/api/state?month=2026-99').status_code==422
    assert client.get('/api/state?month=banana').status_code==422

def test_optimistic_stock_lock_prevents_lost_updates(client):
    from sqlalchemy.orm.exc import StaleDataError
    movement(client)
    with Session() as first,Session() as second:
        a=first.get(Product,'INS-001');b=second.get(Product,'INS-001')
        a.stock-=1;first.commit()
        b.stock-=2
        with pytest.raises(StaleDataError): second.commit()
    assert pstock(client)['stock']==99

def test_password_change_revokes_sessions(client):
    response=client.post('/api/password',json={'current':'AdminTestOnly!924','password':'ChangedTestOnly!625'})
    assert response.status_code==200
    assert client.get('/api/me').status_code==401
    assert client.post('/api/login',json={'email':'admin@example.test','password':'ChangedTestOnly!625'}).status_code==200

def test_reversal_cannot_make_stock_negative(client):
    movement(client,quantity='0',reuse_quantity='0')
    id,d,r=movement(client,kind='entrada',quantity='5')
    assert r.status_code==200
    assert movement(client,kind='saida',quantity='5')[2].status_code==200
    assert client.post('/api/movements/'+id+'/reverse',json={'reason':'Nao pode negativar'}).status_code==409
    assert pstock(client)['stock']==0
