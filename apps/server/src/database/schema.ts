import { relations, sql } from "drizzle-orm"
import { boolean, integer, pgEnum, pgTable, serial, text, timestamp, unique } from "drizzle-orm/pg-core"

export const userRole = pgEnum("user_role", ["STUDENT", "TEACHER", "ADMIN"])
export type UserRole = (typeof userRole.enumValues)[number]
export const Users = pgTable("usuario", {
  id: serial("id").primaryKey(),
  passwordHash: text("password_has").notNull(), // Nome da coluna original era password_has
  email: text("email").notNull().unique(),
  nome: text("nome").notNull(),
  school: text("school").notNull(), // Ex: Instituto de Computação
  matricula: text("matricula").notNull(),
  academicTitle: text("academic_title").notNull(), // Ex: Doutorado
  createdAt: timestamp("created_at").notNull(),
  updatedAt: timestamp("updated_at").notNull(),
  role: userRole("role").notNull(),
})
export type InsertUser = typeof Users.$inferInsert
export type SelectUser = typeof Users.$inferSelect

/**
 * Imagem da assinatura de cada pessoa (uma por usuário, opcional).
 *
 * ⚠️ Fica FORA de `usuario` de propósito: várias queries relacionais usam
 * `usuario: true` e devolvem a linha inteira. Não crie relação Drizzle com `Users`
 * nem devolva `imageBase64` por um id vindo da requisição — só pelo `sub` do JWT.
 * ADMIN pode gravar a de outra pessoa. ADMIN e o orientador da banca recebem as
 * imagens dos membros só por `/documentos/assinaturas/:bancaId`.
 */
export const userSignatures = pgTable("usuario_assinatura", {
  userId: integer("id_usuario")
    .primaryKey()
    .references(() => Users.id, { onDelete: "cascade" }),
  mimeType: text("mime_type").notNull(), // image/png ou image/jpeg
  imageBase64: text("image_base64").notNull(),
  updatedAt: timestamp("updated_at").notNull(),
})
export type InsertUserSignature = typeof userSignatures.$inferInsert
export type SelectUserSignature = typeof userSignatures.$inferSelect

export const Cursos = pgTable("cursos", {
  id: serial("id").primaryKey(),
  nome: text("nome").notNull(),
  sigla: text("sigla").notNull().unique(), // Ex: 'BCC', 'ENGCOMP'
  coordenadorId: integer("coordenador_id").references(() => Users.id),
})
export type InsertCurso = typeof Cursos.$inferInsert
export type SelectCurso = typeof Cursos.$inferSelect

export const modalidadeEnum = pgEnum("modalidade", ["remoto", "local"])
export const Bancas = pgTable(
  "banca",
  {
    id: serial("id").primaryKey(),
    // user_id no dump original parece redundante se temos a relação N:N em usuario_banca
    // Mantendo por ora para refletir o dump, mas pode ser removido.
    // userId: int('user_id').notNull().references(() => usuarios.id), // FK para usuario (Proprietário?)
    orientadorId: integer("orientador_id")
      .notNull()
      .references(() => Users.id),
    cursoId: integer("curso_id")
      .notNull()
      .references(() => Cursos.id), // FK para curso (ajustado de text)
    autor: text("autor").notNull(), // Nome do autor/aluno principal
    alunoId: integer("aluno_id")
      .notNull()
      .references(() => Users.id),
    matricula: text("matricula"), // Matrícula do autor/aluno principal
    turma: text("turma").notNull(),
    periodoAcademico: text("periodo_academico").notNull(),
    tituloTrabalho: text("titulo_trabalho").notNull(),
    linkTrabalho: text("link_trabalho"), // URL pública do PDF do TCC (opcional)
    resumo: text("resumo").notNull(),
    abstract: text("abstract").notNull(),
    palavrasChave: text("palavras_chave").notNull(),
    dataRealizacao: timestamp("data_realizacao").notNull(),
    notaFinal: text("nota_final"),
    local: text("local"), // Room or Meeting Link
    modalidade: modalidadeEnum("modalidade").notNull(), // 'remoto' or 'local'
    visible: boolean("visible").notNull().default(true),
  },
  (table) => {
    return {
      alunoCursoUnique: unique("aluno_curso_unique").on(table.alunoId, table.cursoId),
    }
  }
)
export type InsertBanca = typeof Bancas.$inferInsert
export type SelectBanca = typeof Bancas.$inferSelect

export const documentos = pgTable("documento", {
  id: serial("id").primaryKey(),
  path: text("path"), // Caminho no storage
  descricao: text("descricao").notNull(), // Nome original do arquivo?
  status: text("status").notNull(), // Ex: 'pending', 'approved', 'rejected'
  dataSubmissao: timestamp("data_submissao").notNull(),
})

export const invites = pgTable("invite", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => Users.id), // Quem foi convidado (opcional até aceitar?)
  bancaId: integer("banca_id")
    .notNull()
    .references(() => Bancas.id), // Para qual banca
  emailConvidado: text("email_convidado").notNull(), // Email para onde o convite foi enviado
  roleConvidado: text("role_convidado").notNull(), // Papel oferecido (orientador, avaliador)
  inviteHash: text("invite_hash").unique(), // Hash único do convite
  status: text("status").default("pending"), // Ex: pending, accepted, expired
  createdAt: timestamp("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
})

