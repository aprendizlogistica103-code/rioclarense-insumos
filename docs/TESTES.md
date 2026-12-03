# Validação da entrega

Data da verificação: 9 de outubro de 2026.

## Backend: 23 testes aprovados

Comando executado na pasta do projeto:

```sh
python -m pytest -q tests/test_app.py
```

Os testes foram executados com FastAPI TestClient e SQLite em banco temporário separado. Cobrem autenticação, permissões dos três perfis, bloqueio de origem/CSRF, logout, desativação e invalidação de sessões após mudança de senha; importação e quarentena de datas; rascunho parcial, reenvio idempotente e conflito de versão; confirmação sem duplicidade; contagem inicial e unidades; estoque insuficiente; reuso separado; entradas inválidas, datas futuras e precisão; estorno sem apagar o original; versão do cadastro e preço congelado por movimento; reinício sem reimportar; exportação e auditoria.

Foi também testado o bloqueio de uma atualização obsoleta pelo controle otimista de versão. Isso não substitui um teste de concorrência e carga no PostgreSQL de produção.

## Interface: navegador Chromium

A prévia HTML foi carregada no Chromium por Playwright. Na versão original, foram navegadas nove páginas. Após a simplificação, o novo menu de seis opções foi testado, assim como o acesso administrativo a usuários por Configurações; foi verificado o bloqueio de confirmação na prévia e conferida a largura de 390 pixels sem transbordamento horizontal do documento. Não foram registrados erros JavaScript nesses percursos. Capturas em desktop e celular acompanham a documentação.

A interface de produção também foi exercitada contra uma API real em execução local: login; contagem inicial; confirmação de saída; rascunho salvo recuperado em uma nova página; segunda sessão independente consultando o mesmo saldo; falha de transporte e envio automático ao reconectar; aviso correto quando o armazenamento local não está disponível.

**Limite do ensaio de navegador:** o ambiente bloqueia navegação direta para endereços locais. O HTML e o JavaScript foram carregados no documento do navegador e o transporte HTTP foi conectado à API local por um adaptador Python/HTTPX. Banco, autenticação, validações, formulários e renderização eram reais. O ensaio não comprova comportamento de cookies, certificados ou conectividade em um domínio público. A persistência de rascunhos no servidor foi verificada; a persistência offline em disco do navegador precisa ser validada no domínio final.

## O que ainda requer validação na hospedagem

Docker, PostgreSQL e Caddy não foram executados neste ambiente. As configurações e rotinas foram entregues, mas os serviços não foram contratados nem publicados. O backup diário, a cópia externa, o certificado HTTPS, a restauração PostgreSQL e o acesso de dois computadores físicos devem ser testados antes de liberar a equipe, conforme `INSTALACAO.md`.

Nenhuma garantia de disponibilidade contínua ou perda zero de dados é feita. Volume persistente, confirmação transacional, backups externos e restauração testada têm finalidades diferentes e precisam funcionar em conjunto.

## Dados de origem

O arquivo original não foi alterado. A extração usa openpyxl e preserva a referência de aba/célula nos registros importados. A auditoria completa está em `auditoria-importacao.json`. Os testes não certificam a exatidão das quantidades ou dos preços digitados originalmente na planilha: a conferência de negócio permanece necessária.

## Revisao da interface (14 de outubro de 2026)

Removidos apenas da interface: cartao "Minha operacao" no menu, faixa promocional da visao geral e nota "Dados importados". Permanecem os controles de origem historico/operacao e o filtro de mes. Navegacao desktop testada no Chromium/Playwright com cinco links e sem erros JavaScript; tela mobile 390px sem overflow horizontal. Backend novamente validado: 23 testes passaram. A publicacao com banco continua a cargo da instalacao no servidor.

## Painel de prioridades (14/10/2026)

O cartao decorativo da pagina Visao geral foi substituido por informacoes do estoque operacional: pendencias de contagem, saldos abaixo do minimo configurado e ausencia de alertas quando tudo esta normal. O historico importado nao e tratado como saldo atual. A exibicao de tres cenarios foi testada em Chromium, o link para Estoque funcionou, nao houve erros JavaScript ou transbordamento horizontal na visualizacao mobile de 390px. O backend manteve 23 testes aprovados.
