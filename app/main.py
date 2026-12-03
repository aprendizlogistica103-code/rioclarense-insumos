from __future__ import annotations
import base64, csv, hashlib, io, json, logging, os, re, secrets, uuid
from contextlib import asynccontextmanager
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path
from typing import Annotated, Literal
from zoneinfo import ZoneInfo
from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from fastapi import FastAPI, Depends, HTTPException, Request, Response
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import select, func, delete
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session as DBSession
from sqlalchemy.orm.exc import StaleDataError
from .db import Base, engine, Session, User, AuthSession, LoginAttempt, Product, Movement, Draft, History, Audit, Meta, now

ROOT=Path(__file__).resolve().parents[1]
PH=PasswordHasher()
DUMMY_HASH=PH.hash(secrets.token_urlsafe(24))
PUBLIC_ACCESS=os.getenv('PUBLIC_ACCESS','true').lower()=='true'
PUBLIC_USER_ID='00000000-0000-4000-8000-000000000001'
COOKIE_SECURE=os.getenv('COOKIE_SECURE','true').lower()=='true'
APP_ORIGIN=os.getenv('APP_ORIGIN','http://localhost:8000').rstrip('/')
TZ=ZoneInfo('America/Sao_Paulo')
log=logging.getLogger('insumos')

def audit(db, user_id, action, entity_id='', details=None):
    db.add(Audit(user_id=user_id,action=action,entity_id=entity_id,details=details or {}))

def initialize():
    Base.metadata.create_all(engine)
    with Session.begin() as db:
        if not db.get(Meta,'seed-v1'):
            seed=json.loads((ROOT/'data'/'seed.json').read_text(encoding='utf-8'))
            for p in seed['products']:
                if not db.get(Product,p['id']):
                    db.add(Product(id=p['id'],name=p['name'],category=p['category'],unit=p['unit'],
                         price=Decimal(str(p['price'])),unit_verified=p['unit_verified']))
            db.flush()
            for h in seed['history']:
                db.add(History(id=h['id'],product_id=h['product_id'],date=date.fromisoformat(h['date']),
                    kind=h['kind'],quantity=Decimal(str(h['quantity'])),price=Decimal(str(h['price'])),sheet=h['sheet'],cell=h['cell']))
            db.add(Meta(key='seed-v1',value={'report':seed['report'],'default_month':seed['default_month']}))
            audit(db,None,'Hist\u00f3rico importado',details={'records':len(seed['history'])})
        # Refresh only spreadsheet history for the explicitly selected months.
        seed=json.loads((ROOT/'data'/'seed.json').read_text(encoding='utf-8'))
        revision=seed['report']['sha256']
        marker=db.get(Meta,'history-refresh-2026-q4')
        if not marker or marker.value.get('sha256') != revision:
            titles=[item['sheet'] for item in seed['report']['mapped_sheets']]
            db.execute(delete(History).where(History.date >= date(2026,10,1),
                History.date < date(2027,1,1), History.sheet.in_(titles)))
            for h in seed['history']:
                db.add(History(id=h['id'],product_id=h['product_id'],date=date.fromisoformat(h['date']),
                    kind=h['kind'],quantity=Decimal(str(h['quantity'])),price=Decimal(str(h['price'])),sheet=h['sheet'],cell=h['cell']))
            db.get(Meta,'seed-v1').value={'report':seed['report'],'default_month':seed['default_month']}
            if marker:
                marker.value={'sha256':revision}
            else:
                db.add(Meta(key='history-refresh-2026-q4',value={'sha256':revision}))
            audit(db,None,'Histórico atualizado',details={'records':len(seed['history']),'sha256':revision})
        if PUBLIC_ACCESS and not db.get(User,PUBLIC_USER_ID):
            db.add(User(id=PUBLIC_USER_ID,name='Acesso público',email='publico@rioclarense.invalid',password_hash=PH.hash(secrets.token_urlsafe(48)),role='admin'))
            db.flush()
        if not PUBLIC_ACCESS and not db.scalar(select(func.count()).select_from(User)):
            email=os.getenv('ADMIN_EMAIL','').strip().lower(); password=os.getenv('ADMIN_PASSWORD','')
            if not password and os.getenv('ADMIN_PASSWORD_B64'):
                password=base64.b64decode(os.environ['ADMIN_PASSWORD_B64'],validate=True).decode('utf-8')
            if not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+',email) or len(password)<12:
                raise RuntimeError('Defina ADMIN_EMAIL e ADMIN_PASSWORD (12+ caracteres). Execute python scripts/configurar.py.')
            db.add(User(id=str(uuid.uuid4()),name=os.getenv('ADMIN_NAME','Administrador'),email=email,
                        password_hash=PH.hash(password),role='admin'))

