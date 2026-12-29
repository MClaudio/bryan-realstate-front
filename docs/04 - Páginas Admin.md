---
tags: [documentacion, frontend]
fase: MVP
estado: vigente
---

# Páginas Admin

Todas viven bajo `pages/admin/` y se renderizan dentro de `AdminLayout` tras pasar por `ProtectedRoute`.

| Dominio | Páginas | Corresponde a (backend) |
|---|---|---|
| Dashboard | `DashboardPage` | [01 - Estructura y Módulos](https://github.com/MClaudio/bryan-realstate-back/blob/dev/docs/01%20-%20Estructura%20y%20M%C3%B3dulos.md) (`dashboard`) |
| Notificaciones | `NotificationsPage` | [07 - Notificaciones y Colas](https://github.com/MClaudio/bryan-realstate-back/blob/dev/docs/07%20-%20Notificaciones%20y%20Colas.md) |
| Perfil | `ProfilePage` | `users/:id`, `users/:id/password` |
| Usuarios | `UsersManagementPage`, `UserFormPage` | [03 - Usuarios y Clientes](https://github.com/MClaudio/bryan-realstate-back/blob/dev/docs/03%20-%20Usuarios%20y%20Clientes.md) |
| Clientes | `ClientsManagementPage`, `ClientFormPage`, `GoogleOAuthCallbackPage` | [03 - Usuarios y Clientes](https://github.com/MClaudio/bryan-realstate-back/blob/dev/docs/03%20-%20Usuarios%20y%20Clientes.md), [08 - Sincronización Google Contacts](https://github.com/MClaudio/bryan-realstate-back/blob/dev/docs/08%20-%20Sincronizaci%C3%B3n%20Google%20Contacts.md) |
| Propiedades | `PropertiesManagementPage`, `PropertyFormPage`, `PropertyViewPage` | [04 - Propiedades e Intereses](https://github.com/MClaudio/bryan-realstate-back/blob/dev/docs/04%20-%20Propiedades%20e%20Intereses.md) |
| Procesos | `ProcessesPage` | [05 - Procesos, Archivos y Configuración](https://github.com/MClaudio/bryan-realstate-back/blob/dev/docs/05%20-%20Procesos%2C%20Archivos%20y%20Configuraci%C3%B3n.md) |
| Lista negra | `BlacklistManagementPage`, `BlacklistFormPage` | [06 - Lista Negra](https://github.com/MClaudio/bryan-realstate-back/blob/dev/docs/06%20-%20Lista%20Negra.md) |
| Archivos | `FilesManagementPage` | [05 - Procesos, Archivos y Configuración](https://github.com/MClaudio/bryan-realstate-back/blob/dev/docs/05%20-%20Procesos%2C%20Archivos%20y%20Configuraci%C3%B3n.md) |
| Configuración | `ConfigurationPage` | [05 - Procesos, Archivos y Configuración](https://github.com/MClaudio/bryan-realstate-back/blob/dev/docs/05%20-%20Procesos%2C%20Archivos%20y%20Configuraci%C3%B3n.md) |

`PropertyFormPage` implementa el formulario por pestañas descrito en el PRD original (datos básicos, ubicación, precios, media, publicación) y usa `resolve-maps-url` para autocompletar coordenadas desde un enlace de Google Maps pegado por el usuario.
