import type { Page } from "@playwright/test"
import { readFile } from "node:fs/promises"
import { expect, test } from "./fixtures/test"
import { expectNoHorizontalScroll, visit } from "./support/navigation"

/** Rabisco fictício, desenhado no navegador: nenhuma assinatura real entra no repositório. */
async function drawSignature(page: Page, { width, height }: { width: number; height: number }) {
  const dataUrl = await page.evaluate(
    ({ width, height }) => {
      const canvas = document.createElement("canvas")
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext("2d")!
      context.lineWidth = height / 20
      context.beginPath()
      context.moveTo(0, height / 2)
      for (let x = 0; x <= width; x += width / 60) context.lineTo(x, height / 2 + Math.sin(x * (25 / width)) * height * 0.4)
      context.stroke()
      return canvas.toDataURL("image/png")
    },
    { width, height },
  )
  return { name: "assinatura.png", mimeType: "image/png", buffer: Buffer.from(dataUrl.split(",")[1], "base64") }
}

async function uploadSignature(page: Page, size = { width: 600, height: 200 }) {
  await visit(page, "/profile")
  await page.getByLabel("Imagem da assinatura").setInputFiles(await drawSignature(page, size))
  await expect(page.getByAltText("Sua assinatura salva")).toBeVisible()
}

/** Baixa o Formulário de Avaliação e conta as imagens embutidas no PDF. */
async function countImagesInForm(page: Page) {
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download" }).first().click(),
  ])
  expect(download.suggestedFilename()).toBe("formulario-avaliacao.pdf")
  const pdf = (await readFile(await download.path())).toString("latin1")
  expect(pdf.startsWith("%PDF-")).toBeTruthy()
  /* A transparência do PNG é gravada como uma segunda imagem, em tons de cinza. */
  return pdf.match(/\/Subtype \/Image[^>]*\/SMask/g)?.length ?? 0
}

