---
tags: [documentacion, frontend]
fase: MVP
estado: vigente
---

# Estructura y Stack

- **React 19** + **Vite** + **TypeScript**.
- **React Router 6**: enrutamiento declarativo en `App.tsx`.
- **TailwindCSS**: estilos utilitarios (`tailwind.config.js`).
- **Axios**: cliente HTTP con interceptores — ver [06 - Capa de Servicios (Axios)](06%20-%20Capa%20de%20Servicios%20%28Axios%29.md).

## Estructura de carpetas (`frontend/src`)

```
src/
├── App.tsx                 ← definición de rutas
├── context/AuthContext.tsx ← estado global de sesión
├── components/
│   ├── common/              (FileUpload, ProtectedRoute)
│   └── layout/               (AdminLayout, PublicLayout)
├── pages/
│   ├── admin/                (Dashboard, Notifications, Profile, blacklist/, clients/, configuration/, files/, processes/, properties/, users/)
│   └── public/                (HomePage, ContactPage, ForgotPasswordPage)
├── services/                 (api.ts + tests)
├── hooks/                    (vacío actualmente)
└── utils/
```

## Convención de páginas admin

Cada dominio de negocio (`clients`, `properties`, `users`, `blacklist`) sigue el mismo patrón de dos páginas: `*ManagementPage.tsx` (listado/tabla) + `*FormPage.tsx` (alta/edición, reutilizado para crear y editar vía `:id` opcional en la ruta).