export const resetPasswords = pgTable("reset_password", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => Users.id),
  resetPasswordHash: text("reset_password_hash").unique(),
  createdAt: timestamp("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  expiresAt: timestamp("expires_at").notNull(), // Adicionado para controle
})

export const teacherInvitations = pgTable("teacher_invitation", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  nome: text("nome").notNull(),
  invitationHash: text("invitation_hash").unique().notNull(),
  status: text("status").default("pending").notNull(), // pending, used, expired
  createdAt: timestamp("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  expiresAt: timestamp("expires_at").notNull(),
  invitedBy: integer("invited_by")
    .notNull()
    .references(() => Users.id), // Admin who sent the invitation
  userId: integer("user_id").references(() => Users.id), // Set when account is created
})
export type InsertTeacherInvitation = typeof teacherInvitations.$inferInsert
export type SelectTeacherInvitation = typeof teacherInvitations.$inferSelect

export const studentInvitations = pgTable("student_invitation", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  nome: text("nome").notNull(),
  matricula: text("matricula").notNull(),
  invitationHash: text("invitation_hash").unique().notNull(),
  status: text("status").default("pending").notNull(), // pending, used
  createdAt: timestamp("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  invitedBy: integer("invited_by")
    .notNull()
    .references(() => Users.id), // Teacher/Admin who sent the invitation
  userId: integer("user_id")
    .notNull()
    .references(() => Users.id), // Stub Users row created with the invitation
})
export type InsertStudentInvitation = typeof studentInvitations.$inferInsert
export type SelectStudentInvitation = typeof studentInvitations.$inferSelect

export const sessions = pgTable("session", {
  id: text("id").primaryKey(), // Aumentado tamanho
  userId: integer("user_id").references(() => Users.id), // Associar sessão a usuário
  expire: timestamp("expire").notNull(),
  data: text("data"), // Usar text em vez de blob para JSON
  // token_access removido, geralmente gerenciado por JWT em header
})

export const usuarioBancaRole = pgEnum("usuario_banca_role", ["orientador", "coorientador", "aluno", "avaliador"])
export const usuariosBancas = pgTable("usuario_banca", {
  id: serial("id").primaryKey(),
  usuarioId: integer("id_usuario")
    .notNull()
    .references(() => Users.id),
  bancaId: integer("id_banca")
    .notNull()
    .references(() => Bancas.id),
  role: usuarioBancaRole("role").notNull(),
  nota: text("nota"),
  // Adicionar unique constraint para (usuarioId, bancaId) ?
})
export type InsertUsuarioBanca = typeof usuariosBancas.$inferInsert
export type SelectUsuarioBanca = typeof usuariosBancas.$inferSelect

export const bancasDocumentos = pgTable("banca_documento", {
  id: serial("id").primaryKey(),
  bancaId: integer("id_banca")
    .notNull()
    .$type<number>() // Explicitly cast to integer
    .references(() => Bancas.id, { onDelete: "cascade" }), // Ensure cascading deletes
  documentoId: integer("id_documento")
    .notNull()
    .references(() => documentos.id),
})

// === FEEDBACK SYSTEM ===

export const feedbackSubmissions = pgTable(
  "feedback_submission",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => Users.id)
      .unique(), // Only one feedback per user
    taskComplexityRating: integer("task_complexity_rating").notNull(), // 1-5 scale
    interfaceConsistencyRating: integer("interface_consistency_rating").notNull(), // 1-5 scale
    responseTimeRating: integer("response_time_rating").notNull(), // 1-5 scale
    satisfactionRating: integer("satisfaction_rating").notNull(), // 1-5 scale
    usagePurposes: text("usage_purposes").notNull(), // JSON array of strings
    usagePurposeOther: text("usage_purpose_other"), // Custom text when "Other" is selected
    completedAllTasks: boolean("completed_all_tasks").notNull(),
    createdAt: timestamp("created_at")
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  }
)
export type InsertFeedbackSubmission = typeof feedbackSubmissions.$inferInsert
export type SelectFeedbackSubmission = typeof feedbackSubmissions.$inferSelect

export const featureRequests = pgTable("feature_request", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => Users.id),
  title: text("title").notNull(),
  description: text("description").notNull(),
  voteCount: integer("vote_count").notNull().default(0),
  createdAt: timestamp("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
})
export type InsertFeatureRequest = typeof featureRequests.$inferInsert
export type SelectFeatureRequest = typeof featureRequests.$inferSelect

export const featureRequestVotes = pgTable(
  "feature_request_vote",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => Users.id),
    featureRequestId: integer("feature_request_id")
      .notNull()
      .references(() => featureRequests.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at")
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => {
    return {
      userFeatureRequestUnique: unique("user_feature_request_unique").on(table.userId, table.featureRequestId),
    }
  }
)
export type InsertFeatureRequestVote = typeof featureRequestVotes.$inferInsert
export type SelectFeatureRequestVote = typeof featureRequestVotes.$inferSelect

