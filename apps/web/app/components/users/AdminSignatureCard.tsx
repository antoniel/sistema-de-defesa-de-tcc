import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { useSaveSignatureForUser, useSignatureStatus } from "@/hooks"
import { SignatureHint, SignaturePreview, SignatureUploadButton } from "./SignatureUpload"

/** O admin envia a assinatura no lugar da pessoa. A imagem já salva não aparece nesta tela. */
export function AdminSignatureCard({ userId }: { userId: number }) {
  const statusQuery = useSignatureStatus(userId)
  const saveMutation = useSaveSignatureForUser(userId)
  const signature = statusQuery.data

  return (
    <Card>
      <CardHeader>
        <CardTitle>Assinatura</CardTitle>
        <CardDescription>
          Você pode enviar a imagem no lugar desta pessoa. Ela, os administradores e o orientador das bancas de que
          ela participa podem inseri-la no Formulário de Avaliação.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {statusQuery.isLoading ? (
          <Skeleton className="h-9 w-full" />
        ) : statusQuery.isError ? (
          <div role="alert" className="space-y-2 text-sm text-destructive">
            <p>Não foi possível consultar a assinatura.</p>
            <Button variant="outline" className="h-11 md:h-9" onClick={() => statusQuery.refetch()}>
              Tentar novamente
            </Button>
          </div>
        ) : (
          <>
            <p className="text-sm">
              {signature
                ? `Assinatura salva em ${new Date(signature.updatedAt).toLocaleDateString("pt-BR")}. Um novo envio substitui a atual.`
                : "Esta pessoa ainda não tem assinatura."}
            </p>
            {saveMutation.data && <SignaturePreview imagem={saveMutation.data.imagem} alt="Assinatura enviada agora" />}
            <SignatureHint />
            <SignatureUploadButton
              hasSignature={!!signature}
              isPending={saveMutation.isPending}
              disabled={saveMutation.isPending}
              onSelect={(file) => saveMutation.mutate(file)}
            />
          </>
        )}
      </CardContent>
    </Card>
  )
}
