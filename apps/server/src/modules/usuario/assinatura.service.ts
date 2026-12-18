import { and, eq, inArray, ne } from "drizzle-orm"
import type { Context } from "hono"
import { Bancas, type SelectUserSignature, userSignatures, usuariosBancas } from "../../database/schema"
import { type AppResult, err, ok } from "../../result"
import type { AppVariables } from "../../types"
import { getUserById } from "./usuario.service"
import { MAX_SIGNATURE_BYTES } from "./assinatura.schema"

type SignatureMimeType = "image/png" | "image/jpeg"
type ParseSignatureError = { type: "invalid_image" } | { type: "image_too_large" }
type DatabaseError = { type: "database_error"; error: unknown }

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const JPEG_MAGIC = Buffer.from([0xff, 0xd8, 0xff])

/** O tipo vem do conteúdo, nunca do que o cliente declarou. */
const detectMimeType = (bytes: Buffer): SignatureMimeType | null => {
  if (bytes.subarray(0, PNG_MAGIC.length).equals(PNG_MAGIC)) return "image/png"
  if (bytes.subarray(0, JPEG_MAGIC.length).equals(JPEG_MAGIC)) return "image/jpeg"
  return null
}

export const parseSignatureImage = (
  dataUrl: string,
): AppResult<{ mimeType: SignatureMimeType; bytes: Buffer }, ParseSignatureError> => {
  const [, declaredType, base64] = /^data:(image\/(?:png|jpeg));base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl) ?? []
  if (!declaredType || !base64) return err({ type: "invalid_image" })

  const bytes = Buffer.from(base64, "base64")
  if (bytes.length > MAX_SIGNATURE_BYTES) return err({ type: "image_too_large" })

  const mimeType = detectMimeType(bytes)
  if (!mimeType || mimeType !== declaredType) return err({ type: "invalid_image" })

  return ok({ mimeType, bytes })
}

const toSignatureResponse = (signature: Pick<SelectUserSignature, "mimeType" | "imageBase64">) => ({
  imagem: `data:${signature.mimeType};base64,${signature.imageBase64}`,
})

/**
 * As operações `*OwnSignature` agem só sobre a assinatura de quem fez a requisição:
 * o dono vem do `sub` do JWT. A imagem só é devolvida por elas.
 */
const getOwnerId = (c: Context<{ Variables: AppVariables }>) => Number(c.get("jwtPayload").sub)

export const getOwnSignature = async (
  c: Context<{ Variables: AppVariables }>,
): Promise<AppResult<{ imagem: string } | null, DatabaseError>> => {
  try {
    const [signature] = await c
      .get("db")
      .select({ mimeType: userSignatures.mimeType, imageBase64: userSignatures.imageBase64 })
      .from(userSignatures)
      .where(eq(userSignatures.userId, getOwnerId(c)))
      .limit(1)
    return ok(signature ? toSignatureResponse(signature) : null)
  } catch (error) {
    console.error("Error fetching own signature")
    return err({ type: "database_error", error })
  }
}

const saveSignature = async (
  c: Context<{ Variables: AppVariables }>,
  userId: number,
  dataUrl: string,
): Promise<AppResult<Omit<SelectUserSignature, "userId">, ParseSignatureError | DatabaseError>> => {
  const parsed = parseSignatureImage(dataUrl)
  if (!parsed.ok) return parsed

  const signature = {
    mimeType: parsed.data.mimeType,
    imageBase64: parsed.data.bytes.toString("base64"),
    updatedAt: new Date(),
  }
  try {
    await c
      .get("db")
      .insert(userSignatures)
      .values({ userId, ...signature })
      .onConflictDoUpdate({ target: userSignatures.userId, set: signature })
    return ok(signature)
  } catch (error) {
    /* Não logue o erro: a mensagem do driver inclui os parâmetros, ou seja, a imagem. */
    console.error("Error saving signature")
    return err({ type: "database_error", error })
  }
}

export const saveOwnSignature = async (
  c: Context<{ Variables: AppVariables }>,
  dataUrl: string,
): Promise<AppResult<{ imagem: string }, ParseSignatureError | DatabaseError>> => {
  const result = await saveSignature(c, getOwnerId(c), dataUrl)
  return result.ok ? ok(toSignatureResponse(result.data)) : result
}

