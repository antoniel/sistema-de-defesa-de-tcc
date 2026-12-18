# Assinatura no Formulário de Avaliação

Professores e administradores salvam a imagem da própria assinatura no perfil e escolhem inseri-la no Formulário de Avaliação das bancas em que são avaliadores.

## Sub-features

- `assinatura-perfil` envia, mostra, troca e remove a imagem no perfil.
- `assinatura-pdf` insere a imagem na linha da própria pessoa, no preview e no download.
- `assinatura-admin` permite ao admin enviar ou trocar a imagem de outra pessoa (exceto alunos), sem ver a que está salva.
- `assinatura-todos` permite ao orientador da banca e ao admin inserir a de todos os membros que a salvaram.
- `assinatura-privada` impede qualquer outro acesso à imagem de outra pessoa.

## How to get to it (user POV)

- `/profile`, aba "Meu Perfil", card "Assinatura (opcional)".
- `/admin/users/:id`, card "Assinatura", como admin.
- `/banca/:id/documentos`, card "Formulário de Avaliação", opção "Inserir minha assinatura salva" (avaliador) ou "Inserir a assinatura de todos os membros da banca" (orientador e admin).

## Driving it with Playwright

Preconditions:

- Stack isolada do [procedimento](../procedure.md) no ar.
- Banca com a pessoa como orientadora ou avaliadora. Use uma assinatura fictícia.

- **Enviar.** Escolha um PNG ou JPEG no campo "Imagem da assinatura". A imagem aparece e continua após recarregar.
- **Sem a opção.** Baixe o formulário com a opção desmarcada. A coluna Assinatura fica vazia.
- **Com a opção.** Marque a opção e baixe de novo. A imagem aparece só na linha da pessoa e o layout não se move.
- **Remover.** Use "Remover" e confirme. A página de documentos passa a mostrar o link para o perfil.
- **Privacidade.** Rode `09-own-signature-only.test.ts` e `10-banca-signatures.test.ts`, em `apps/server/src/tests/security/`.

## Gotchas

- Olhe a página renderizada (`qlmanage -t -s 1600` no macOS): contar imagens no PDF não prova a linha certa.
- O console mostra o aviso `Buffer is not defined`, do `@react-pdf/layout`. A imagem já foi carregada nesse ponto.
- "Assinatura salva" também casa com "Nenhuma assinatura salva.": espere pela imagem, não pelo texto.
