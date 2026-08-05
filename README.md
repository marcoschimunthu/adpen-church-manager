# ADPen Gestão

Plataforma de gestão para a Igreja Assembleia de Deus Pentecostal. Aplicação **desktop para Windows**,
**offline-first**, com base de dados local SQLite. A sincronização online (PostgreSQL) e os restantes
módulos serão acrescentados em iterações seguintes.

## Estado actual (núcleo)

| Módulo | Descrição |
| --- | --- |
| Autenticação | Login local, palavras-passe com bcrypt, perfis Administrador / Pastor / Secretário / Tesoureiro / Leitor |
| Permissões | Permissões por perfil aplicadas no processo principal (não apenas na UI) |
| Estrutura organizacional | Convenção Nacional → Campo Eclesiástico → Superintendência → Igreja Sede → Filiais → Congregações → Pontos de Pregação, com validação da hierarquia |
| Membros | Cadastro completo (dados pessoais, documentos, dados espirituais, cargo ministerial), pesquisa, filtros e paginação |
| Departamentos | 15 departamentos por unidade (Louvor, Jovens, Missões, …) com Director, Vice, Secretário, Tesoureiro e membros |
| Tesouraria e finanças | Contas bancárias e caixa, entradas (dízimos, ofertas, construção, campanhas, missões…) e saídas, aprovação com segregação de funções, saldos, fluxo de caixa e totais por categoria |
| Utilizadores | Criação e activação/desactivação de contas |
| Auditoria | Registo de todas as operações (login, criação, alteração, remoção) |
| Dashboard | Indicadores, crescimento a 12 meses, membros por tipo de unidade, aniversariantes |
| Interface | Tema claro/escuro, menu lateral, pesquisa, layout tipo ERP |

Primeiro acesso: **admin / admin123** (deve ser alterada).

## Arquitectura

```
src/main      processo Electron: SQLite (better-sqlite3), serviços de domínio, canais IPC
src/preload   ponte segura (contextIsolation) que expõe window.api
src/renderer  React + TypeScript (Vite)
src/shared    tipos e regras partilhados entre processos
tests         testes de domínio (vitest, SQLite em memória)
```

Toda a lógica de negócio e as verificações de permissão vivem no processo principal; o renderer só
comunica por IPC tipado, sem acesso a Node.

## Desenvolvimento

```bash
npm install
npm run rebuild    # recompila better-sqlite3 para o Electron (necessário para `npm run dev`)
npm run dev
```

Os testes correm com o binário compilado para Node, por isso execute-os antes de `npm run rebuild`
(ou volte a correr `npm install` depois):

```bash
npm test
npm run lint
npm run typecheck
```

## Instalador Windows

```bash
npm run build:win   # gera dist/*.exe (NSIS, Windows 10/11 x64)
```

## Próximas iterações

Escola dominical, eventos, património, recursos
humanos, biblioteca, comunicação, agenda pastoral, gestão de cultos, sincronização online com
resolução de conflitos, cifra AES-256, 2FA, exportação PDF/Excel e assistente de IA.