type SignatureOwnerError = { type: "user_not_found" } | { type: "user_cannot_sign" } | DatabaseError

/** Aluno não assina documentos, nem teria onde ver ou remover uma assinatura enviada por outra pessoa. */
const checkSignatureOwner = async (
  c: Context<{ Variables: AppVariables }>,
  userId: number,
): Promise<AppResult<void, SignatureOwnerError>> => {
  const user = await getUserById(c, userId)
  if (!user.ok) return user
  return user.data.role === "STUDENT" ? err({ type: "user_cannot_sign" }) : ok(undefined)
}

/** Diz ao ADMIN se a pessoa tem assinatura, sem devolver a imagem. */
export const getSignatureStatus = async (
  c: Context<{ Variables: AppVariables }>,
  userId: number,
): Promise<AppResult<{ updatedAt: Date } | null, SignatureOwnerError>> => {
  const owner = await checkSignatureOwner(c, userId)
  if (!owner.ok) return owner
  try {
    const [signature] = await c
      .get("db")
      .select({ updatedAt: userSignatures.updatedAt })
      .from(userSignatures)
      .where(eq(userSignatures.userId, userId))
      .limit(1)
    return ok(signature ?? null)
  } catch (error) {
    console.error("Error fetching signature status")
    return err({ type: "database_error", error })
  }
}

/** Envio pelo ADMIN no lugar da pessoa. Também não devolve a imagem. */
export const saveSignatureForUser = async (
  c: Context<{ Variables: AppVariables }>,
  userId: number,
  dataUrl: string,
): Promise<AppResult<{ updatedAt: Date }, SignatureOwnerError | ParseSignatureError>> => {
  const owner = await checkSignatureOwner(c, userId)
  if (!owner.ok) return owner
  const result = await saveSignature(c, userId, dataUrl)
  return result.ok ? ok({ updatedAt: result.data.updatedAt }) : result
}

export const deleteOwnSignature = async (
  c: Context<{ Variables: AppVariables }>,
): Promise<AppResult<void, DatabaseError>> => {
  try {
    await c.get("db").delete(userSignatures).where(eq(userSignatures.userId, getOwnerId(c)))
    return ok(undefined)
  } catch (error) {
    console.error("Error deleting own signature")
    return err({ type: "database_error", error })
  }
}

type BancaSignaturesError = { type: "banca_not_found" } | { type: "access_denied" } | DatabaseError

/**
 * Assinaturas salvas de todos os membros da banca (exceto o aluno), para o Formulário de Avaliação.
 * Só o orientador da banca e ADMIN: ao salvar a assinatura, a pessoa aceita que eles a insiram.
 */
export const getBancaSignatures = async (
  c: Context<{ Variables: AppVariables }>,
  bancaId: number,
): Promise<AppResult<Array<{ usuarioId: number; imagem: string }>, BancaSignaturesError>> => {
  const db = c.get("db")
  const callerId = getOwnerId(c)
  try {
    const [banca] = await db
      .select({ orientadorId: Bancas.orientadorId })
      .from(Bancas)
      .where(eq(Bancas.id, bancaId))
      .limit(1)
    if (!banca) return err({ type: "banca_not_found" })

    const caller = await getUserById(c, callerId)
    if (!caller.ok) {
      return caller.error.type === "database_error" ? err(caller.error) : err({ type: "access_denied" })
    }
    if (caller.data.role !== "ADMIN" && banca.orientadorId !== callerId) return err({ type: "access_denied" })

    const members = db
      .select({ usuarioId: usuariosBancas.usuarioId })
      .from(usuariosBancas)
      .where(and(eq(usuariosBancas.bancaId, bancaId), ne(usuariosBancas.role, "aluno")))
    const signatures = await db
      .select({ usuarioId: userSignatures.userId, mimeType: userSignatures.mimeType, imageBase64: userSignatures.imageBase64 })
      .from(userSignatures)
      .where(inArray(userSignatures.userId, members))
    return ok(signatures.map(({ usuarioId, ...signature }) => ({ usuarioId, ...toSignatureResponse(signature) })))
  } catch (error) {
    console.error("Error fetching banca signatures")
    return err({ type: "database_error", error })
  }
}
