import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"

interface AllSignaturesOptionProps {
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  isLoading: boolean
  isError: boolean
  /** Membros que aparecem no formulário e ainda não salvaram a assinatura. */
  missing: string[]
}

/** Para o orientador da banca e o admin: insere a assinatura salva de cada membro na linha dele. */
export function AllSignaturesOption({ checked, onCheckedChange, isLoading, isError, missing }: AllSignaturesOptionProps) {
  if (isLoading) return null

  if (isError) {
    return <p className="mb-3 text-sm text-destructive">Não foi possível carregar as assinaturas dos membros.</p>
  }

  return (
    <div className="mb-3 space-y-1">
      <div className="flex items-center gap-2">
        <Checkbox
          id="inserir-assinaturas-todos"
          checked={checked}
          onCheckedChange={(value) => onCheckedChange(value === true)}
        />
        <Label htmlFor="inserir-assinaturas-todos" className="py-3 md:py-1">
          Inserir a assinatura de todos os membros da banca
        </Label>
      </div>
      {missing.length > 0 && (
        <p className="text-sm text-muted-foreground">Sem assinatura salva: {missing.join(", ")}.</p>
      )}
    </div>
  )
}
