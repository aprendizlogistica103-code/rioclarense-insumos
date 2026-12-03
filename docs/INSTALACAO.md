# Instalação e publicação

## O que precisa ficar ligado

Os computadores dos usuários abrem o mesmo site. O servidor do site acessa um único banco de dados. Não é necessário instalar banco em cada computador, nem compartilhar um arquivo SQLite pela rede.

O servidor pode ser uma máquina administrada pela empresa ou uma hospedagem na nuvem compatível com Docker. O pacote não escolhe nem contrata um provedor. Custos, disponibilidade, armazenamento persistente, domínio, backups externos e recuperação contínua dependem da infraestrutura escolhida.

## 1. Testar na máquina que vai instalar

Instale Docker/Compose e Python 3.12+. Extraia o ZIP, abra o terminal na pasta `controle-insumos` e execute:

```sh
python scripts/configurar.py
docker compose up -d --build
docker compose ps
docker compose logs --tail=100 app
```

Abra `http://localhost:8000`. Use a conta criada pelo configurador. O configurador não sobrescreve um `.env` existente. O servidor se recusa a criar a primeira conta sem e-mail válido e senha de pelo menos 12 caracteres.

O serviço `db` cria o PostgreSQL. A aplicação usa um papel próprio (`insumos`) sem permissão de superusuário do cluster. O serviço `backup` inicia após a aplicação ficar saudável.

## 2. Publicar com domínio e HTTPS

Este procedimento é para um servidor Linux com acesso administrativo. Configure o registro DNS do domínio para o IP público do servidor e libere as portas 80 e 443. **Não exponha a porta 5432 do banco.** A porta 8000 continua disponível apenas no loopback do servidor.

No arquivo `.env`, defina o domínio real, sem `https://`:

```dotenv
DOMAIN=insumos.suaempresa.com.br
ACME_EMAIL=administrador@suaempresa.com.br
```

Em seguida:

```sh
docker compose -f compose.yaml -f compose.prod.yaml up -d --build
docker compose -f compose.yaml -f compose.prod.yaml logs --tail=100 caddy
```

A configuração de produção habilita cookies seguros e define a origem permitida como `https://` mais o domínio informado. Caddy solicita e renova os certificados quando o DNS e a conectividade permitem. **Compartilhe apenas o endereço HTTPS**, nunca o ZIP ou a cópia HTML como se fossem um banco compartilhado.

Página oficial sobre os requisitos do HTTPS automático: https://caddyserver.com/docs/automatic-https

A documentação do FastAPI sobre conteinerização e publicação está em https://fastapi.tiangolo.com/deployment/docker/

## 3. Preparar o primeiro dia de uso

Entre como administrador. Em **Estoque de insumos**, abra o cadastro de cada material e confirme nome, unidade, preço de referência e, quando desejado, estoque mínimo. Os materiais que não são caixas foram importados com unidade provisória `un. controle` e precisam de conferência.

Faça uma **Contagem** para cada material, informando quantidades físicas de novos e de reuso. Zero é permitido quando a contagem confirmar ausência de material. Informe o motivo ou referência da contagem. A partir daí, registre entradas e saídas.

Em **Equipe e acessos**, cadastre os usuários. Entregue a cada pessoa seu acesso por um canal seguro. O sistema não envia e-mails de convite. Administradores podem redefinir senhas; cada pessoa pode alterar a própria senha em Configurações.

A unidade não pode ser alterada após a primeira contagem. Uma unidade diferente exige material separado e conversão planejada, para não misturar caixas, fardos, rolos e quilos.

## 4. Verificar a persistência antes de liberar a equipe

Faça um lançamento de teste, saia e entre novamente. Verifique-o em outro computador com outra sessão. Confirme que o saldo mudou uma única vez e que a auditoria identifica a ação. Reinicie a aplicação e o banco de forma controlada e confira novamente:

```sh
docker compose restart app db
docker compose logs --tail=100 backup
```