@asynccontextmanager
async def lifespan(app):
    initialize()
    yield

app=FastAPI(title='Controle de Insumos',version='1.0.0',lifespan=lifespan,docs_url=None,redoc_url=None,openapi_url=None)

@app.middleware('http')
async def security_headers(request:Request, call_next):
    if PUBLIC_ACCESS and (request.url.path in ('/api/login','/api/logout','/api/password','/api/users','/api/export','/api/audit','/api/system') or request.url.path.startswith('/api/users/')):
        return JSONResponse({'detail':'Recurso indisponível no modo público.'},status_code=404)
    if request.method not in ('GET','HEAD','OPTIONS'):
        origin=request.headers.get('origin')
        if origin and origin != APP_ORIGIN:
            return JSONResponse({'detail':'Origem n\u00e3o autorizada.'},status_code=403)
        if request.headers.get('sec-fetch-site')=='cross-site':
            return JSONResponse({'detail':'Solicita\u00e7\u00e3o entre sites bloqueada.'},status_code=403)
    response=await call_next(request)
    response.headers['X-Content-Type-Options']='nosniff'
    response.headers['X-Frame-Options']='DENY'
    response.headers['Referrer-Policy']='same-origin'
    response.headers['Permissions-Policy']='camera=(), microphone=(), geolocation=()'
    response.headers['Content-Security-Policy']="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
    if request.url.path.startswith('/api/') or request.url.path=='/':
        response.headers['Cache-Control']='no-store'
    return response

@app.exception_handler(StaleDataError)
async def stale_handler(request,exc):
    return JSONResponse({'detail':'Outro acesso alterou este registro. Atualize a tela antes de tentar novamente.'},status_code=409)
@app.exception_handler(IntegrityError)
async def integrity_handler(request,exc):
    log.warning('Conflito de integridade: %s',type(exc).__name__)
    return JSONResponse({'detail':'Registro duplicado ou conflito de grava\u00e7\u00e3o. Atualize e tente novamente.'},status_code=409)

def db_session():
    with Session() as db:
        try: yield db
        except Exception:
            db.rollback(); raise
DB=Annotated[DBSession,Depends(db_session)]

def token_hash(token): return hashlib.sha256(token.encode()).hexdigest()
def current_user(request:Request, db:DB):
    if PUBLIC_ACCESS:
        user=db.get(User,PUBLIC_USER_ID)
        if not user: raise HTTPException(503,'Acesso público ainda não inicializado.')
        request.state.auth=None
        return user
    token=request.cookies.get('insumos_session','')
    auth=db.get(AuthSession,token_hash(token)) if token else None
    if not auth or auth.expires_at.replace(tzinfo=timezone.utc)<=now():
        raise HTTPException(401,'Sess\u00e3o expirada. Entre novamente.')
    user=db.get(User,auth.user_id)
    if not user or not user.active: raise HTTPException(401,'Acesso desativado.')
    if request.method not in ('GET','HEAD','OPTIONS'):
        supplied=request.headers.get('x-csrf-token','')
        if not secrets.compare_digest(supplied,auth.csrf): raise HTTPException(403,'Token de seguran\u00e7a inv\u00e1lido. Atualize a p\u00e1gina.')
    request.state.auth=auth
    return user
AUTH=Annotated[User,Depends(current_user)]
def editor(user):
    if user.role not in ('admin','operator'): raise HTTPException(403,'Seu perfil permite apenas consulta.')
def admin(user):
    if user.role!='admin': raise HTTPException(403,'A\u00e7\u00e3o exclusiva do administrador.')
