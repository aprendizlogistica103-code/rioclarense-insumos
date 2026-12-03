from __future__ import annotations
import os
from datetime import datetime, timezone
from decimal import Decimal
from sqlalchemy import create_engine, event, String, Integer, Boolean, Numeric, DateTime, Date, ForeignKey, JSON, Text, CheckConstraint
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker

URL = os.environ.get('DATABASE_URL','sqlite:///./data/local.db')
if URL.startswith('postgres://'): URL=URL.replace('postgres://','postgresql+psycopg://',1)
if URL.startswith('postgresql://'): URL=URL.replace('postgresql://','postgresql+psycopg://',1)
engine=create_engine(URL,pool_pre_ping=True,connect_args={'check_same_thread':False,'timeout':30} if URL.startswith('sqlite') else {})
if URL.startswith('sqlite'):
    @event.listens_for(engine,'connect')
    def sqlite_settings(conn, _):
        conn.execute('PRAGMA journal_mode=WAL'); conn.execute('PRAGMA foreign_keys=ON')
        conn.execute('PRAGMA synchronous=FULL')
Session=sessionmaker(engine,expire_on_commit=False)

def now(): return datetime.now(timezone.utc)
class Base(DeclarativeBase): pass
class User(Base):
    __tablename__='users'
    id: Mapped[str]=mapped_column(String(36),primary_key=True)
    name: Mapped[str]=mapped_column(String(100))
    email: Mapped[str]=mapped_column(String(254),unique=True,index=True)
    password_hash: Mapped[str]=mapped_column(String(256))
    role: Mapped[str]=mapped_column(String(12),default='viewer')
    active: Mapped[bool]=mapped_column(Boolean,default=True)
    __table_args__=(CheckConstraint("role in ('admin','operator','viewer')"),)
class AuthSession(Base):
    __tablename__='auth_sessions'
    token_hash: Mapped[str]=mapped_column(String(64),primary_key=True)
    user_id: Mapped[str]=mapped_column(ForeignKey('users.id'),index=True)
    csrf: Mapped[str]=mapped_column(String(80))
    expires_at: Mapped[datetime]=mapped_column(DateTime(timezone=True),index=True)
class LoginAttempt(Base):
    __tablename__='login_attempts'
    id: Mapped[int]=mapped_column(Integer,primary_key=True)
    key: Mapped[str]=mapped_column(String(64),index=True)
    created_at: Mapped[datetime]=mapped_column(DateTime(timezone=True),default=now,index=True)
class Product(Base):
    __tablename__='products'
    id: Mapped[str]=mapped_column(String(36),primary_key=True)
    name: Mapped[str]=mapped_column(String(100))
    category: Mapped[str]=mapped_column(String(60))
    unit: Mapped[str]=mapped_column(String(24))
    unit_verified: Mapped[bool]=mapped_column(Boolean,default=False)
    price: Mapped[Decimal]=mapped_column(Numeric(16,4),default=0)
    minimum: Mapped[Decimal|None]=mapped_column(Numeric(16,3),nullable=True)
    stock: Mapped[Decimal]=mapped_column(Numeric(16,3),default=0)
    reuse_stock: Mapped[Decimal]=mapped_column(Numeric(16,3),default=0)
    initialized: Mapped[bool]=mapped_column(Boolean,default=False)
    version: Mapped[int]=mapped_column(Integer,default=1,nullable=False)
    __mapper_args__={'version_id_col':version}
    __table_args__=(CheckConstraint('stock >= 0'),CheckConstraint('reuse_stock >= 0'),CheckConstraint('price >= 0'))
class Movement(Base):
    __tablename__='movements'
    id: Mapped[str]=mapped_column(String(36),primary_key=True)
    product_id: Mapped[str]=mapped_column(ForeignKey('products.id'),index=True)
    date: Mapped[datetime]=mapped_column(Date,index=True)
    kind: Mapped[str]=mapped_column(String(24))
    quantity: Mapped[Decimal]=mapped_column(Numeric(16,3))
    price: Mapped[Decimal]=mapped_column(Numeric(16,4))
    sector: Mapped[str]=mapped_column(String(100),default='')
    responsible: Mapped[str]=mapped_column(String(100),default='')
    notes: Mapped[str]=mapped_column(Text,default='')
    user_id: Mapped[str]=mapped_column(ForeignKey('users.id'))
    created_at: Mapped[datetime]=mapped_column(DateTime(timezone=True),default=now)
    reversal_of: Mapped[str|None]=mapped_column(ForeignKey('movements.id'),nullable=True,unique=True)
    delta_new: Mapped[Decimal]=mapped_column(Numeric(16,3))
    delta_reuse: Mapped[Decimal]=mapped_column(Numeric(16,3))
    __table_args__=(CheckConstraint('quantity >= 0'),)
class Draft(Base):
    __tablename__='drafts'
    id: Mapped[str]=mapped_column(String(36),primary_key=True)
    user_id: Mapped[str]=mapped_column(ForeignKey('users.id'),index=True)
    fields: Mapped[dict]=mapped_column(JSON,default=dict)
    version: Mapped[int]=mapped_column(Integer,default=1,nullable=False)
    committed: Mapped[bool]=mapped_column(Boolean,default=False)
    updated_at: Mapped[datetime]=mapped_column(DateTime(timezone=True),default=now)
    __mapper_args__={'version_id_col':version}
class History(Base):
    __tablename__='history'
    id: Mapped[str]=mapped_column(String(36),primary_key=True)
    product_id: Mapped[str]=mapped_column(ForeignKey('products.id'),index=True)
    date: Mapped[datetime]=mapped_column(Date,index=True)
    kind: Mapped[str]=mapped_column(String(24))
    quantity: Mapped[Decimal]=mapped_column(Numeric(16,3))
    price: Mapped[Decimal]=mapped_column(Numeric(16,4))
    sheet: Mapped[str]=mapped_column(String(100))
    cell: Mapped[str]=mapped_column(String(12))
class Audit(Base):
    __tablename__='audit'
    id: Mapped[int]=mapped_column(Integer,primary_key=True)
    user_id: Mapped[str|None]=mapped_column(ForeignKey('users.id'),nullable=True)
    action: Mapped[str]=mapped_column(String(100))
    entity_id: Mapped[str]=mapped_column(String(100),default='')
    details: Mapped[dict]=mapped_column(JSON,default=dict)
    created_at: Mapped[datetime]=mapped_column(DateTime(timezone=True),default=now)
class Meta(Base):
    __tablename__='metadata'
    key: Mapped[str]=mapped_column(String(80),primary_key=True)
    value: Mapped[dict]=mapped_column(JSON)
