---
tags: [documentacion, frontend]
fase: MVP
estado: vigente
---

# Capa de Servicios (Axios)

`services/api.ts` centraliza el cliente HTTP (`baseURL` desde `VITE_API_URL`, default `http://localhost:3000/api`).

## Interceptor de request

Adjunta `Authorization: Bearer <token>` leyendo primero `localStorage`, luego `sessionStorage` como respaldo.

## Interceptor de response — refresco automático

```mermaid
sequenceDiagram
  participant FE as Página/Componente
  participant API as api.ts (Axios)
  participant BE as Backend

  FE->>API: request con token expirado
  API->>BE: request original
  BE-->>API: 401
  API->>API: ¿es ruta de auth? ¿ya se reintentó?
  API->>BE: POST /auth/refresh (deduplicado con refreshPromise)
  alt refresh OK
    BE-->>API: nuevo access_token
    API->>BE: reintenta request original con nuevo token
    BE-->>FE: respuesta
  else refresh falla
    API->>API: limpia sesión, toast "sesión expirada", redirige a /admin/login
  end
```

Puntos de diseño correctos a destacar:
- **Deduplicación de refresh** (`refreshPromise` compartido): si varias peticiones fallan con 401 al mismo tiempo, solo se dispara un `POST /auth/refresh`, no uno por petición.
- Evita bucle de reintentos con la bandera `_retry` por request.
- No reintenta sobre las propias rutas de auth (`AUTH_ROUTES`), evitando recursión.

Este patrón es sólido y debería documentarse como referencia para cualquier nuevo cliente HTTP que se agregue al proyecto (por ejemplo, si la Fase 2 añade un chat de cliente en el frontend).
