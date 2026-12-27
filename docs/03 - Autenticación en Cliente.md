---
tags: [documentacion, frontend, autenticacion]
fase: MVP
estado: vigente
---

# Autenticación en Cliente

## `AuthContext`

`context/AuthContext.tsx` mantiene `user`, `token`, `refreshToken`, `isAuthenticated`, `isLoading`. Al montar, restaura la sesión leyendo `localStorage` (`token`, `refresh_token`, `user`). `login()`/`logout()` escriben/limpian las mismas tres claves.

> Más detalle en la documentación privada (repositorio `bryan-agent`).

## `ProtectedRoute`

`components/common/ProtectedRoute.tsx` comprueba la sesión (`isAuthenticated`): muestra un indicador de carga mientras se restaura y redirige a `/admin/login` si no hay sesión.

> Más detalle en la documentación privada (repositorio `bryan-agent`).

## Interceptor de sesión (`services/api.ts`)

Ver [06 - Capa de Servicios (Axios)](06%20-%20Capa%20de%20Servicios%20%28Axios%29.md) para el detalle del flujo de refresco automático de token en respuestas `401`.
