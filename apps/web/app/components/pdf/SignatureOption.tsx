import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { useOwnSignature } from "@/hooks"
import { Link } from "react-router"

interface SignatureOptionProps {
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}

/** Mostre só para quem é avaliador da banca: a assinatura entra na linha da própria pessoa. */
export function SignatureOption({ checked, onCheckedChange }: SignatureOptionProps) {
  const { data: signature, isLoading, isError } = useOwnSignature()

  if (isLoading) return null

  if (isError) {
    return <p className="mb-3 text-sm text-destructive">Não foi possível carregar sua assinatura salva.</p>
  }

  if (!signature) {
    return (
      <p className="mb-3 text-sm text-muted-foreground">
        Para inserir sua assinatura,{" "}
        <Link to="/profile" className="underline underline-offset-4">
          salve uma imagem no seu perfil
        </Link>
        .
      </p>
    )
  }

  return (
    <div className="mb-3 flex items-center gap-2">
      <Checkbox
        id="inserir-assinatura"
        checked={checked}
        onCheckedChange={(value) => onCheckedChange(value === true)}
      />
      <Label htmlFor="inserir-assinatura" className="py-3 md:py-1">
        Inserir minha assinatura salva
      </Label>
    </div>
  )
}
