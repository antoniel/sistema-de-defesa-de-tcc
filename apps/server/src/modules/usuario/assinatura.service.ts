import { eq } from "drizzle-orm"
import type { Context } from "hono"
import { type SelectUserSignature, userSignatures } from "../../database/schema"
import { type AppResult, err, ok } from "../../result"
import type { AppVariables } from "../../types"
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
 * As três operações agem só sobre a assinatura de quem fez a requisição.
 * O dono vem do `sub` do JWT: não há parâmetro de id, nem para ADMIN.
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

export const saveOwnSignature = async (
  c: Context<{ Variables: AppVariables }>,
  dataUrl: string,
): Promise<AppResult<{ imagem: string }, ParseSignatureError | DatabaseError>> => {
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
      .values({ userId: getOwnerId(c), ...signature })
      .onConflictDoUpdate({ target: userSignatures.userId, set: signature })
    return ok(toSignatureResponse(signature))
  } catch (error) {
    /* Não logue o erro: a mensagem do driver inclui os parâmetros, ou seja, a imagem. */
    console.error("Error saving own signature")
    return err({ type: "database_error", error })
  }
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
