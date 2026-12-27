---
tags: [documentacion, frontend, moc]
fase: MVP
estado: vigente
---

# Índice — Frontend

React 19 + React Router 6 + TailwindCSS + Axios, servido con Vite.

- [01 - Estructura y Stack](01%20-%20Estructura%20y%20Stack.md)
- [02 - Rutas y Navegación](02%20-%20Rutas%20y%20Navegaci%C3%B3n.md)
- [03 - Autenticación en Cliente](03%20-%20Autenticaci%C3%B3n%20en%20Cliente.md)
- [04 - Páginas Admin](04%20-%20P%C3%A1ginas%20Admin.md)
- [05 - Páginas Públicas](05%20-%20P%C3%A1ginas%20P%C3%BAblicas.md)
- [06 - Capa de Servicios (Axios)](06%20-%20Capa%20de%20Servicios%20%28Axios%29.md)

Ver también: [02 - Arquitectura General](https://github.com/MClaudio/bryan-realstate-back/blob/dev/docs/general/02%20-%20Arquitectura%20General.md)

> Los documentos numerados describen el estado del 2026-08-10 (Fase 1). Si algo no coincide con el código, manda el código.

## Planes

- [Vista pública de propiedad con mapa](planes/Vista%20P%C3%BAblica%20de%20Propiedad%20con%20Mapa.md)
- [Rediseño del listado público de propiedades](planes/plan_20260206_045529.md)

## Otros repositorios

- [`bryan-realstate-back`](https://github.com/MClaudio/bryan-realstate-back/blob/dev/docs/README.md): contexto del proyecto, arquitectura general, modelo de datos y API.
- `bryan-agent` (privado): flujos de n8n, seguridad, propuestas de mejora y notas de decisiones.

## Skills de Claude

Están en [`.claude/skills/`](../.claude/skills) y [`.agents/skills/`](../.agents/skills). `skills-lock.json` guarda el origen de las instaladas con la CLI `skills`.

`design-taste-frontend` pesa 118 MB, así que no está en git. Para instalarla en una computadora nueva, desde la raíz de este repositorio:

```bash
git init /tmp/taste-skill
git -C /tmp/taste-skill config core.longpaths true
git -C /tmp/taste-skill fetch --depth 1 https://github.com/Leonxlnx/taste-skill bada7b70eb0c0f0d59ebfeac5c3022d54646b0eb
git -C /tmp/taste-skill checkout FETCH_HEAD
cp -r /tmp/taste-skill/skills/taste-skill .claude/skills/design-taste-frontend
```
