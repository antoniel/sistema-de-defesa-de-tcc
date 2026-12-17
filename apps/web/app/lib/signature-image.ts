/** Mesmo limite do servidor (`assinatura.schema.ts`). */
const MAX_SIGNATURE_BYTES = 500 * 1024
const MAX_WIDTH = 1000
const MAX_HEIGHT = 500

const loadImage = async (file: File) => {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    return image
  } catch {
    throw new Error("Não foi possível ler a imagem. Use um arquivo PNG ou JPEG.")
  } finally {
    URL.revokeObjectURL(url)
  }
}

const decodedSize = (dataUrl: string) => ((dataUrl.length - dataUrl.indexOf(",") - 1) * 3) / 4

/**
 * Prepara a imagem escolhida para envio. Redesenhar no canvas reduz fotos de celular
 * (vários MB), aplica a rotação do EXIF e descarta metadados como a localização.
 */
export async function prepareSignatureImage(file: File): Promise<string> {
  const image = await loadImage(file)
  const scale = Math.min(1, MAX_WIDTH / image.naturalWidth, MAX_HEIGHT / image.naturalHeight)

  const canvas = document.createElement("canvas")
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
  const context = canvas.getContext("2d")
  if (!context) throw new Error("Não foi possível processar a imagem neste navegador.")
  context.drawImage(image, 0, 0, canvas.width, canvas.height)

  /* PNG preserva o fundo transparente. Fotos e PNGs pesados viram JPEG. */
  if (file.type !== "image/jpeg") {
    const png = canvas.toDataURL("image/png")
    if (decodedSize(png) <= MAX_SIGNATURE_BYTES) return png
  }

  /* JPEG não tem transparência: sem isto, o fundo ficaria preto. */
  context.globalCompositeOperation = "destination-over"
  context.fillStyle = "#ffffff"
  context.fillRect(0, 0, canvas.width, canvas.height)
  return canvas.toDataURL("image/jpeg", 0.85)
}
