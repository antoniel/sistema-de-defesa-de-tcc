import { Button } from "@/components/ui/button"
import { Loader2, Upload } from "lucide-react"
import { useRef, type ChangeEvent } from "react"

/** Fundo branco também no tema escuro, como no papel. */
export function SignaturePreview({ imagem, alt }: { imagem: string; alt: string }) {
  return (
    <div className="flex h-32 items-center justify-center rounded-md border bg-white p-3">
      <img src={imagem} alt={alt} className="max-h-full max-w-full object-contain" />
    </div>
  )
}

export function SignatureHint() {
  return (
    <p className="text-xs text-muted-foreground">
      PNG ou JPEG. Assine em papel branco e recorte a imagem rente à assinatura.
    </p>
  )
}

interface SignatureUploadButtonProps {
  hasSignature: boolean
  isPending: boolean
  disabled: boolean
  onSelect: (file: File) => void
}

export function SignatureUploadButton({ hasSignature, isPending, disabled, onSelect }: SignatureUploadButtonProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    /* Limpar permite escolher o mesmo arquivo de novo. */
    event.target.value = ""
    if (file) onSelect(file)
  }

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg"
        aria-label="Imagem da assinatura"
        className="hidden"
        onChange={handleFileChange}
      />
      <Button
        type="button"
        variant="outline"
        className="h-11 md:h-9"
        disabled={disabled}
        onClick={() => fileInputRef.current?.click()}
      >
        {isPending ? <Loader2 className="animate-spin" /> : <Upload />}
        {isPending ? "Enviando..." : hasSignature ? "Trocar assinatura" : "Enviar assinatura"}
      </Button>
    </>
  )
}
