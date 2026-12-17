import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import { Check, Copy } from "lucide-react"
import { useEffect, useState } from "react"

interface BancaLocalProps {
  local: string | null
}

/** Local da defesa: URLs viram "Link" + botão de copiar; locais físicos aparecem por extenso. */
export function BancaLocal({ local }: BancaLocalProps) {
  const url = local?.trim() ?? ""

  if (!/^https?:\/\/\S+$/i.test(url)) {
    return <span className="lg:whitespace-nowrap">{local}</span>
  }

  return (
    /* A linha da tabela navega para a banca: o clique aqui não pode chegar nela. */
    <span className="inline-flex items-center gap-1 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
      <a href={url} target="_blank" rel="noopener noreferrer" title={url} className="py-3 text-primary underline lg:py-0">
        Link
      </a>
      <CopyLinkButton url={url} />
    </span>
  )
}

function CopyLinkButton({ url }: { url: string }) {
  const { toast } = useToast()
  const [isCopied, setIsCopied] = useState(false)

  useEffect(() => {
    if (!isCopied) return
    const timer = setTimeout(() => setIsCopied(false), 2000)
    return () => clearTimeout(timer)
  }, [isCopied])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setIsCopied(true)
      toast({ title: "Copiado!", description: "Link copiado para a área de transferência." })
    } catch {
      toast({
        title: "Erro ao copiar",
        description: "Não foi possível copiar o link.",
        variant: "destructive",
      })
    }
  }

  return (
    <Button type="button" variant="ghost" size="icon" className="h-11 w-11 lg:h-8 lg:w-8" aria-label="Copiar link" onClick={handleCopy}>
      {isCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
    </Button>
  )
}
