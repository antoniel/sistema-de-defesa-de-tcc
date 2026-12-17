import { z } from "zod"

/**
 * Limite da imagem já decodificada. Em base64 ela cresce um terço (~667 KB), e o corpo
 * inteiro continua abaixo de 1 MB, limite padrão do nginx que fica à frente da API.
 */
export const MAX_SIGNATURE_BYTES = 500 * 1024

/** Folga para o base64 (4/3) e o envelope JSON. */
export const MAX_SIGNATURE_BODY_BYTES = Math.ceil((MAX_SIGNATURE_BYTES * 4) / 3) + 1024

export const SIGNATURE_TOO_LARGE_MESSAGE = "A imagem da assinatura deve ter no máximo 500 KB"
export const SIGNATURE_INVALID_MESSAGE = "Envie a assinatura como imagem PNG ou JPEG"
export const SIGNATURE_STUDENT_MESSAGE = "Alunos não têm assinatura no sistema"

export const saveSignatureSchema = z.object({
  /** Data URL: `data:image/png;base64,...` */
  imagem: z.string().min(1, SIGNATURE_INVALID_MESSAGE),
})