def user_json(user): return {'id':user.id,'name':user.name,'email':user.email,'role':user.role,'active':user.active}
def product_json(p):
    return {'id':p.id,'name':p.name,'category':p.category,'unit':p.unit,'unit_verified':p.unit_verified,
            'price':float(p.price),'minimum':float(p.minimum) if p.minimum is not None else None,
            'stock':float(p.stock),'reuse_stock':float(p.reuse_stock),'initialized':p.initialized,'version':p.version}
def movement_json(m,reversed_ids=None):
    return {'id':m.id,'product_id':m.product_id,'date':m.date.isoformat(),'kind':m.kind,
            'quantity':float(m.quantity),'price':float(m.price),'sector':m.sector,'responsible':m.responsible,
            'notes':m.notes,'user_id':m.user_id,'created_at':m.created_at.isoformat(),
            'reversal_of':m.reversal_of,'reversed':m.id in (reversed_ids or set()),'source':'operacao'}
def draft_json(d):
    return {'id':d.id,'fields':d.fields,'version':d.version,'committed':d.committed,'updated_at':d.updated_at.isoformat()}

class LoginInput(BaseModel):
    email:str=Field(min_length=3,max_length=254)
    password:str=Field(min_length=1,max_length=128)

@app.post('/api/login')
def login(body:LoginInput, request:Request, response:Response, db:DB):
    email=body.email.strip().lower()
    # Shared, persistent attempt counters; no reliance on untrusted forwarding headers.
    ip=request.client.host if request.client else 'unknown'
    keys=[token_hash('email:'+email),token_hash('ip:'+ip)]
    db.execute(delete(LoginAttempt).where(LoginAttempt.created_at<now()-timedelta(hours=24)))
    for key,limit in zip(keys,[8,40]):
        count=db.scalar(select(func.count()).select_from(LoginAttempt).where(LoginAttempt.key==key,LoginAttempt.created_at>now()-timedelta(minutes=15)))
        if count>=limit: raise HTTPException(429,'Muitas tentativas. Tente novamente em 15 minutos.')
    user=db.scalar(select(User).where(User.email==email))
    valid=False
    try: valid=PH.verify(user.password_hash if user else DUMMY_HASH,body.password)
    except VerificationError: pass
    if not user or not valid or not user.active:
        for key in keys: db.add(LoginAttempt(key=key))
        db.commit(); raise HTTPException(401,'E-mail ou senha incorretos.')
    db.execute(delete(AuthSession).where(AuthSession.expires_at<now()))
    token=secrets.token_urlsafe(40); csrf=secrets.token_urlsafe(32)
    db.add(AuthSession(token_hash=token_hash(token),user_id=user.id,csrf=csrf,expires_at=now()+timedelta(hours=12)))
    audit(db,user.id,'Login'); db.commit()
    response.set_cookie('insumos_session',token,max_age=43200,httponly=True,secure=COOKIE_SECURE,samesite='strict',path='/')
    return {'user':user_json(user),'csrf':csrf}

@app.get('/api/me')
def me(request:Request,user:AUTH): return {'user':user_json(user),'csrf':request.state.auth.csrf if request.state.auth else '', 'public':PUBLIC_ACCESS}
@app.post('/api/logout')
def logout(request:Request,response:Response,user:AUTH,db:DB):
    db.delete(db.get(AuthSession,request.state.auth.token_hash)); db.commit()
    response.delete_cookie('insumos_session',path='/',secure=COOKIE_SECURE,httponly=True,samesite='strict')
    return {'ok':True}

@app.get('/api/health')
def health(db:DB):
    db.execute(select(1)); return {'status':'ok'}

