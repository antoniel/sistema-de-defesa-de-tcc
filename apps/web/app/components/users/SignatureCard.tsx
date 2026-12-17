import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { useDeleteSignature, useOwnSignature, useSaveSignature } from "@/hooks"
import { Loader2, Trash2, Upload } from "lucide-react"
import { useRef, type ChangeEvent } from "react"

export function SignatureCard() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const signatureQuery = useOwnSignature()
  const saveMutation = useSaveSignature()
  const deleteMutation = useDeleteSignature()

  const isBusy = saveMutation.isPending || deleteMutation.isPending
  const hasSignature = !!signatureQuery.data

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    /* Limpar permite escolher o mesmo arquivo de novo. */
    event.target.value = ""
    if (file) saveMutation.mutate(file)
  }

  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle>Assinatura (opcional)</CardTitle>
        <CardDescription>
          Você pode inseri-la no Formulário de Avaliação das bancas em que é avaliador. Só você vê e usa esta imagem.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {signatureQuery.isLoading ? (
          <Skeleton className="h-32 w-full" />
        ) : signatureQuery.isError ? (
          <div role="alert" className="space-y-2 text-sm text-destructive">
            <p>Não foi possível carregar sua assinatura.</p>
            <Button variant="outline" className="h-11 md:h-9" onClick={() => signatureQuery.refetch()}>
              Tentar novamente
            </Button>
          </div>
        ) : (
          <>
            {signatureQuery.data ? (
              /* Fundo branco também no tema escuro, como no papel. */
              <div className="flex h-32 items-center justify-center rounded-md border bg-white p-3">
                <img
                  src={signatureQuery.data.imagem}
                  alt="Sua assinatura salva"
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            ) : (
              <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
                Nenhuma assinatura salva.
              </p>
            )}

            <p className="text-xs text-muted-foreground">
              PNG ou JPEG. Assine em papel branco e recorte a imagem rente à assinatura.
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg"
              aria-label="Imagem da assinatura"
              className="hidden"
              onChange={handleFileChange}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-11 md:h-9"
                disabled={isBusy}
                onClick={() => fileInputRef.current?.click()}
              >
                {saveMutation.isPending ? <Loader2 className="animate-spin" /> : <Upload />}
                {saveMutation.isPending ? "Enviando..." : hasSignature ? "Trocar assinatura" : "Enviar assinatura"}
              </Button>
              {hasSignature && <DeleteSignatureButton isBusy={isBusy} onConfirm={() => deleteMutation.mutate()} />}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}

function DeleteSignatureButton({ isBusy, onConfirm }: { isBusy: boolean; onConfirm: () => void }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="ghost" className="h-11 text-destructive md:h-9" disabled={isBusy}>
          <Trash2 />
          Remover
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="w-[calc(100%-2rem)] rounded-lg">
        <AlertDialogHeader>
          <AlertDialogTitle>Remover assinatura</AlertDialogTitle>
          <AlertDialogDescription>
            A imagem será apagada do sistema. Documentos já baixados não mudam.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>Remover assinatura</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
