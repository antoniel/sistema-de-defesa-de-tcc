import { E2E_ACCOUNTS, E2E_BANCAS } from "@tcc/tests"
import { expect, test } from "./fixtures/test"
import { expectNoHorizontalScroll, searchBancas, visit } from "./support/navigation"

/**
 * Administração de usuários (portado do antigo `admin-user-detail.spec.ts`,
 * agora usando as fixtures de auth em vez de logar pela interface a cada teste).
 */

async function goToAdminUsers(page: import("@playwright/test").Page) {
  await visit(page, "/")
  await page.getByRole("button", { name: `Menu do usuário: ${E2E_ACCOUNTS.admin.nome}` }).click()
  await page.getByRole("menuitem", { name: "Gerenciar Usuários" }).click()
  await expect(page.getByRole("heading", { name: "Gerenciamento de Usuários" })).toBeVisible()
}

test.describe("Admin — usuários", () => {
  test("lista os usuários e abre o detalhe de um deles", async ({ asAdmin }) => {
    await goToAdminUsers(asAdmin)

    await asAdmin.getByRole("row", { name: new RegExp(E2E_ACCOUNTS.teacher.email, "i") }).click()

    await expect(asAdmin).toHaveURL(/\/admin\/users\/\d+/)
    await expect(asAdmin.getByText(E2E_ACCOUNTS.teacher.nome)).toBeVisible()
    await expect(asAdmin.getByText(E2E_ACCOUNTS.teacher.email)).toBeVisible()
    await expect(asAdmin.getByText(E2E_ACCOUNTS.teacher.matricula)).toBeVisible()
    await expect(asAdmin.getByText("Professor", { exact: true }).first()).toBeVisible()
    await expect(asAdmin.getByText("Instituto de Computação")).toBeVisible()
  })

  test("mostra as associações em bancas do orientador", async ({ asAdmin }) => {
    await goToAdminUsers(asAdmin)

    await asAdmin.getByRole("row", { name: new RegExp(E2E_ACCOUNTS.teacher.email, "i") }).click()
    await expect(asAdmin).toHaveURL(/\/admin\/users\/\d+/)

    await expect(asAdmin.getByText("Associações em Bancas")).toBeVisible()
    await expect(asAdmin.getByText(E2E_BANCAS.upcomingPublic.tituloTrabalho).first()).toBeVisible()
  })

  test("o aluno do seed aparece como Aluno no detalhe", async ({ asAdmin }) => {
    await goToAdminUsers(asAdmin)

    await asAdmin.getByRole("row", { name: new RegExp(E2E_ACCOUNTS.freeStudent.email, "i") }).click()

    await expect(asAdmin).toHaveURL(/\/admin\/users\/\d+/)
    await expect(asAdmin.getByText("Aluno", { exact: true }).first()).toBeVisible()
    await expect(asAdmin.getByText(E2E_ACCOUNTS.freeStudent.nome)).toBeVisible()
  })

  test("no celular, as ações ficam visíveis sem rolar para o lado e o admin muda a função", async ({ asAdmin, factory }) => {
    const aluno = await factory.createStudent()
    await asAdmin.setViewportSize({ width: 390, height: 664 })
    await visit(asAdmin, "/admin/users")
    await asAdmin.getByPlaceholder(/Buscar por nome/).fill(aluno.email)

    const linha = asAdmin.getByRole("row", { name: new RegExp(aluno.email, "i") })
    const acoes = linha.getByRole("button", { name: "Abrir menu" })
    /*
     * Rola só a página, na vertical: a altura do conteúdo acima muda com as fontes do sistema.
     * `scrollIntoViewIfNeeded` e `click` também rolariam a tabela para o lado e esconderiam a regressão.
     */
    await acoes.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - window.innerHeight / 2))
    await expect(acoes).toBeInViewport({ ratio: 1 })

    await expect(linha).toContainText("Aluno")
    await expect(linha.getByText(aluno.email).filter({ visible: true })).toBeInViewport({ ratio: 1 })

    await acoes.click()
    await asAdmin.getByRole("menuitem", { name: "Editar" }).click()
    const dialogo = asAdmin.getByRole("dialog")
    await dialogo.getByRole("combobox").click()
    await asAdmin.getByRole("option", { name: "Professor" }).click()
    await dialogo.getByRole("button", { name: "Salvar" }).click()

    await expect(dialogo).toBeHidden()
    await expect(linha).toContainText("Professor")
  })

  for (const width of [320, 390]) {
    test(`as abas não se sobrepõem e nada rola para o lado em ${width}px`, async ({ asAdmin }) => {
      await asAdmin.setViewportSize({ width, height: 664 })
      /* Contagens de dois e três dígitos, como em produção: o seed só tem um dígito. */
      await asAdmin.route("**/usuario/all", async (route) => {
        if (route.request().method() !== "GET") return route.continue()
        const modelo = { ...E2E_ACCOUNTS.freeStudent, school: "IC", createdAt: "", updatedAt: "" }
        const seed = [E2E_ACCOUNTS.teacher, E2E_ACCOUNTS.freeStudent].map((conta) => ({ ...modelo, ...conta }))
        const extras = (["ADMIN", "TEACHER", "STUDENT"] as const).flatMap((role, r) =>
          Array.from({ length: [43, 33, 125][r] }, (_, i) => {
            const id = 10_000 + r * 1_000 + i
            return { ...modelo, id, role, nome: `Pessoa ${id}`, email: `pessoa${id}@e2e.local`, matricula: `${id}` }
          }),
        )
        await route.fulfill({ json: [...seed, ...extras], headers: { "access-control-allow-origin": "*" } })
      })
      await visit(asAdmin, "/admin/users")
      await expect(asAdmin.getByRole("tab", { name: "Administrador (43)" })).toBeVisible()

      const abas = asAdmin.getByRole("tab")
      await expect(abas).toHaveCount(4)
      /* O rótulo é nowrap: se não couber, ele vaza da própria aba e cobre a vizinha. */
      const vazamentos = await abas.evaluateAll((els) => els.map((el) => el.scrollWidth - el.clientWidth))
      expect(vazamentos).toEqual([0, 0, 0, 0])
      await expectNoHorizontalScroll(asAdmin)

      await asAdmin.getByRole("tab", { name: /Professor/ }).click()
      await expect(asAdmin.getByRole("row", { name: new RegExp(E2E_ACCOUNTS.teacher.email, "i") })).toBeVisible()
      await expect(asAdmin.getByRole("row", { name: new RegExp(E2E_ACCOUNTS.freeStudent.email, "i") })).toHaveCount(0)
    })
  }

  test("aluno não tem acesso à área de administração", async ({ asStudent }) => {
    await visit(asStudent, "/")
    await asStudent.getByRole("button", { name: /Menu do usuário/ }).click()

    await expect(asStudent.getByRole("menuitem", { name: "Gerenciar Usuários" })).toBeHidden()
  })
})
