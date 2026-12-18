import { validator } from "../../lib/validator"
import { Hono } from "hono"
import { match } from "ts-pattern"
import { z } from "zod"
import { AppError } from "../../error"
import type { AppVariables } from "../../types"
import { checkRole } from "../auth/auth.middleware"
import { getBancaSignatures } from "../usuario/assinatura.service"
import { getBancaDocumentInfo, sendCeagDeclarations } from "./documento.service"

const sendCeagDeclarationsSchema = z.object({
  ceapgEmail: z.string().email("Email do CEAG inválido"),
  senderName: z.string().min(1, "Nome do remetente é obrigatório"),
  senderEmail: z.string().email("Email do remetente inválido"),
  message: z.string().min(1, "Mensagem do email é obrigatória"),
})

export const documentoRoutes = new Hono<{ Variables: AppVariables }>()
  .get(
    "/assinaturas/:bancaId",
    checkRole(["TEACHER", "ADMIN"]),
    validator("param", z.object({ bancaId: z.coerce.number().int().positive() })),
    async (c) => {
      const result = await getBancaSignatures(c, c.req.valid("param").bancaId)
      if (!result.ok) {
        throw match(result.error)
          .with({ type: "banca_not_found" }, () => new AppError(404, "Banca não encontrada"))
          .with({ type: "access_denied" }, () => new AppError(403, "Só o orientador da banca ou um administrador insere as assinaturas"))
          .with({ type: "database_error" }, () => new AppError(500, "Erro ao buscar assinaturas"))
          .exhaustive()
      }
      c.header("Cache-Control", "no-store")
      return c.json({ assinaturas: result.data })
    }
  )
  .get(
    "/info/:bancaId",
    checkRole(["TEACHER", "ADMIN"]),
    validator("param", z.object({ bancaId: z.string() })),
    async (c) => {
      const { bancaId } = c.req.valid("param")
      const bancaIdNumber = parseInt(bancaId)

      if (isNaN(bancaIdNumber)) {
        throw new AppError(400, "ID da banca inválido")
      }

      const result = await getBancaDocumentInfo(c, bancaIdNumber)
      return c.json(result)
    }
  )
  .post(
    "/send-ceag-declarations/:bancaId",
    checkRole(["TEACHER", "ADMIN"]),
    validator("param", z.object({ bancaId: z.string() })),
    validator("json", sendCeagDeclarationsSchema),
    async (c) => {
      const { bancaId } = c.req.valid("param")
      const { ceapgEmail, senderName, senderEmail, message } = c.req.valid("json")
      const bancaIdNumber = parseInt(bancaId)

      if (isNaN(bancaIdNumber)) {
        throw new AppError(400, "ID da banca inválido")
      }

      const result = await sendCeagDeclarations(c, bancaIdNumber, {
        ceapgEmail,
        senderName,
        senderEmail,
        message,
      })

      if (!result.ok) {
        throw match(result.error)
          .with({ type: "banca_not_found" }, () => new AppError(404, "Banca não encontrada"))
          .with({ type: "email_error" }, () => new AppError(500, "Erro ao enviar email"))
          .with({ type: "pdf_generation_error" }, () => new AppError(500, "Erro ao gerar documentos PDF"))
          .exhaustive()
      }

      return c.json({ message: "Declarações enviadas com sucesso para o CEAG" })
    }
  )
// PDF generation endpoints removed - moved to frontend
// Frontend will use /info/:bancaId to get data and generate PDFs client-side
