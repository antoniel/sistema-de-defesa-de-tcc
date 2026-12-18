import { prepareSignatureImage } from "@/lib/signature-image"
import { rpcReturn } from "@/lib/utils"
import apiClient from "@/services/apiClient"
import { useUser } from "@/services/useUser"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useToast } from "./use-toast"

/* O id na chave impede que outra conta, no mesmo navegador, receba a imagem do cache. */
const ownSignatureKey = (userId: number | undefined) => ["own-signature", userId]

/** Assinatura salva da própria pessoa. A API não devolve a de mais ninguém. */
export const useOwnSignature = ({ enabled = true }: { enabled?: boolean } = {}) => {
  const { data: user } = useUser()
  return useQuery({
    queryKey: ownSignatureKey(user?.id),
    queryFn: async () => {
      const response = await apiClient.usuario.me.assinatura.$get()
      return (await rpcReturn(response)).assinatura
    },
    enabled: enabled && !!user,
    /* Dado sensível: sai da memória quando nenhuma tela o usa. */
    gcTime: 0,
  })
}

export const useSaveSignature = () => {
  const { data: user } = useUser()
  const queryClient = useQueryClient()
  const { toast } = useToast()

  return useMutation({
    mutationFn: async (file: File) => {
      const imagem = await prepareSignatureImage(file)
      const response = await apiClient.usuario.me.assinatura.$put({ json: { imagem } })
      return (await rpcReturn(response)).assinatura
    },
    onSuccess: (assinatura) => {
      queryClient.setQueryData(ownSignatureKey(user?.id), assinatura)
      toast({ title: "Assinatura salva", description: "Você já pode inseri-la no Formulário de Avaliação." })
    },
    onError: (error) => {
      toast({ title: "Erro ao salvar assinatura", description: error.message, variant: "destructive" })
    },
  })
}

/** Para o admin: diz se a pessoa tem assinatura. A API não devolve a imagem. */
export const useSignatureStatus = (userId: number) => {
  return useQuery({
    queryKey: ["signature-status", userId],
    queryFn: async () => {
      const response = await apiClient.usuario[":id"].assinatura.$get({ param: { id: String(userId) } })
      return (await rpcReturn(response)).assinatura
    },
  })
}

/** Envio pelo admin no lugar da pessoa. Devolve a imagem enviada só para conferência na tela. */
export const useSaveSignatureForUser = (userId: number) => {
  const queryClient = useQueryClient()
  const { toast } = useToast()

  return useMutation({
    mutationFn: async (file: File) => {
      const imagem = await prepareSignatureImage(file)
      const response = await apiClient.usuario[":id"].assinatura.$put({
        param: { id: String(userId) },
        json: { imagem },
      })
      return { imagem, status: (await rpcReturn(response)).assinatura }
    },
    onSuccess: ({ status }) => {
      queryClient.setQueryData(["signature-status", userId], status)
      toast({ title: "Assinatura salva", description: "A pessoa já pode inseri-la no Formulário de Avaliação." })
    },
    onError: (error) => {
      toast({ title: "Erro ao salvar assinatura", description: error.message, variant: "destructive" })
    },
    gcTime: 0,
  })
}

export const useDeleteSignature = () => {
  const { data: user } = useUser()
  const queryClient = useQueryClient()
  const { toast } = useToast()

  return useMutation({
    mutationFn: async () => {
      const response = await apiClient.usuario.me.assinatura.$delete()
      return (await rpcReturn(response)).assinatura
    },
    onSuccess: () => {
      queryClient.setQueryData(ownSignatureKey(user?.id), null)
      toast({ title: "Assinatura removida" })
    },
    onError: (error) => {
      toast({ title: "Erro ao remover assinatura", description: error.message, variant: "destructive" })
    },
  })
}

/** Para o orientador da banca e o admin: assinaturas salvas de todos os membros. */
export const useBancaSignatures = (bancaId: number, { enabled }: { enabled: boolean }) => {
  const { data: user } = useUser()
  return useQuery({
    /* O id na chave impede que outra conta, no mesmo navegador, receba as imagens do cache. */
    queryKey: ["banca-signatures", bancaId, user?.id],
    queryFn: async () => {
      const response = await apiClient.documentos.assinaturas[":bancaId"].$get({
        param: { bancaId: String(bancaId) },
      })
      return (await rpcReturn(response)).assinaturas
    },
    enabled: enabled && !!user,
    /* Dado sensível: sai da memória quando nenhuma tela o usa. */
    gcTime: 0,
  })
}
