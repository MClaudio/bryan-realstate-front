---
tags: [documentacion, frontend]
fase: MVP
estado: vigente
---

# Páginas Públicas

`pages/public/`: `HomePage.tsx`, `ContactPage.tsx`, `ForgotPasswordPage.tsx`. Se renderizan dentro de `PublicLayout`.

En el enrutador actual (`App.tsx`) **solo la ruta raíz `/` está activa**, y redirige directamente a `/admin/login` — las rutas hacia `HomePage`/`ContactPage` están comentadas. En la práctica, hoy no hay una experiencia pública real para un visitante que no sea administrador: el sitio es, de facto, solo el panel de login + admin.

Esto es consistente con lo señalado en [02 - Rutas y Navegación](02%20-%20Rutas%20y%20Navegaci%C3%B3n.md): el backend expone endpoints "públicos" (`/api/properties/public`, `/api/properties/featured`) que no tienen todavía un consumidor de frontend activo en este repositorio.