O volume `postgres_data` guarda o banco independentemente do contêiner da aplicação. **Não execute `docker compose down -v`**, pois esse comando remove os volumes e pode apagar o banco. Um volume não protege contra perda do disco, do servidor ou exclusão administrativa: é necessário backup externo.

## 5. Confirmar e testar backups

O serviço de backup executa `pg_dump` na inicialização e depois a cada 24 horas. As cópias ficam em `backups/`, com retenção aproximada de 14 dias. Somente uma cópia concluída e com índice legível atualiza `status.json`. A tela Configurações mostra o horário informado, mas não comprova que houve cópia externa nem restauração.

Para gerar uma cópia manual em Linux/macOS ou shell compatível:

```sh
sh scripts/backup-agora.sh
```

Para testar uma cópia sem sobrescrever o banco principal:

```sh
sh scripts/testar-restauracao.sh backups/NOME-DO-ARQUIVO.dump
```

O teste cria um banco temporário, restaura a cópia, consulta contagens e remove somente o banco temporário. Faça isso antes de entrar em produção e periodicamente. Para uma restauração real, um administrador deve interromper gravações, restaurar em uma base separada, validar o resultado e trocar a conexão da aplicação de modo controlado.

Copie os backups automaticamente para outro local com criptografia e acesso restrito. Essa integração depende do provedor e **não está configurada neste pacote**. Cópias locais no mesmo servidor não protegem contra perda total do servidor.

Uma política diária pode perder até 24 horas de dados em uma falha total; atrasos ou falhas nos backups aumentam esse intervalo. Para reduzir esse risco, contrate/configure arquivamento contínuo e recuperação a um instante no tempo (PITR) no PostgreSQL/provedor, com objetivos de recuperação definidos e testados.

Documentação oficial de cópias e restauração: https://www.postgresql.org/docs/current/backup-dump.html

## 6. Atualizar o aplicativo sem perder dados

Mantenha o `.env`, os volumes e os backups. Gere e valide um backup antes de atualizar. Para esta versão:

```sh
docker compose up -d --build app
```

Em produção, use também o arquivo de complemento:

```sh
docker compose -f compose.yaml -f compose.prod.yaml up -d --build app
```

A inicialização cria a estrutura e importa a base apenas uma vez, pelo marcador `seed-v1`. Não apaga estoque nem reimporta linhas a cada reinício. Alterar o arquivo `seed.json` depois da instalação não atualiza silenciosamente o histórico. Uma nova importação ou mudança de estrutura exige migração controlada.

## Segredos e dados

`.env` contém segredos. O valor `ADMIN_PASSWORD_B64` é codificado, **não criptografado**. Proteja o arquivo e mantenha-o fora de repositórios públicos. A senha de bootstrap é usada apenas se o banco ainda não tiver usuários; alterar essa variável não redefine a senha de uma conta existente. Troque a senha pelo próprio sistema depois do primeiro acesso.

Backups completos contêm dados da empresa, rascunhos, hashes de senha e sessões. A exportação operacional JSON não contém senhas nem sessões, mas continua sendo um arquivo confidencial. O arquivo de prévia possui dados históricos em texto legível e não deve ser usado como página pública do sistema.

## Limites técnicos desta versão

Uma operação por instalação. Sem cadastro público, envio de e-mail, SSO, integração fiscal ou alta disponibilidade. Atualização das telas por consulta a cada 10 segundos, não por WebSocket. Rascunhos são privados; apenas movimentações confirmadas são compartilhadas entre usuários autorizados. O administrador possui acesso à exportação operacional que inclui rascunhos para fins de administração.

As tabelas de registro não têm exclusão pela API e a trilha de auditoria é preservada. Um administrador com acesso direto ao banco ainda pode alterar seus dados; isto não é um sistema de auditoria criptograficamente inviolável. Para requisitos formais, adote controles adicionais de infraestrutura, retenção e revisão de acesso.

Concorrência: a confirmação usa transação, bloqueio da linha do material no PostgreSQL, versão otimista e identificador único do rascunho. Edições concorrentes não são mescladas silenciosamente. Referência do contador de versão: https://docs.sqlalchemy.org/en/20/orm/versioning.html
