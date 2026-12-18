/**
 * "Inserir a assinatura de todos os membros da banca".
 *
 * Especificação: o orientador da banca e ADMIN recebem as assinaturas salvas dos membros
 * da banca (exceto o aluno). Ninguém mais recebe, e nenhuma assinatura de fora da banca vem junto.
 */
import { E2E_ACCOUNTS, E2E_BANCAS, E2E_PASSWORD } from "@tcc/tests"
import { beforeAll, beforeEach, describe, expect, it } from "vitest"
import { userSignatures } from "../../database/schema"
import { buildSecurityApp, jsonRequest, loginAs, type SecurityTestContext } from "./app"

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const png = (content: string) => `data:image/png;base64,${Buffer.concat([PNG_MAGIC, Buffer.from(content)]).toString("base64")}`

/* Banca 1: `teacher` orienta e `teacher2` avalia. `teacher3` não participa. */
const BANCA = E2E_BANCAS.upcomingPublic.id
const PATH = `/documentos/assinaturas/${BANCA}`

describe("segurança: assinaturas de todos os membros da banca", () => {
  let ctx: SecurityTestContext
  const tokens: Record<"admin" | "teacher" | "teacher2" | "teacher3" | "busyStudent", string> = {} as never

  const call = (token: string | undefined, path = PATH) =>
    jsonRequest({ app: ctx.app, path }, "GET", undefined, token)
  const save = (token: string, conteudo: string) =>
    jsonRequest({ app: ctx.app, path: "/usuario/me/assinatura" }, "PUT", { imagem: png(conteudo) }, token)

  beforeAll(async () => {
    ctx = await buildSecurityApp()
    for (const conta of ["admin", "teacher", "teacher2", "teacher3", "busyStudent"]) {
      const key = conta as keyof typeof tokens
      tokens[key] = await loginAs(ctx, { email: E2E_ACCOUNTS[key].email, password: E2E_PASSWORD })
    }
  })

  beforeEach(async () => {
    await ctx.db.delete(userSignatures)
    await save(tokens.teacher, "do orientador")
    await save(tokens.teacher2, "do avaliador")
    await save(tokens.teacher3, "de fora da banca")
  })

  it("o orientador e o admin recebem as assinaturas dos membros, e só deles", async () => {
    for (const token of [tokens.teacher, tokens.admin]) {
      const res = await call(token)
      expect(res.status).toBe(200)
      expect(res.headers.get("cache-control")).toBe("no-store")
      const { assinaturas } = (await res.json()) as { assinaturas: Array<{ usuarioId: number; imagem: string }> }
      expect(assinaturas.sort((a, b) => a.usuarioId - b.usuarioId)).toEqual([
        { usuarioId: E2E_ACCOUNTS.teacher.id, imagem: png("do orientador") },
        { usuarioId: E2E_ACCOUNTS.teacher2.id, imagem: png("do avaliador") },
      ])
    }
  })

  it("membro sem assinatura simplesmente não aparece", async () => {
    await jsonRequest({ app: ctx.app, path: "/usuario/me/assinatura" }, "DELETE", undefined, tokens.teacher2)
    const { assinaturas } = (await (await call(tokens.teacher)).json()) as { assinaturas: Array<{ usuarioId: number }> }
    expect(assinaturas.map((a) => a.usuarioId)).toEqual([E2E_ACCOUNTS.teacher.id])
  })

  it("avaliador, professor de fora, aluno e visitante não recebem", async () => {
    expect((await call(undefined)).status).toBe(401)
    for (const token of [tokens.teacher2, tokens.teacher3]) {
      const res = await call(token)
      expect(res.status).toBe(403)
      expect(await res.text()).not.toContain(png("do orientador").split(",")[1])
    }
    expect((await call(tokens.busyStudent)).status).toBe(403)
  })

  it("o orientador de uma banca não recebe as de outra", async () => {
    /* `teacher2` orienta a banca 2, mas na banca 1 é só avaliador. */
    expect((await call(tokens.teacher2, `/documentos/assinaturas/${E2E_BANCAS.pastPublic.id}`)).status).toBe(200)
    expect((await call(tokens.teacher2)).status).toBe(403)
  })

  it("banca inexistente ou id inválido", async () => {
    expect((await call(tokens.admin, "/documentos/assinaturas/999999")).status).toBe(404)
    expect((await call(tokens.admin, "/documentos/assinaturas/abc")).status).toBe(400)
  })
})
