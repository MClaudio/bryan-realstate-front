# Graph Report - frontend  (2026-12-27)

## Corpus Check
- 126 files · ~89,161 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 848 nodes · 1996 edges · 38 communities (35 shown, 3 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 12 edges (avg confidence: 0.6)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `9bec458a`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- toastSuccess
- AppointmentModal.tsx
- toastError
- LeadDetailPage.tsx
- AgentSettingsSection.tsx
- devDependencies
- AdminLayout.tsx
- useAuth
- SaleProcessPanel.tsx
- dependencies
- api.ts
- compilerOptions
- compilerOptions
- compilerOptions
- Cambios propuestos
- InterestedClientsSection.tsx
- PropertyChecklistModal.tsx
- ClientRecommendationsPanel.tsx
- dev-tunnel.mjs
- PropertyViewPage.tsx
- Vista Pública de Propiedad con Mapa.md
- ClientInfoModal.tsx
- Rutas y Navegación
- Autenticación en Cliente
- Estructura y Stack
- Capa de Servicios (Axios)
- React + TypeScript + Vite
- tsconfig.json
- 04 - Páginas Admin.md
- 05 - Páginas Públicas.md

## God Nodes (most connected - your core abstractions)
1. `toastSuccess()` - 84 edges
2. `useAuth()` - 78 edges
3. `api` - 65 edges
4. `alertError()` - 58 edges
5. `toastError()` - 50 edges
6. `humanizeAxiosError()` - 48 edges
7. `alertConfirm()` - 36 edges
8. `compilerOptions` - 20 edges
9. `compilerOptions` - 18 edges
10. `resolveFileUrl()` - 17 edges

## Surprising Connections (you probably didn't know these)
- `DashboardOverview()` --calls--> `useAuth()`  [EXTRACTED]
  src/pages/admin/DashboardPage.tsx → src/context/AuthContext.tsx
- `InterestedClientsSection()` --indirect_call--> `reason()`  [INFERRED]
  src/pages/admin/properties/InterestedClientsSection.tsx → src/pages/admin/configuration/AgentAuditTable.tsx
- `open()` --indirect_call--> `OutcomeModal()`  [INFERRED]
  src/pages/admin/my-work/OutcomeModal.test.ts → src/pages/admin/my-work/OutcomeModal.tsx
- `CanProps` --references--> `PermissionAction`  [EXTRACTED]
  src/components/common/Can.tsx → src/types/permissions.ts
- `Can()` --calls--> `useAuth()`  [EXTRACTED]
  src/components/common/Can.tsx → src/context/AuthContext.tsx

## Import Cycles
- None detected.

## Communities (38 total, 3 thin omitted)

### Community 0 - "toastSuccess"
Cohesion: 0.05
Nodes (81): Can(), FileData, FileUpload, FileUploadComponent(), FileUploadProps, PublicLayout(), BlacklistFormPage(), BlacklistFormValues (+73 more)

### Community 1 - "AppointmentModal.tsx"
Cohesion: 0.07
Nodes (55): AppointmentModal(), Props, SearchResult, showError(), Target, AppointmentEventContent(), AppointmentsPage(), appointmentTooltip() (+47 more)

### Community 2 - "toastError"
Cohesion: 0.06
Nodes (53): ConnectionsResponse, DOT, isDown(), LineConnection, PILL, STATE_LABEL, WhatsappStatusBadge(), AlertBatchModal() (+45 more)

### Community 3 - "LeadDetailPage.tsx"
Cohesion: 0.07
Nodes (50): LeadReportsPage(), minutes(), PLATFORM, Summary, ymd(), HumanQueue, HumanQueueItem, isLate() (+42 more)

### Community 4 - "AgentSettingsSection.tsx"
Cohesion: 0.07
Nodes (45): KeywordChips(), Props, defaultSource(), PropertyOption, Props, showError(), SocialPostFormModal(), toDateInput() (+37 more)

### Community 5 - "devDependencies"
Cohesion: 0.04
Nodes (49): autoprefixer, axios-mock-adapter, eslint, @eslint/js, eslint-plugin-react-hooks, eslint-plugin-react-refresh, globals, jsdom (+41 more)

### Community 6 - "AdminLayout.tsx"
Cohesion: 0.08
Nodes (41): AdminLayout(), AppConfig, headerTitleFromPath(), isIdSegment(), isPathActive(), MENU_ICONS, MenuGroupNode, MenuLeaf (+33 more)

### Community 7 - "useAuth"
Cohesion: 0.09
Nodes (34): CanProps, PermissionRoute(), PermissionRouteProps, ProtectedRoute(), GoogleConnectionState, GoogleStatus, GoogleStatusBadge(), SCOPE_LABELS (+26 more)

### Community 8 - "SaleProcessPanel.tsx"
Cohesion: 0.10
Nodes (40): FILL, ProgressBar(), Props, TEXT, detailOf(), MARK, SaleProcessCard(), TILE (+32 more)

### Community 9 - "dependencies"
Cohesion: 0.05
Nodes (43): axios, @fullcalendar/core, @fullcalendar/daygrid, @fullcalendar/interaction, @fullcalendar/list, @fullcalendar/react, @fullcalendar/timegrid, libphonenumber-js (+35 more)

### Community 10 - "api.ts"
Cohesion: 0.08
Nodes (31): DashboardClientListItem, DashboardContent(), DashboardData, DashboardModalType, DashboardOverview(), DashboardPage(), DashboardPropertyListItem, DashboardUserListItem (+23 more)

### Community 11 - "compilerOptions"
Cohesion: 0.06
Nodes (31): DOM, DOM.Iterable, src, src/**/*.spec.ts, src/**/*.test.ts, vite-plugin-pwa/client, compilerOptions, allowImportingTsExtensions (+23 more)

### Community 12 - "compilerOptions"
Cohesion: 0.09
Nodes (22): ES2023, node, vite.config.ts, compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, lib, module (+14 more)

### Community 13 - "compilerOptions"
Cohesion: 0.09
Nodes (22): WebWorker, compilerOptions, erasableSyntaxOnly, lib, module, moduleDetection, moduleResolution, noEmit (+14 more)

### Community 14 - "Cambios propuestos"
Cohesion: 0.10
Nodes (17): bryan-realstate-front, Documentación, graphify, 1. Layout y tipografía, 2. Barra de búsqueda y filtros, 3. Grid de tarjetas, 4. Responsividad, 5. Estados y accesibilidad (+9 more)

### Community 15 - "InterestedClientsSection.tsx"
Cohesion: 0.12
Nodes (16): DiscardedMatch, Entry, FEEDBACK_REASON_LABEL, FEEDBACK_REASONS, FeedbackReason, FROM_INTEREST, InterestedClientsSection(), InterestLevel (+8 more)

### Community 16 - "PropertyChecklistModal.tsx"
Cohesion: 0.26
Nodes (9): Props, ChecklistPrintProperty, PropertyChecklistPrint(), Props, Props, CHECKLIST_SIDES, ChecklistItem, ChecklistSide (+1 more)

### Community 17 - "ClientRecommendationsPanel.tsx"
Cohesion: 0.24
Nodes (10): ClientCriteria, ClientMatch, ClientRecommendationsPanel(), INTENT_LABEL, LEVEL_BADGE, m2(), MatchLevel, splitExplanation() (+2 more)

### Community 18 - "dev-tunnel.mjs"
Cohesion: 0.27
Nodes (6): children, require, shutdown(), startTunnel(), track(), viteBin

### Community 19 - "PropertyViewPage.tsx"
Cohesion: 0.20
Nodes (7): PropertyChecklistSummary(), ClientSummary, GalleryImage, INTEREST_LEVEL_RANK, INTEREST_LEVELS, InterestLevel, PropertyInterest

### Community 20 - "Vista Pública de Propiedad con Mapa.md"
Cohesion: 0.29
Nodes (6): Alcance, Consideraciones, Datos y Endpoint, Estructura Técnica, Resultado, Secciones UI

### Community 21 - "ClientInfoModal.tsx"
Cohesion: 0.33
Nodes (5): ClientInfo, ClientInfoModal(), ClientInterestContext, formatDate(), Props

### Community 22 - "Rutas y Navegación"
Cohesion: 0.40
Nodes (4): Observación, Privado (`<ProtectedRoute>` + `<AdminLayout>`), Público (sin autenticación), Rutas y Navegación

### Community 23 - "Autenticación en Cliente"
Cohesion: 0.40
Nodes (4): Autenticación en Cliente, `AuthContext`, Interceptor de sesión (`services/api.ts`), `ProtectedRoute`

### Community 24 - "Estructura y Stack"
Cohesion: 0.50
Nodes (3): Convención de páginas admin, Estructura de carpetas (`frontend/src`), Estructura y Stack

### Community 25 - "Capa de Servicios (Axios)"
Cohesion: 0.50
Nodes (3): Capa de Servicios (Axios), Interceptor de request, Interceptor de response — refresco automático

### Community 26 - "React + TypeScript + Vite"
Cohesion: 0.50
Nodes (3): Expanding the ESLint configuration, React Compiler, React + TypeScript + Vite

## Knowledge Gaps
- **326 isolated node(s):** `name`, `private`, `version`, `type`, `dev` (+321 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `api` connect `toastSuccess` to `AppointmentModal.tsx`, `toastError`, `LeadDetailPage.tsx`, `AgentSettingsSection.tsx`, `AdminLayout.tsx`, `useAuth`, `SaleProcessPanel.tsx`, `api.ts`, `InterestedClientsSection.tsx`, `PropertyChecklistModal.tsx`, `ClientRecommendationsPanel.tsx`, `PropertyViewPage.tsx`, `ClientInfoModal.tsx`?**
  _High betweenness centrality (0.070) - this node is a cross-community bridge._
- **Why does `useAuth()` connect `useAuth` to `toastSuccess`, `AppointmentModal.tsx`, `toastError`, `LeadDetailPage.tsx`, `AgentSettingsSection.tsx`, `AdminLayout.tsx`, `SaleProcessPanel.tsx`, `api.ts`, `ClientRecommendationsPanel.tsx`, `PropertyViewPage.tsx`?**
  _High betweenness centrality (0.057) - this node is a cross-community bridge._
- **Why does `toastSuccess()` connect `toastSuccess` to `AppointmentModal.tsx`, `toastError`, `LeadDetailPage.tsx`, `AgentSettingsSection.tsx`, `AdminLayout.tsx`, `useAuth`, `SaleProcessPanel.tsx`, `api.ts`, `InterestedClientsSection.tsx`, `ClientRecommendationsPanel.tsx`, `PropertyViewPage.tsx`?**
  _High betweenness centrality (0.049) - this node is a cross-community bridge._
- **What connects `name`, `private`, `version` to the rest of the system?**
  _326 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `toastSuccess` be split into smaller, more focused modules?**
  _Cohesion score 0.05067567567567568 - nodes in this community are weakly interconnected._
- **Should `AppointmentModal.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06583850931677018 - nodes in this community are weakly interconnected._
- **Should `toastError` be split into smaller, more focused modules?**
  _Cohesion score 0.058173076923076925 - nodes in this community are weakly interconnected._