// === DEFINIÇÃO DAS RELAÇÕES ===

export const usuariosRelations = relations(Users, ({ one, many }) => ({
  sessoes: many(sessions),
  convitesEnviados: many(invites), // Se um admin pode convidar
  resetsSenha: many(resetPasswords),
  bancasAssociadas: many(usuariosBancas), // Relação através da tabela de junção
  teacherInvitationsSent: many(teacherInvitations),
  teacherInvitationReceived: one(teacherInvitations),
  feedbackSubmissions: many(feedbackSubmissions),
  featureRequests: many(featureRequests),
  featureRequestVotes: many(featureRequestVotes),
  // bancasCriadas: many(bancas), // Descomentar se banca.userId for mantido
}))

export const cursosRelations = relations(Cursos, ({ one, many }) => ({
  bancas: many(Bancas),
  coordenador: one(Users, {
    fields: [Cursos.coordenadorId],
    references: [Users.id],
  }),
}))

export const bancasRelations = relations(Bancas, ({ one, many }) => ({
  orientador: one(Users, {
    fields: [Bancas.orientadorId],
    references: [Users.id],
  }),
  curso: one(Cursos, {
    fields: [Bancas.cursoId],
    references: [Cursos.id],
  }),
  // criador: one(usuarios, { // Descomentar se banca.userId for mantido
  //     fields: [bancas.userId],
  //     references: [usuarios.id],
  // }),
  membros: many(usuariosBancas), // Relação com usuários através da tabela de junção
  documentosAssociados: many(bancasDocumentos), // Relação com documentos através da tabela de junção
  convites: many(invites), // Convites relacionados a esta banca
}))

export const documentosRelations = relations(documentos, ({ many }) => ({
  bancasAssociadas: many(bancasDocumentos), // Relação através da tabela de junção
}))

export const invitesRelations = relations(invites, ({ one }) => ({
  usuarioConvidado: one(Users, {
    fields: [invites.userId],
    references: [Users.id],
  }),
  banca: one(Bancas, {
    fields: [invites.bancaId],
    references: [Bancas.id],
  }),
}))

export const resetPasswordsRelations = relations(resetPasswords, ({ one }) => ({
  usuario: one(Users, {
    fields: [resetPasswords.userId],
    references: [Users.id],
  }),
}))

export const teacherInvitationsRelations = relations(teacherInvitations, ({ one }) => ({
  invitedBy: one(Users, {
    fields: [teacherInvitations.invitedBy],
    references: [Users.id],
  }),
  user: one(Users, {
    fields: [teacherInvitations.userId],
    references: [Users.id],
  }),
}))

export const sessionsRelations = relations(sessions, ({ one }) => ({
  usuario: one(Users, {
    fields: [sessions.userId],
    references: [Users.id],
  }),
}))

// Relações para a tabela de junção usuario_banca
export const usuariosBancasRelations = relations(usuariosBancas, ({ one }) => ({
  usuario: one(Users, {
    fields: [usuariosBancas.usuarioId],
    references: [Users.id],
  }),
  banca: one(Bancas, {
    fields: [usuariosBancas.bancaId],
    references: [Bancas.id],
  }),
}))

// Relações para a tabela de junção banca_documento
export const bancasDocumentosRelations = relations(bancasDocumentos, ({ one }) => ({
  banca: one(Bancas, {
    fields: [bancasDocumentos.bancaId],
    references: [Bancas.id],
  }),
  documento: one(documentos, {
    fields: [bancasDocumentos.documentoId],
    references: [documentos.id],
  }),
}))

// Relações para feedback submissions
export const feedbackSubmissionsRelations = relations(feedbackSubmissions, ({ one }) => ({
  user: one(Users, {
    fields: [feedbackSubmissions.userId],
    references: [Users.id],
  }),
}))

// Relações para feature requests
export const featureRequestsRelations = relations(featureRequests, ({ one, many }) => ({
  user: one(Users, {
    fields: [featureRequests.userId],
    references: [Users.id],
  }),
  votes: many(featureRequestVotes),
}))

// Relações para feature request votes
export const featureRequestVotesRelations = relations(featureRequestVotes, ({ one }) => ({
  user: one(Users, {
    fields: [featureRequestVotes.userId],
    references: [Users.id],
  }),
  featureRequest: one(featureRequests, {
    fields: [featureRequestVotes.featureRequestId],
    references: [featureRequests.id],
  }),
}))

/**
 * Buckets de rate limiting (KV com TTL — módulo dos-hardening).
 *
 * Uma linha por chave (`rota:ip` ou `rota:sub`). Nenhuma linha vive mais
 * que a janela do limiter: `expires_at` carrega o fim da janela e a purga
 * oportunista devolve o espaço — a tabela nunca cresce indefinidamente.
 */
export const rateLimitBuckets = pgTable("rate_limit_bucket", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(0),
  expiresAt: timestamp("expires_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
})