@app.get('/api/state')
def state(user:AUTH, db:DB, month:str|None=None, source:Literal['historico','operacao']='historico'):
    metadata=db.get(Meta,'seed-v1').value
    if month is None: month=metadata['default_month'] if source=='historico' else datetime.now(TZ).strftime('%Y-%m')
    if not re.fullmatch(r'\d{4}-\d{2}',month): raise HTTPException(422,'M\u00eas inv\u00e1lido.')
    try:
        start=date.fromisoformat(month+'-01')
        end=(start.replace(day=28)+timedelta(days=4)).replace(day=1)
    except ValueError: raise HTTPException(422,'M\u00eas inv\u00e1lido.')
    products=[product_json(p) for p in db.scalars(select(Product).order_by(Product.id)).all()]
    if source=='historico':
        rows=[{'id':h.id,'product_id':h.product_id,'date':h.date.isoformat(),'kind':h.kind,
               'quantity':float(h.quantity),'price':float(h.price),'sheet':h.sheet,'cell':h.cell,
               'sector':'N\u00e3o informado','responsible':'Planilha','source':'historico'}
              for h in db.scalars(select(History).where(History.date>=start,History.date<end).order_by(History.date.desc(),History.id))]
    else:
        reversed_ids=set(db.scalars(select(Movement.reversal_of).where(Movement.reversal_of.is_not(None))))
        rows=[movement_json(m,reversed_ids) for m in db.scalars(select(Movement).where(Movement.date>=start,Movement.date<end).order_by(Movement.created_at.desc()))]
    history_dates=db.scalars(select(History.date).distinct()).all()
    live_dates=db.scalars(select(Movement.date).distinct()).all()
    return {'products':products,'movements':rows,'source':source,'month':month,
            'history_months':sorted({d.strftime('%Y-%m') for d in history_dates},reverse=True),
            'live_months':sorted({d.strftime('%Y-%m') for d in live_dates}|{datetime.now(TZ).strftime('%Y-%m')},reverse=True),
            'default_month':metadata['default_month'],'report':metadata['report'],
            'server_time':now().isoformat(),'database':'PostgreSQL' if engine.dialect.name=='postgresql' else 'SQLite (teste local)'}

class DraftInput(BaseModel):
    version:int=Field(ge=0)
    fields:dict[str,str|int|float|None]
    @field_validator('fields')
    @classmethod
    def valid_fields(cls,values):
        allowed={'date','product_id','kind','quantity','reuse_quantity','sector','responsible','notes'}
        if not set(values).issubset(allowed): raise ValueError('Campos desconhecidos.')
        if len(json.dumps(values))>12000: raise ValueError('Rascunho muito grande.')
        return values

def valid_id(id):
    try: uuid.UUID(id)
    except ValueError: raise HTTPException(422,'Identificador inv\u00e1lido.')

@app.get('/api/drafts')
def drafts(user:AUTH,db:DB):
    return [draft_json(d) for d in db.scalars(select(Draft).where(Draft.user_id==user.id,Draft.committed==False).order_by(Draft.updated_at.desc()).limit(100))]

@app.put('/api/drafts/{id}')
def save_draft(id:str,body:DraftInput,user:AUTH,db:DB):
    editor(user); valid_id(id)
    d=db.get(Draft,id)
    if d:
        if d.user_id!=user.id: raise HTTPException(404,'Rascunho n\u00e3o encontrado.')
        if d.committed: raise HTTPException(409,'Este rascunho j\u00e1 foi lan\u00e7ado.')
        if d.version==body.version+1 and d.fields==body.fields:
            return draft_json(d)  # Idempotent retry after an acknowledged write loses its response.
        if d.version!=body.version: raise HTTPException(409,'Rascunho alterado em outro computador. Reabra-o para obter a vers\u00e3o salva.')
        d.fields=dict(body.fields); d.updated_at=now()
    else:
        if body.version!=0: raise HTTPException(409,'Vers\u00e3o de rascunho inv\u00e1lida.')
        d=Draft(id=id,user_id=user.id,fields=body.fields); db.add(d)
    db.commit(); return draft_json(d)

Quantity=Annotated[Decimal,Field(ge=0,le=999999999,decimal_places=3,allow_inf_nan=False)]
class MovementInput(BaseModel):
    model_config=ConfigDict(extra='forbid')
    date:date
    product_id:str=Field(min_length=1,max_length=36)
    kind:Literal['entrada','saida','reuso_entrada','reuso_saida','inventario']
    quantity:Quantity
    reuse_quantity:Quantity=Decimal(0)
    sector:str=Field(default='',max_length=100)
    responsible:str=Field(default='',max_length=100)
    notes:str=Field(default='',max_length=2000)
class VersionInput(BaseModel): version:int=Field(ge=1)

