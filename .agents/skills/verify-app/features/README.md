# Feature map — SISDEF (UFBA)

Índice inicial. Formato e convenções: [../references/feature-map.md](../references/feature-map.md).
Procedimento compartilhado de execução: [../procedure.md](../procedure.md).

- **Estado compartilhado de partida:** stack isolada do E2E (API 9100 / web 5273,
  PGlite + seed) conforme procedure.md.
- **Convenções de seletores:** preferir labels/roles visíveis; specs E2E em
  `apps/web/tests/` mostram os handles estáveis existentes.
- **Evidência:** diretório de tarefa fora do tracking; `check` do helper obrigatório
  antes de compartilhar (inclusive screenshots).
- **Reporte por ID de sub-feature** (`<feature>-<sub>`) nos relatórios.

## Features

- [Assinatura no Formulário de Avaliação](assinatura.md): `/profile` e `/banca/:id/documentos`.

Crie `features/<feature>.md` no primeiro trabalho de verificação de outra feature
(formato: `references/feature-map.md`) e liste-a aqui.
