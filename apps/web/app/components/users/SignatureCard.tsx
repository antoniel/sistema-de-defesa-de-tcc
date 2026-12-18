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
import { Trash2 } from "lucide-react"
import { SignatureHint, SignaturePreview, SignatureUploadButton } from "./SignatureUpload"

export function SignatureCard() {
  const signatureQuery = useOwnSignature()
  const saveMutation = useSaveSignature()
  const deleteMutation = useDeleteSignature()

  const isBusy = saveMutation.isPending || deleteMutation.isPending
  const hasSignature = !!signatureQuery.data

  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle>Assinatura (opcional)</CardTitle>
        <CardDescription>
          Você pode inseri-la no Formulário de Avaliação das bancas em que é avaliador. O orientador das bancas
          de que você participa e os administradores também podem inseri-la. Um administrador pode enviá-la ou
          trocá-la por você.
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
              <SignaturePreview imagem={signatureQuery.data.imagem} alt="Sua assinatura salva" />
            ) : (
              <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
                Nenhuma assinatura salva.
              </p>
            )}

            <SignatureHint />

            <div className="flex flex-wrap gap-2">
              <SignatureUploadButton
                hasSignature={hasSignature}
                isPending={saveMutation.isPending}
                disabled={isBusy}
                onSelect={(file) => saveMutation.mutate(file)}
              />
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