@app.post('/api/drafts/{id}/commit')
def commit_draft(id:str,body:VersionInput,user:AUTH,db:DB):
    editor(user)
    d=db.scalar(select(Draft).where(Draft.id==id).with_for_update())
    if not d or d.user_id!=user.id: raise HTTPException(404,'Rascunho n\u00e3o encontrado.')
    if d.committed:
        # The same draft is the idempotency key. A retry can never create a second movement.
        return {'id':id,'already_saved':True}
    if d.version!=body.version: raise HTTPException(409,'O rascunho mudou. Reabra antes de confirmar.')
    try:
        fields={k:v for k,v in d.fields.items() if v not in (None,'') or k in ('notes','sector','responsible')}
        body_m=MovementInput.model_validate(fields)
    except Exception as exc:
        raise HTTPException(422,'Preencha data, material, tipo e quantidade v\u00e1lidos. Quantidades aceitam at\u00e9 3 casas decimais.') from exc
    if body_m.date>datetime.now(TZ).date(): raise HTTPException(422,'N\u00e3o \u00e9 permitido lan\u00e7ar movimenta\u00e7\u00e3o com data futura.')
    if body_m.date.year<2000: raise HTTPException(422,'Data anterior ao per\u00edodo permitido.')
    p=db.scalar(select(Product).where(Product.id==body_m.product_id).with_for_update())
    if not p: raise HTTPException(404,'Material n\u00e3o encontrado.')
    q=body_m.quantity; delta_new=Decimal(0); delta_reuse=Decimal(0)
    if not p.unit_verified: raise HTTPException(422,'Confirme a unidade do material em Estoque > Cadastro antes de movimentar.')
    if body_m.kind=='inventario':
        admin(user)
        if not body_m.notes.strip(): raise HTTPException(422,'Informe o motivo ou refer\u00eancia da contagem.')
        delta_new=q-p.stock; delta_reuse=body_m.reuse_quantity-p.reuse_stock; p.initialized=True
    else:
        if not p.initialized: raise HTTPException(422,'Fa\u00e7a a contagem inicial desse material em Estoque antes do primeiro lan\u00e7amento.')
        if q<=0: raise HTTPException(422,'A quantidade deve ser maior que zero.')
        if body_m.kind in ('saida','reuso_saida') and not body_m.sector.strip(): raise HTTPException(422,'Informe o setor de destino da sa\u00edda.')
        if body_m.kind=='entrada': delta_new=q
        elif body_m.kind=='saida': delta_new=-q
        elif body_m.kind=='reuso_entrada': delta_reuse=q
        elif body_m.kind=='reuso_saida': delta_reuse=-q
    if p.stock+delta_new<0 or p.reuse_stock+delta_reuse<0:
        raise HTTPException(409,'Saldo insuficiente. A opera\u00e7\u00e3o n\u00e3o foi gravada; confira o estoque atualizado.')
    p.stock+=delta_new; p.reuse_stock+=delta_reuse
    db.add(Movement(id=id,product_id=p.id,date=body_m.date,kind=body_m.kind,quantity=q,price=p.price,
        sector=body_m.sector.strip(),responsible=body_m.responsible.strip() or user.name,
        notes=body_m.notes.strip(),user_id=user.id,delta_new=delta_new,delta_reuse=delta_reuse))
    d.committed=True; d.updated_at=now()
    audit(db,user.id,'Movimenta\u00e7\u00e3o confirmada',id,{'kind':body_m.kind,'product_id':p.id,'quantity':str(q),'delta_new':str(delta_new),'delta_reuse':str(delta_reuse)})
    db.commit(); return {'id':id,'already_saved':False}