test.describe("Assinatura", () => {
  test("no celular, o professor envia, troca e remove a assinatura no perfil", async ({ factory, openAs }) => {
    const page = await openAs(await factory.createTeacher())
    await page.setViewportSize({ width: 390, height: 664 })
    await visit(page, "/profile")
    await expect(page.getByText("Nenhuma assinatura salva.")).toBeVisible()

    await uploadSignature(page)
    await expectNoHorizontalScroll(page)

    await page.reload()
    const imagem = page.getByAltText("Sua assinatura salva")
    await expect(imagem).toBeVisible()
    const primeira = await imagem.getAttribute("src")

    /* Foto grande, como a de um celular: o navegador reduz antes de enviar. */
    await uploadSignature(page, { width: 4000, height: 1000 })
    await expect(imagem).not.toHaveAttribute("src", primeira!)
    expect(await imagem.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1000)

    await page.getByRole("button", { name: "Remover" }).click()
    await page.getByRole("alertdialog").getByRole("button", { name: "Remover assinatura" }).click()
    await expect(page.getByText("Nenhuma assinatura salva.")).toBeVisible()
    await page.reload()
    await expect(page.getByText("Nenhuma assinatura salva.")).toBeVisible()
  })

  test("um arquivo que não é imagem mostra erro e não é salvo", async ({ factory, openAs }) => {
    const page = await openAs(await factory.createTeacher())
    await visit(page, "/profile")
    await page
      .getByLabel("Imagem da assinatura")
      .setInputFiles({ name: "falsa.png", mimeType: "image/png", buffer: Buffer.from("não sou uma imagem") })

    await expect(page.getByText("Não foi possível ler a imagem. Use um arquivo PNG ou JPEG.").first()).toBeVisible()
    await expect(page.getByText("Nenhuma assinatura salva.")).toBeVisible()
  })

  test("o formulário só leva a assinatura quando o avaliador marca a opção", async ({ factory, openAs }) => {
    const [aluno, orientador, avaliador] = [
      await factory.createStudent(),
      await factory.createTeacher(),
      await factory.createTeacher(),
    ]
    const banca = await factory.createBanca({
      alunoId: aluno.id,
      orientadorId: orientador.id,
      avaliadorId: avaliador.id,
    })
    const page = await openAs(avaliador)
    await uploadSignature(page)
    await visit(page, `/banca/${banca.id}/documentos`)

    const opcao = page.getByRole("checkbox", { name: "Inserir minha assinatura salva" })
    await expect(opcao).not.toBeChecked()
    expect(await countImagesInForm(page)).toBe(0)
    await opcao.check()
    expect(await countImagesInForm(page)).toBe(1)

    /* O avaliador só tem a opção da própria assinatura. */
    await expect(page.getByRole("checkbox", { name: /todos os membros/ })).toHaveCount(0)
  })

  test("o orientador insere a assinatura de todos os membros que a salvaram", async ({ factory, openAs }) => {
    const [aluno, orientador, avaliador, semAssinatura] = [
      await factory.createStudent(),
      await factory.createTeacher({ nome: "Orientadora Teste" }),
      await factory.createTeacher({ nome: "Avaliador Com Assinatura" }),
      await factory.createTeacher({ nome: "Avaliadora Sem Assinatura" }),
    ]
    const banca = await factory.createBanca({
      alunoId: aluno.id,
      orientadorId: orientador.id,
      avaliadorId: avaliador.id,
      outrosAvaliadorIds: [semAssinatura.id],
    })
    await uploadSignature(await openAs(avaliador))

    const page = await openAs(orientador)
    await uploadSignature(page)
    await visit(page, `/banca/${banca.id}/documentos`)
    const opcao = page.getByRole("checkbox", { name: "Inserir a assinatura de todos os membros da banca" })
    await expect(page.getByText("Sem assinatura salva: Avaliadora Sem Assinatura.")).toBeVisible()
    await expect(page.getByRole("checkbox", { name: "Inserir minha assinatura salva" })).toHaveCount(0)

    expect(await countImagesInForm(page)).toBe(0)
    await opcao.check()
    expect(await countImagesInForm(page)).toBe(2)
  })

  test("o admin que não é membro também insere a de todos", async ({ asAdmin, factory, openAs }) => {
    const [aluno, orientador] = [await factory.createStudent(), await factory.createTeacher()]
    const banca = await factory.createBanca({ alunoId: aluno.id, orientadorId: orientador.id })
    await uploadSignature(await openAs(orientador))
    await visit(asAdmin, `/banca/${banca.id}/documentos`)

    await asAdmin.getByRole("checkbox", { name: "Inserir a assinatura de todos os membros da banca" }).check()
    expect(await countImagesInForm(asAdmin)).toBe(1)
  })

  test("no celular, o admin envia a assinatura de um professor e o professor a usa", async ({
    asAdmin,
    factory,
    openAs,
  }) => {
    const [aluno, orientador, professor] = [
      await factory.createStudent(),
      await factory.createTeacher(),
      await factory.createTeacher(),
    ]
    const banca = await factory.createBanca({
      alunoId: aluno.id,
      orientadorId: orientador.id,
      avaliadorId: professor.id,
    })
    await asAdmin.setViewportSize({ width: 390, height: 664 })
    await visit(asAdmin, `/admin/users/${professor.id}`)
    await expect(asAdmin.getByText("Esta pessoa ainda não tem assinatura.")).toBeVisible()

    await asAdmin
      .getByLabel("Imagem da assinatura")
      .setInputFiles(await drawSignature(asAdmin, { width: 600, height: 200 }))
    await expect(asAdmin.getByAltText("Assinatura enviada agora")).toBeVisible()
    await expectNoHorizontalScroll(asAdmin)

    /* Depois de recarregar, o admin sabe que existe, mas não vê a imagem. */
    await asAdmin.reload()
    await expect(asAdmin.getByText(/Assinatura salva em/)).toBeVisible()
    await expect(asAdmin.getByRole("button", { name: "Trocar assinatura" })).toBeVisible()
    await expect(asAdmin.getByAltText("Assinatura enviada agora")).toHaveCount(0)

    const page = await openAs(professor)
    await visit(page, "/profile")
    await expect(page.getByAltText("Sua assinatura salva")).toBeVisible()
    await visit(page, `/banca/${banca.id}/documentos`)
    await page.getByRole("checkbox", { name: "Inserir minha assinatura salva" }).check()
    expect(await countImagesInForm(page)).toBe(1)
  })

  test("o detalhe de um aluno não oferece envio de assinatura", async ({ asAdmin, factory }) => {
    const aluno = await factory.createStudent()
    await visit(asAdmin, `/admin/users/${aluno.id}`)
    await expect(asAdmin.getByText("Associações em Bancas", { exact: true })).toBeVisible()
    await expect(asAdmin.getByLabel("Imagem da assinatura")).toHaveCount(0)
  })

  test("o aluno não vê o campo de assinatura no perfil", async ({ asStudent }) => {
    await visit(asStudent, "/profile")
    await expect(asStudent.getByRole("button", { name: "Salvar alterações" })).toBeVisible()
    await expect(asStudent.getByText(/assinatura/i)).toHaveCount(0)
  })
})
