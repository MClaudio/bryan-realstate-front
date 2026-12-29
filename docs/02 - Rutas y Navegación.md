---
tags: [documentacion, frontend]
fase: MVP
estado: vigente
---

# Rutas y Navegación

Definidas en `App.tsx` con `BrowserRouter`.

## Público (sin autenticación)

| Ruta | Página | Nota |
|---|---|---|
| `/` | redirige a `/admin/login` | Las rutas públicas de propiedades/contacto están **comentadas** en el código — no activas hoy. |
| `/admin/login` | `LoginPage` | |
| `/admin/forgot-password`, `/admin/reset-password`, `/reset-password` | recuperación de contraseña | |
| `/oauth/google/callback` | `GoogleOAuthCallbackPage` | Callback del flujo OAuth de Google Contacts. |
| `*` | redirige a `/` | Catch-all. |

## Privado (`<ProtectedRoute>` + `<AdminLayout>`)

| Ruta | Página |
|---|---|
| `/admin/dashboard` | `DashboardPage` |
| `/admin/usuarios`, `/nuevo`, `/editar/:id` | Gestión de usuarios |
| `/admin/clientes`, `/nuevo`, `/editar/:id` | Gestión de clientes |
| `/admin/propiedades/gestion`, `/nueva`, `/editar/:id`, `/ver/:id` | Gestión de propiedades |
| `/admin/propiedades/procesos/:propertyId` | Procesos de una propiedad |
| `/admin/archivos` | Catálogo de archivos |
| `/admin/notificaciones` | Notificaciones |
| `/admin/configuracion` | Configuración de empresa |
| `/admin/lista-negra`, `/nuevo`, `/editar/:id` | Lista negra |
| `/admin/mi-perfil` | Perfil del usuario actual |

## Observación

El PRD original (`prd-inmobiliaria.md`) describe páginas públicas de propiedades y contacto (`/propiedades`, `/contacto`) como parte del "Flujo Público", pero en el código actual están **comentadas** y no implementadas — la única superficie pública real hoy es `GET /api/properties/public` y `GET /api/properties/featured` consumidos por un frontend público que no existe todavía en este repositorio.
