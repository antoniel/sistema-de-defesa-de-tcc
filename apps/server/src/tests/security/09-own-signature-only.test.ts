/**
 * Assinatura da pessoa: dado sensível.
 *
 * Especificação: cada pessoa grava, lê e remove a própria assinatura.
 * ADMIN também grava a de outra pessoa, mas não a lê de volta nem a remove.
 * Fora de `/documentos/assinaturas/:bancaId` (ver 10-banca-signatures), nenhuma rota
 * devolve a imagem a outra pessoa.
 * O servidor valida tipo (pelo conteúdo) e tamanho.
 */
import { E2E_ACCOUNTS, E2E_BANCAS, E2E_PASSWORD } from "@tcc/tests"
import { eq } from "drizzle-orm"
import { beforeAll, beforeEach, describe, expect, it } from "vitest"
import { userSignatures } from "../../database/schema"
import { MAX_SIGNATURE_BYTES } from "../../modules/usuario/assinatura.schema"
import { buildSecurityApp, jsonRequest, loginAs, type SecurityTestContext } from "./app"

const PATH = "/usuario/me/assinatura"
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const JPEG_MAGIC = Buffer.from([0xff, 0xd8, 0xff, 0xe0])

const image = (magic: Buffer, mimeType: string, content: string | Buffer) =>
  `data:${mimeType};base64,${Buffer.concat([magic, typeof content === "string" ? Buffer.from(content) : content]).toString("base64")}`
const png = (content: string | Buffer) => image(PNG_MAGIC, "image/png", content)