class ReasonInput(BaseModel): reason:str=Field(min_length=5,max_length=1000)
@app.post('/api/movements/{id}/reverse')
def reverse_movement(id:str,body:ReasonInput,user:AUTH,db:DB):
    admin(user)
    m=db.scalar(select(Movement).where(Movement.id==id).with_for_update())
    if not m: raise HTTPException(404,'Movimenta\u00e7\u00e3o n\u00e3o encontrada.')
    if m.reversal_of or m.kind=='inventario': raise HTTPException(422,'Para corrigir invent\u00e1rio, fa\u00e7a uma nova contagem. Estornos n\u00e3o podem ser estornados.')
    previous=db.scalar(select(Movement).where(Movement.reversal_of==id))
    if previous: return {'id':previous.id,'already_saved':True}
    p=db.scalar(select(Product).where(Product.id==m.product_id).with_for_update())
    if p.stock-m.delta_new<0 or p.reuse_stock-m.delta_reuse<0:
        raise HTTPException(409,'O estorno geraria saldo negativo. Confira as movimenta\u00e7\u00f5es posteriores.')
    p.stock-=m.delta_new; p.reuse_stock-=m.delta_reuse
    reversal_id=str(uuid.uuid4())
    db.add(Movement(id=reversal_id,product_id=p.id,date=datetime.now(TZ).date(),kind='estorno',
        quantity=m.quantity,price=m.price,sector=m.sector,responsible=user.name,notes=body.reason,
        user_id=user.id,reversal_of=m.id,delta_new=-m.delta_new,delta_reuse=-m.delta_reuse))
    audit(db,user.id,'Movimenta\u00e7\u00e3o estornada',id,{'reason':body.reason,'reversal_id':reversal_id})
    db.commit(); return {'id':reversal_id,'already_saved':False}

class ProductInput(BaseModel):
    model_config=ConfigDict(extra='forbid')
    name:str=Field(min_length=2,max_length=100)
    category:str=Field(min_length=2,max_length=60)
    unit:str=Field(min_length=1,max_length=24)
    unit_verified:bool
    price:Annotated[Decimal,Field(ge=0,le=999999999,decimal_places=4,allow_inf_nan=False)]
    minimum:Quantity|None=None
    version:int|None=None

@app.post('/api/products')
def create_product(body:ProductInput,user:AUTH,db:DB):
    admin(user)
    p=Product(id='INS-'+uuid.uuid4().hex[:10].upper(),**body.model_dump(exclude={'version'}))
    db.add(p); audit(db,user.id,'Material cadastrado',p.id,{'name':p.name}); db.commit(); return product_json(p)
@app.put('/api/products/{id}')
def update_product(id:str,body:ProductInput,user:AUTH,db:DB):
    admin(user); p=db.get(Product,id)
    if not p: raise HTTPException(404,'Material n\u00e3o encontrado.')
    if body.version!=p.version: raise HTTPException(409,'O cadastro mudou. Reabra para editar a vers\u00e3o atual.')
    if p.initialized and p.unit!=body.unit: raise HTTPException(422,'A unidade n\u00e3o pode mudar ap\u00f3s a contagem inicial. Crie outro material para uma unidade diferente.')
    before=product_json(p)
    for k,v in body.model_dump(exclude={'version'}).items(): setattr(p,k,v)
    audit(db,user.id,'Cadastro atualizado',id,{'before':before,'after':body.model_dump(mode='json')})
    db.commit(); return product_json(p)

class UserInput(BaseModel):
    name:str=Field(min_length=2,max_length=100)
    email:str=Field(min_length=5,max_length=254)
    password:str=Field(min_length=12,max_length=128)
    role:Literal['admin','operator','viewer']='viewer'
    @field_validator('email')
    @classmethod
    def valid_email(cls,v):
        if not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+',v.strip()): raise ValueError('E-mail inv\u00e1lido.')
        return v.strip().lower()
@app.get('/api/users')
def list_users(user:AUTH,db:DB):
    admin(user); return [user_json(u) for u in db.scalars(select(User).order_by(User.name))]
@app.post('/api/users')
def create_user(body:UserInput,user:AUTH,db:DB):
    admin(user)
    u=User(id=str(uuid.uuid4()),name=body.name,email=body.email,password_hash=PH.hash(body.password),role=body.role)
    db.add(u); audit(db,user.id,'Usu\u00e1rio criado',u.id,{'email':u.email,'role':u.role}); db.commit(); return user_json(u)
class AccessInput(BaseModel):
    active:bool
    role:Literal['admin','operator','viewer']
@app.put('/api/users/{id}/access')
def access(id:str,body:AccessInput,user:AUTH,db:DB):
    admin(user)
    if id==user.id: raise HTTPException(422,'N\u00e3o altere seu pr\u00f3prio acesso por esta tela.')
    u=db.get(User,id)
    if not u: raise HTTPException(404,'Usu\u00e1rio n\u00e3o encontrado.')
    u.active=body.active;u.role=body.role
    db.execute(delete(AuthSession).where(AuthSession.user_id==id))
    audit(db,user.id,'Acesso alterado',id,body.model_dump());db.commit();return user_json(u)
