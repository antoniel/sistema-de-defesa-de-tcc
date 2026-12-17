import { Hono } from "hono"
import { bodyLimit } from "hono/body-limit"
import { match } from "ts-pattern"
import { AppError } from "../../error"
import { validator } from "../../lib/validator"
import type { AppVariables } from "../../types"
import { checkRole } from "../auth/auth.middleware"
import * as schema from "./assinatura.schema"
import * as service from "./assinatura.service"
import { idParamSchema } from "./usuario.schema"

const signatureBodyLimit = bodyLimit({
  maxSize: schema.MAX_SIGNATURE_BODY_BYTES,
  onError: () => {
    throw new AppError(413, schema.SIGNATURE_TOO_LARGE_MESSAGE)
  },
})

/**
 * Assinatura da própria pessoa, montada em `/usuario/me/assinatura`.
 * Restrita a quem participa de bancas como avaliador e gera documentos.
 */
export const assinaturaRoutes = new Hono<{ Variables: AppVariables }>()
  .get("/", checkRole(["TEACHER", "ADMIN"]), async (c) => {
    const result = await service.getOwnSignature(c)
    if (!result.ok) {
      throw match(result.error)
        .with({ type: "database_error" }, () => new AppError(500, "Erro ao buscar assinatura"))
        .exhaustive()
    }
    c.header("Cache-Control", "no-store")
    return c.json({ assinatura: result.data })
  })
  .put(
    "/",
    checkRole(["TEACHER", "ADMIN"]),
    signatureBodyLimit,
    validator("json", schema.saveSignatureSchema),
    async (c) => {
      const result = await service.saveOwnSignature(c, c.req.valid("json").imagem)
      if (!result.ok) {
        throw match(result.error)
          .with({ type: "invalid_image" }, () => new AppError(400, schema.SIGNATURE_INVALID_MESSAGE))
          .with({ type: "image_too_large" }, () => new AppError(413, schema.SIGNATURE_TOO_LARGE_MESSAGE))
          .with({ type: "database_error" }, () => new AppError(500, "Erro ao salvar assinatura"))
          .exhaustive()
      }
      c.header("Cache-Control", "no-store")
      return c.json({ assinatura: result.data })
    },
  )
  .delete("/", checkRole(["TEACHER", "ADMIN"]), async (c) => {
    const result = await service.deleteOwnSignature(c)
    if (!result.ok) {
      throw match(result.error)
        .with({ type: "database_error" }, () => new AppError(500, "Erro ao remover assinatura"))
        .exhaustive()
    }
    return c.json({ assinatura: null })
  })

/**
 * Assinatura de outra pessoa, montada em `/usuario/:id/assinatura`. Só ADMIN.
 * Envia ou troca a imagem e informa se ela existe; a imagem nunca é devolvida aqui.
 */
export const assinaturaAdminRoutes = new Hono<{ Variables: AppVariables }>()
  .get("/:id/assinatura", checkRole(["ADMIN"]), validator("param", idParamSchema.shape.param), async (c) => {
    const result = await service.getSignatureStatus(c, c.req.valid("param").id)
    if (!result.ok) {
      throw match(result.error)
        .with({ type: "user_not_found" }, () => new AppError(404, "Usuário não encontrado"))
        .with({ type: "user_cannot_sign" }, () => new AppError(400, schema.SIGNATURE_STUDENT_MESSAGE))
        .with({ type: "database_error" }, () => new AppError(500, "Erro ao buscar assinatura"))
        .exhaustive()
    }
    return c.json({ assinatura: result.data })
  })
  .put(
    "/:id/assinatura",
    checkRole(["ADMIN"]),
    signatureBodyLimit,
    validator("param", idParamSchema.shape.param),
    validator("json", schema.saveSignatureSchema),
    async (c) => {
      const result = await service.saveSignatureForUser(c, c.req.valid("param").id, c.req.valid("json").imagem)
      if (!result.ok) {
        throw match(result.error)
          .with({ type: "user_not_found" }, () => new AppError(404, "Usuário não encontrado"))
          .with({ type: "user_cannot_sign" }, () => new AppError(400, schema.SIGNATURE_STUDENT_MESSAGE))
          .with({ type: "invalid_image" }, () => new AppError(400, schema.SIGNATURE_INVALID_MESSAGE))
          .with({ type: "image_too_large" }, () => new AppError(413, schema.SIGNATURE_TOO_LARGE_MESSAGE))
          .with({ type: "database_error" }, () => new AppError(500, "Erro ao salvar assinatura"))
          .exhaustive()
      }
      return c.json({ assinatura: result.data })
    },
  )
