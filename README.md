# RIOCLARENSE | Controle de insumos e reuso

Aplicativo web de uma operação, com menu lateral, dashboards, gráficos, estoque, reuso, relatórios, login, rascunhos automáticos e banco centralizado. Interface em português e responsiva.

**Este pacote não é um site já publicado.** A página `PREVIA.html` permite explorar a interface, mas não grava informações. Para acessar de outros computadores e compartilhar os dados, instale uma única instância do servidor com PostgreSQL e disponibilize seu endereço HTTPS.

## Primeiro contato

Abra `LEIA-ME.html` ou `PREVIA.html`. O sistema operacional pode pedir para abrir o HTML no navegador. A prévia contém dados históricos da sua planilha: não a publique em uma página pública sem controle de acesso.

## Instalação local com banco PostgreSQL

Pré-requisitos: Python 3.12 ou superior para o configurador e Docker com Docker Compose.

```sh
python scripts/configurar.py
docker compose up -d --build
```

Acesse `http://localhost:8000`. O configurador pede seu e-mail e permite definir ou gerar uma senha. Não há senha padrão no pacote.

## Teste local sem Docker

```sh
python -m venv .venv
# Ative o ambiente: .venv\Scripts\activate no Windows,
# ou: . .venv/bin/activate no Linux/macOS.
pip install -r requirements.txt
python scripts/configurar.py
python scripts/rodar_local.py
```

Este modo usa `data/local.db` (SQLite) e escuta somente em `localhost`. Serve para avaliar a aplicação, não para compartilhar arquivos entre computadores. Não rode várias cópias locais esperando que sincronizem.

## Para compartilhar por link

Siga `docs/INSTALACAO.md`. O projeto inclui `compose.prod.yaml` e Caddy para HTTPS com domínio próprio. Nenhum recurso de nuvem foi criado, nenhum serviço foi contratado e nenhum backup externo foi ativado por esta entrega.

## Salvamento: duas etapas diferentes

Enquanto você preenche um lançamento, o rascunho é enviado automaticamente ao banco após 800 ms sem digitação. A mensagem “Rascunho salvo no banco” só aparece após a confirmação do servidor. Ao clicar em **Confirmar movimentação**, o servidor valida as informações, atualiza o estoque e registra a auditoria numa mesma transação.

Essa separação impede que um formulário incompleto altere o saldo. O cadastro de material, a criação de usuários e as alterações de senha exigem confirmação explícita; não são formulários de salvamento automático.

Em falha de conexão, rascunhos pendentes são preservados no navegador quando o armazenamento local estiver disponível. O sistema tenta enviar novamente. Uma cópia local **não é** confirmação de gravação no banco. Não limpe o armazenamento do navegador enquanto houver pendências. Sem armazenamento local, o formulário mostra um aviso para não fechar a página e oferece exportação do rascunho.

## O que foi importado

Foram incorporados 424 registros mensais válidos de 2026 e 9 materiais. Outros 32 registros candidatos ficaram fora por datas divergentes. O arquivo original possui 97 abas; 10 abas mensais foram mapeadas, e as demais não foram migradas. Veja os números definitivos e a relação completa em `docs/auditoria-importacao.json`.

A aba OUTUBRO 102026 contém datas de setembro. Maio também tem duas linhas com datas fora do mês. Não houve correção silenciosa nem duplicação desses registros nos indicadores.

O histórico **não define o estoque atual**. Antes de movimentar materiais, confirme a unidade e registre a contagem inicial em Estoque. Valores de referência de preço foram extraídos da aba “Média e gastos”, sem data de vigência; não representam compras efetivas. Não foi inferido reuso apenas pelo nome da planilha.

## Visual escuro suave

A interface utiliza tons escuros suaves (grafite, azul-petróleo e verde-sálvia). O tema fica em `static/dark-theme.css` e vale tanto para a instalação quanto para `PREVIA.html`. Personalizações de cores podem ser feitas nesse arquivo sem alterar o banco, a API ou as rotinas de salvamento.

## Incluído

Cabeçalho sem área de notificações ou identificação do administrador, com opção de encerrar sessão em Configurações. Menu simplificado com seis opções (visão geral, gráficos, movimentações, estoque, reuso e configurações); relatórios e auditoria continuam disponíveis por exportação; cadastro de usuários acessível ao administrador em Configurações; filtros por mês/origem/material/tipo; exportação CSV; contagem inicial e ajustes auditáveis; estoque separado de novos e reuso; alertas de mínimo configurável; login individual; perfis administrador, operador e visualização; permissões validadas no servidor; estorno sem apagar o original; rascunhos privados por pessoa; detecção de conflitos; confirmação idempotente; PostgreSQL com volume persistente; rotina de backup diário e teste de restauração; auditoria e testes automatizados.

Não incluído: contratação de hospedagem/domínio, envio de convites por e-mail, importação genérica de qualquer planilha, migração integral de abas antigas, integração fiscal/ERP, contabilidade de custos, aplicativo nativo, alta disponibilidade ou backup remoto contratado.

## Arquitetura

Frontend HTML/CSS/JavaScript sem dependência de CDN; API FastAPI; SQLAlchemy; PostgreSQL em produção; SQLite opcional para avaliação local. As telas consultam o banco a cada 10 segundos, enquanto novas gravações atualizam a tela que as fez imediatamente após a confirmação.

Senhas usam Argon2; sessões são armazenadas no banco e cookies HttpOnly; CSRF e origem são verificados; contas desativadas perdem suas sessões. Há uma operação por instalação, não isolamento de várias empresas no mesmo banco.

## Testes

```sh
pip install -r requirements-dev.txt
python -m pytest -q tests/test_app.py
```

Os testes de backend usam banco temporário, nunca o banco configurado para produção. A validação realizada nesta entrega está em `docs/TESTES.md`. Infraestrutura de produção ainda precisa ser validada após a publicação.

## Menu principal simplificado

O menu lateral apresenta somente Visão geral, Gráficos e análises, Movimentações, Estoque de insumos e Reuso. Na versão instalada, o botão discreto de três pontos no rodapé abre opções de conta, incluindo saída, senha e administração (para administradores). Essas funções não foram excluídas do sistema.

### Painel de prioridades do estoque

A Visao geral exibe o estoque atual com prioridade a materiais abaixo do minimo, itens sem contagem inicial e limites ainda nao configurados; os valores sao obtidos dos dados persistidos e nao da planilha historica. A previa de interface usa dados de demonstracao e nao permite gravacao.
