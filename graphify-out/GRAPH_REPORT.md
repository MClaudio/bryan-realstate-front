# Graph Report - frontend  (2026-12-29)

## Corpus Check
- 127 files · ~89,617 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 850 nodes · 2008 edges · 45 communities (42 shown, 3 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 12 edges (avg confidence: 0.6)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `77da0c9e`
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
- alertConfirm
- toastSuccess
- App.tsx
- ConnectionsSection.tsx
- LeadPropertyPicker.tsx
- FileUpload.tsx
- ConfigurationPage.tsx

## God Nodes (most connected - your core abstractions)
1. `toastSuccess()` - 84 edges
2. `useAuth()` - 78 edges
3. `api` - 65 edges
4. `alertError()` - 58 edges
5. `toastError()` - 52 edges
6. `humanizeAxiosError()` - 50 edges
7. `alertConfirm()` - 36 edges
8. `compilerOptions` - 20 edges
9. `compilerOptions` - 18 edges
10. `resolveFileUrl()` - 17 edges

## Surprising Connections (you probably didn't know these)
- `DashboardOverview()` --calls--> `useAuth()`  [EXTRACTED]
  src/pages/admin/DashboardPage.tsx → src/context/AuthContext.tsx
- `LeadCaptureWidget()` --calls--> `useAuth()`  [EXTRACTED]
  src/pages/admin/LeadCaptureWidget.tsx → src/context/AuthContext.tsx
- `InterestedClientsSection()` --indirect_call--> `reason()`  [INFERRED]
  src/pages/admin/properties/InterestedClientsSection.tsx → src/pages/admin/configuration/AgentAuditTable.tsx
- `open()` --indirect_call--> `OutcomeModal()`  [INFERRED]
  src/pages/admin/my-work/OutcomeModal.test.ts → src/pages/admin/my-work/OutcomeModal.tsx
- `CanProps` --references--> `PermissionAction`  [EXTRACTED]
  src/components/common/Can.tsx → src/types/permissions.ts

## Import Cycles
- None detected.

## Communities (45 total, 3 thin omitted)

### Community 0 - "toastSuccess"
Cohesion: 0.22
Nodes (11): LABEL, ProviderOAuthCallbackPage(), PropertiesManagementPage(), Property, PropertyChecklistModal(), ForgotPasswordPage(), LoginPage(), ResetPasswordPage() (+3 more)

### Community 1 - "AppointmentModal.tsx"
Cohesion: 0.06
Nodes (55): AppointmentModal(), Props, SearchResult, showError(), Target, AppointmentEventContent(), AppointmentsPage(), appointmentTooltip() (+47 more)

### Community 2 - "toastError"
Cohesion: 0.09
Nodes (26): ConnectionsResponse, DOT, isDown(), LineConnection, PILL, STATE_LABEL, WhatsappStatusBadge(), ConnectResult (+18 more)

### Community 3 - "LeadDetailPage.tsx"
Cohesion: 0.07
Nodes (59): ProtectedRoute(), OpenAiCreditBadge(), useAuth(), FailedEvent, IntegrationsSection(), LABEL, SourceStatus, OpenAiBalanceCard() (+51 more)

### Community 4 - "AgentSettingsSection.tsx"
Cohesion: 0.07
Nodes (45): KeywordChips(), Props, defaultSource(), PropertyOption, Props, showError(), SocialPostFormModal(), toDateInput() (+37 more)

### Community 5 - "devDependencies"
Cohesion: 0.04
Nodes (49): autoprefixer, axios-mock-adapter, eslint, @eslint/js, eslint-plugin-react-hooks, eslint-plugin-react-refresh, globals, jsdom (+41 more)

### Community 6 - "AdminLayout.tsx"
Cohesion: 0.07
Nodes (47): AdminLayout(), AppConfig, headerTitleFromPath(), isIdSegment(), isPathActive(), MENU_ICONS, MenuGroupNode, MenuLeaf (+39 more)

### Community 7 - "useAuth"
Cohesion: 0.19
Nodes (14): CanProps, PermissionRoute(), PermissionRouteProps, AuthContext, AuthContextType, AuthProvider(), SessionProfile, User (+6 more)

### Community 8 - "SaleProcessPanel.tsx"
Cohesion: 0.10
Nodes (40): FILL, ProgressBar(), Props, TEXT, detailOf(), MARK, SaleProcessCard(), TILE (+32 more)

### Community 9 - "dependencies"
Cohesion: 0.05
Nodes (43): axios, @fullcalendar/core, @fullcalendar/daygrid, @fullcalendar/interaction, @fullcalendar/list, @fullcalendar/react, @fullcalendar/timegrid, libphonenumber-js (+35 more)

### Community 10 - "api.ts"
Cohesion: 0.06
Nodes (37): DashboardClientListItem, DashboardContent(), DashboardData, DashboardModalType, DashboardOverview(), DashboardPage(), DashboardPropertyListItem, DashboardUserListItem (+29 more)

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
Cohesion: 0.07
Nodes (31): ClientInfo, ClientInfoModal(), ClientInterestContext, formatDate(), Props, ClientCriteria, ClientMatch, ClientRecommendationsPanel() (+23 more)

### Community 16 - "PropertyChecklistModal.tsx"
Cohesion: 0.23
Nodes (10): Props, ChecklistPrintProperty, PropertyChecklistPrint(), Props, PropertyChecklistSummary(), Props, CHECKLIST_SIDES, ChecklistItem (+2 more)

### Community 17 - "ClientRecommendationsPanel.tsx"
Cohesion: 0.13
Nodes (25): AlertBatchModal(), CandidateRow(), Props, ReadOnlyView(), SendView(), showError(), AlertBatchDetail, AlertBatchSummary (+17 more)

### Community 18 - "dev-tunnel.mjs"
Cohesion: 0.27
Nodes (6): children, require, shutdown(), startTunnel(), track(), viteBin

### Community 19 - "PropertyViewPage.tsx"
Cohesion: 0.16
Nodes (16): ALERTS_SOURCE_LABELS, AlertsPreference, ClientFormPage(), Client, ClientsManagementPage(), GoogleContactExclusionPayload, GoogleContactSyncPayload, GooglePreviewContact (+8 more)

### Community 20 - "Vista Pública de Propiedad con Mapa.md"
Cohesion: 0.29
Nodes (6): Alcance, Consideraciones, Datos y Endpoint, Estructura Técnica, Resultado, Secciones UI

### Community 21 - "ClientInfoModal.tsx"
Cohesion: 0.17
Nodes (10): ProfilePage(), ROLE_LABELS, UserFormPage(), AUTH_ROUTES, ENV_API_BASE, navigation, normalizedBase, setStoredTokens() (+2 more)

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

### Community 38 - "alertConfirm"
Cohesion: 0.24
Nodes (10): Can(), BlacklistEntry, BlacklistManagementPage(), File, FilesManagementPage(), ProfilesManagementPage(), SocialPostsPage(), User (+2 more)

### Community 39 - "toastSuccess"
Cohesion: 0.21
Nodes (9): BlacklistFormPage(), BlacklistFormValues, Expense, FormData, FormModal(), Process, ProcessesPage(), ProcessFile (+1 more)

### Community 40 - "App.tsx"
Cohesion: 0.25
Nodes (6): PublicLayout(), GoogleOAuthCallbackPage(), returnPath(), NotificationItem, NotificationsPage(), ProfileFormPage()

### Community 41 - "ConnectionsSection.tsx"
Cohesion: 0.24
Nodes (9): ConnectionCard(), ConnectionsSection(), ConnectionView, errorText(), FIELDS, HELP, MetaPageOption, Provider (+1 more)

### Community 42 - "LeadPropertyPicker.tsx"
Cohesion: 0.46
Nodes (6): LeadPropertyPicker(), Props, propertyLabel(), PropertyOption, TYPE, usd()

### Community 43 - "FileUpload.tsx"
Cohesion: 0.33
Nodes (5): FileData, FileUpload, FileUploadComponent(), FileUploadProps, formatFileSizeMb()

### Community 44 - "ConfigurationPage.tsx"
Cohesion: 0.38
Nodes (6): AgentView, AGENT_TABS, CONFIG_TABS, ConfigTab, ConfigurationPage(), OFFICE_FIELDS

## Knowledge Gaps
- **326 isolated node(s):** `name`, `private`, `version`, `type`, `dev` (+321 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `api` connect `toastSuccess` to `AppointmentModal.tsx`, `toastError`, `LeadDetailPage.tsx`, `AgentSettingsSection.tsx`, `AdminLayout.tsx`, `useAuth`, `SaleProcessPanel.tsx`, `api.ts`, `InterestedClientsSection.tsx`, `PropertyChecklistModal.tsx`, `ClientRecommendationsPanel.tsx`, `PropertyViewPage.tsx`, `ClientInfoModal.tsx`, `alertConfirm`, `toastSuccess`, `App.tsx`, `ConnectionsSection.tsx`, `LeadPropertyPicker.tsx`, `FileUpload.tsx`, `ConfigurationPage.tsx`?**
  _High betweenness centrality (0.069) - this node is a cross-community bridge._
- **Why does `useAuth()` connect `LeadDetailPage.tsx` to `toastSuccess`, `AppointmentModal.tsx`, `toastError`, `AgentSettingsSection.tsx`, `AdminLayout.tsx`, `alertConfirm`, `useAuth`, `ConnectionsSection.tsx`, `api.ts`, `SaleProcessPanel.tsx`, `App.tsx`, `InterestedClientsSection.tsx`, `ClientRecommendationsPanel.tsx`, `PropertyViewPage.tsx`, `ClientInfoModal.tsx`?**
  _High betweenness centrality (0.056) - this node is a cross-community bridge._
- **Why does `toastSuccess()` connect `toastSuccess` to `toastSuccess`, `AppointmentModal.tsx`, `toastError`, `LeadDetailPage.tsx`, `AgentSettingsSection.tsx`, `AdminLayout.tsx`, `alertConfirm`, `App.tsx`, `ConnectionsSection.tsx`, `SaleProcessPanel.tsx`, `useAuth`, `ConfigurationPage.tsx`, `api.ts`, `InterestedClientsSection.tsx`, `ClientRecommendationsPanel.tsx`, `PropertyViewPage.tsx`, `ClientInfoModal.tsx`?**
  _High betweenness centrality (0.049) - this node is a cross-community bridge._
- **What connects `name`, `private`, `version` to the rest of the system?**
  _326 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `AppointmentModal.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06416275430359937 - nodes in this community are weakly interconnected._
- **Should `toastError` be split into smaller, more focused modules?**
  _Cohesion score 0.09475806451612903 - nodes in this community are weakly interconnected._
- **Should `LeadDetailPage.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06659056316590563 - nodes in this community are weakly interconnected._