class PasswordInput(BaseModel):
    current:str=Field(min_length=1,max_length=128)
    password:str=Field(min_length=12,max_length=128)
@app.post('/api/password')
def password(body:PasswordInput,user:AUTH,db:DB):
    try: valid=PH.verify(user.password_hash,body.current)
    except VerificationError: valid=False
    if not valid: raise HTTPException(400,'Senha atual incorreta.')
    user.password_hash=PH.hash(body.password)
    db.execute(delete(AuthSession).where(AuthSession.user_id==user.id))
    audit(db,user.id,'Senha alterada');db.commit();return {'ok':True}
class ResetInput(BaseModel): password:str=Field(min_length=12,max_length=128)
@app.post('/api/users/{id}/password')
def reset_password(id:str,body:ResetInput,user:AUTH,db:DB):
    admin(user)
    if id==user.id: raise HTTPException(422,'Use Alterar minha senha.')
    target=db.get(User,id)
    if not target: raise HTTPException(404,'Usu\u00e1rio n\u00e3o encontrado.')
    target.password_hash=PH.hash(body.password)
    db.execute(delete(AuthSession).where(AuthSession.user_id==id))
    audit(db,user.id,'Senha redefinida pelo administrador',id);db.commit();return {'ok':True}

@app.get('/api/audit')
def audit_list(user:AUTH,db:DB):
    admin(user)
    names={u.id:u.name for u in db.scalars(select(User))}
    return [{'id':a.id,'action':a.action,'user':names.get(a.user_id,'Sistema'),'entity_id':a.entity_id,
             'details':a.details,'created_at':a.created_at.isoformat()} for a in db.scalars(select(Audit).order_by(Audit.id.desc()).limit(200))]

@app.get('/api/system')
def system_info(user:AUTH,db:DB):
    admin(user)
    backup=None
    path=Path(os.getenv('BACKUP_DIR',str(ROOT/'backups')))/'status.json'
    if path.exists():
        try: backup=json.loads(path.read_text())
        except (OSError,ValueError): pass
    return {'database':engine.dialect.name,'secure_cookie':COOKIE_SECURE,'origin':APP_ORIGIN,
            'backup':backup,'live_records':db.scalar(select(func.count()).select_from(Movement)),
            'history_records':db.scalar(select(func.count()).select_from(History))}

@app.get('/api/export')
def export_operational_data(user:AUTH,db:DB):
    admin(user)
    payload={'format':'insumos-operational-export-v1','exported_at':now().isoformat(),
        'warning':'Exporta\u00e7\u00e3o operacional. N\u00e3o substitui backup PostgreSQL; n\u00e3o inclui senhas ou sess\u00f5es.',
        'products':[product_json(p) for p in db.scalars(select(Product))],
        'movements':[movement_json(m) for m in db.scalars(select(Movement))],
        'history':[{'id':h.id,'date':h.date.isoformat(),'product_id':h.product_id,'kind':h.kind,
          'quantity':str(h.quantity),'price':str(h.price),'sheet':h.sheet,'cell':h.cell} for h in db.scalars(select(History))],
        'drafts':[{'id':d.id,'user_id':d.user_id,'fields':d.fields,'version':d.version,'committed':d.committed} for d in db.scalars(select(Draft))],
        'users':[user_json(u) for u in db.scalars(select(User))],
        'audit':[{'id':a.id,'user_id':a.user_id,'action':a.action,'entity_id':a.entity_id,'details':a.details,'created_at':a.created_at.isoformat()} for a in db.scalars(select(Audit))],
        'import_report':db.get(Meta,'seed-v1').value}
    audit(db,user.id,'Exporta\u00e7\u00e3o operacional');db.commit()
    return Response(json.dumps(payload,ensure_ascii=False,indent=2),media_type='application/json',
        headers={'Content-Disposition':'attachment; filename="insumos-export.json"'})

app.mount('/static',StaticFiles(directory=ROOT/'static'),name='static')
@app.get('/')
def index(): return FileResponse(ROOT/'static'/'index.html')