describe("segurança: cada pessoa só acessa a própria assinatura", () => {
  let ctx: SecurityTestContext
  let teacher: string
  let teacher2: string
  let admin: string
  let student: string

  const call = (method: "GET" | "PUT" | "DELETE", token?: string, body?: unknown, path = PATH) =>
    jsonRequest({ app: ctx.app, path }, method, body, token)
  const read = async (token: string) => ((await (await call("GET", token)).json()) as { assinatura: unknown }).assinatura

  beforeAll(async () => {
    ctx = await buildSecurityApp()
    const login = (email: string) => loginAs(ctx, { email, password: E2E_PASSWORD })
    teacher = await login(E2E_ACCOUNTS.teacher.email)
    teacher2 = await login(E2E_ACCOUNTS.teacher2.email)
    admin = await login(E2E_ACCOUNTS.admin.email)
    student = await login(E2E_ACCOUNTS.freeStudent.email)
  })

  beforeEach(async () => {
    await ctx.db.delete(userSignatures)
  })

  it("grava, lê, troca e remove a própria assinatura", async () => {
    expect(await read(teacher)).toBeNull()

    expect((await call("PUT", teacher, { imagem: png("primeira") })).status).toBe(200)
    expect(await read(teacher)).toEqual({ imagem: png("primeira") })

    const jpeg = image(JPEG_MAGIC, "image/jpeg", "segunda")
    expect((await call("PUT", teacher, { imagem: jpeg })).status).toBe(200)
    expect(await read(teacher)).toEqual({ imagem: jpeg })

    expect((await call("DELETE", teacher)).status).toBe(200)
    expect(await read(teacher)).toBeNull()
  })

  it("impede o cache da imagem", async () => {
    await call("PUT", teacher, { imagem: png("x") })
    expect((await call("GET", teacher)).headers.get("cache-control")).toBe("no-store")
  })

  it("admin e outro avaliador da mesma banca só alcançam a própria assinatura", async () => {
    await call("PUT", teacher, { imagem: png("do teacher") })

    for (const outro of [admin, teacher2]) {
      expect(await read(outro)).toBeNull()
      await call("PUT", outro, { imagem: png("de outra pessoa") })
      await call("DELETE", outro)
      expect(await read(teacher)).toEqual({ imagem: png("do teacher") })
    }
  })

  it("ignora ids enviados na requisição", async () => {
    const userId = E2E_ACCOUNTS.teacher.id
    await call("PUT", admin, { imagem: png("do admin"), userId, usuarioId: userId, id: userId }, `${PATH}?userId=${userId}`)

    expect(await read(teacher)).toBeNull()
    expect(await read(admin)).toEqual({ imagem: png("do admin") })
  })

  it("admin envia e troca a assinatura de outra pessoa, sem receber a imagem", async () => {
    const path = `/usuario/${E2E_ACCOUNTS.teacher.id}/assinatura`
    expect(await (await call("GET", admin, undefined, path)).json()).toEqual({ assinatura: null })

    for (const conteudo of ["enviada pelo admin", "trocada pelo admin"]) {
      const res = await call("PUT", admin, { imagem: png(conteudo) }, path)
      expect(res.status).toBe(200)
      expect(await res.json()).toEqual({ assinatura: { updatedAt: expect.any(String) } })
      expect(await read(teacher)).toEqual({ imagem: png(conteudo) })
    }

    expect(await (await call("GET", admin, undefined, path)).json()).toEqual({
      assinatura: { updatedAt: expect.any(String) },
    })
    expect(await read(admin)).toBeNull()
    expect(await read(teacher2)).toBeNull()
    expect((await call("DELETE", admin, undefined, path)).status).toBe(404)
    expect(await read(teacher)).toEqual({ imagem: png("trocada pelo admin") })
  })

  it("só admin usa a rota da assinatura de outra pessoa", async () => {
    await call("PUT", teacher, { imagem: png("do teacher") })
    const path = `/usuario/${E2E_ACCOUNTS.teacher.id}/assinatura`
    for (const method of ["GET", "PUT"] as const) {
      const body = method === "PUT" ? { imagem: png("invasora") } : undefined
      expect((await call(method, undefined, body, path)).status).toBe(401)
      for (const token of [teacher, teacher2, student]) {
        expect((await call(method, token, body, path)).status).toBe(403)
      }
    }
    expect(await read(teacher)).toEqual({ imagem: png("do teacher") })
  })

  it("o envio pelo admin valida imagem, tamanho e destinatário", async () => {
    const enviar = async (userId: number | string, imagem: string) =>
      (await call("PUT", admin, { imagem }, `/usuario/${userId}/assinatura`)).status
    const { id } = E2E_ACCOUNTS.teacher

    expect(await enviar(id, "texto")).toBe(400)
    expect(await enviar(id, image(JPEG_MAGIC, "image/png", "tipo trocado"))).toBe(400)
    expect(await enviar(id, png(Buffer.alloc(MAX_SIGNATURE_BYTES)))).toBe(413)
    expect(await enviar(id, png(Buffer.alloc(5 * 1024 * 1024)))).toBe(413)
    expect(await enviar("abc", png("x"))).toBe(400)
    expect(await enviar(999_999, png("x"))).toBe(404)
    expect(await enviar(E2E_ACCOUNTS.freeStudent.id, png("x"))).toBe(400)
    expect(await ctx.db.select().from(userSignatures)).toEqual([])
  })

  it("não aparece em nenhuma resposta sobre usuários ou bancas", async () => {
    const segredo = png("assinatura-secreta-do-teacher")
    await call("PUT", teacher, { imagem: segredo })
    const base64 = segredo.split(",")[1]

    const { id, email } = E2E_ACCOUNTS.teacher
    const bancaId = E2E_BANCAS.upcomingPublic.id
    const paths = [
      "/usuario/all",
      "/usuario/teachers",
      `/usuario/${id}`,
      `/usuario/${id}/assinatura`,
      `/usuario/${id}/bancas`,
      `/usuario/${id}/associations`,
      "/banca",
      `/banca/${bancaId}`,
      `/documentos/info/${bancaId}`,
      "/cursos",
    ]
    for (const path of paths) {
      const res = await call("GET", admin, undefined, path)
      expect(res.status, path).toBe(200)
      const body = await res.text()
      expect(body, path).not.toContain(base64)
      expect(body, path).not.toContain("imageBase64")
    }

    const login = await jsonRequest({ app: ctx.app, path: "/auth/login" }, "POST", { email, password: E2E_PASSWORD })
    expect(await login.text()).not.toContain(base64)
  })

  it("exige login e nega acesso a alunos", async () => {
    for (const method of ["GET", "PUT", "DELETE"] as const) {
      const body = method === "PUT" ? { imagem: png("x") } : undefined
      expect((await call(method, undefined, body)).status).toBe(401)
      expect((await call(method, student, body)).status).toBe(403)
    }
  })

  it("recusa conteúdo que não é PNG nem JPEG, mesmo com tipo declarado", async () => {
    const svg = Buffer.from("<svg onload=alert(1)>").toString("base64")
    const invalidos = [
      "",
      "texto",
      "https://example.com/a.png",
      `data:image/svg+xml;base64,${svg}`,
      `data:image/png;base64,${svg}`,
      `data:text/html;base64,${png("x").split(",")[1]}`,
      image(JPEG_MAGIC, "image/png", "tipo trocado"),
      `${png("x")}"><script>`,
    ]
    for (const imagem of invalidos) {
      expect((await call("PUT", teacher, { imagem })).status, imagem).toBe(400)
    }
    expect(await read(teacher)).toBeNull()
  })

  it("aceita até 500 KB e recusa acima disso", async () => {
    const noLimite = png(Buffer.alloc(MAX_SIGNATURE_BYTES - PNG_MAGIC.length))
    expect((await call("PUT", teacher, { imagem: noLimite })).status).toBe(200)

    for (const bytes of [MAX_SIGNATURE_BYTES + 1, 5 * 1024 * 1024]) {
      const res = await call("PUT", teacher, { imagem: png(Buffer.alloc(bytes - PNG_MAGIC.length)) })
      expect(res.status).toBe(413)
      expect(await res.json()).toEqual({ message: "A imagem da assinatura deve ter no máximo 500 KB" })
    }
    expect(await read(teacher)).toEqual({ imagem: noLimite })
  })

  it("apaga a assinatura junto com a conta", async () => {
    const userId = E2E_ACCOUNTS.teacher3.id
    const token = await loginAs(ctx, { email: E2E_ACCOUNTS.teacher3.email, password: E2E_PASSWORD })
    await call("PUT", token, { imagem: png("x") })

    expect((await call("DELETE", admin, undefined, `/usuario/${userId}`)).status).toBe(204)
    expect(await ctx.db.select().from(userSignatures).where(eq(userSignatures.userId, userId))).toEqual([])
  })
})
