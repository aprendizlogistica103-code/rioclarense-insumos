"""First-run configuration. Secrets are generated locally, never shipped."""
import base64, getpass, os, re, secrets
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
p=ROOT/'.env'
if p.exists():
    raise SystemExit('O arquivo .env ja existe. Ele nao foi sobrescrito. Edite-o com cuidado e preserve as credenciais do banco.')
print('\nCONTROLE DE INSUMOS | Configuracao inicial\n')
email=input('E-mail do administrador: ').strip().lower()
if not re.fullmatch(r'[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}',email):
    raise SystemExit('E-mail invalido. Execute novamente.')
password=getpass.getpass('Senha inicial (12+ caracteres; Enter para gerar uma): ')
generated=not password
if generated: password=secrets.token_urlsafe(18)
if len(password)<12 or len(password)>128: raise SystemExit('A senha deve ter entre 12 e 128 caracteres.')
values={'ADMIN_EMAIL':email,'ADMIN_NAME':'Administrador',
        'ADMIN_PASSWORD_B64':base64.b64encode(password.encode()).decode(),
        'DB_PASSWORD':secrets.token_urlsafe(36),'POSTGRES_PASSWORD':secrets.token_urlsafe(36),
        'APP_ORIGIN':'http://localhost:8000','COOKIE_SECURE':'false',
        'DOMAIN':'insumos.exemplo.com','ACME_EMAIL':email}
p.write_text('\n'.join(f'{key}={value}' for key,value in values.items())+'\n',encoding='utf-8')
try: p.chmod(0o600)
except OSError: pass
(ROOT/'backups').mkdir(exist_ok=True)
print('\nConfiguracao criada em .env. NAO publique nem compartilhe esse arquivo.')
if generated: print('Senha inicial gerada: '+password)
print('\nPara testar com PostgreSQL e Docker: docker compose up -d --build')
print('Abra http://localhost:8000 e use o e-mail informado.')
print('Para publicar com HTTPS: siga docs/INSTALACAO.md. Nao exponha a configuracao local na internet.')
