## Alcance
- Extender la página pública de detalle de propiedad para mostrar toda la información disponible y el mapa embebido a partir de la URL de Google Maps/latitud-longitud.
- Mantener el estilo y patrones actuales (Tailwind + lucide-react), reutilizando el carrusel existente.

## Datos y Endpoint
- Usar GET /properties/public/:id ya existente; la respuesta contiene: advisor, files (imágenes/documentos), y campos numéricos.
- Imágenes y documentos: consumir vía /api/public/files/:id (ya funciona en la página actual).

## Secciones UI
1. Encabezado
- Título con dirección, código visible como badge.
- Botón volver a “/propiedades”.

2. Carrusel de Imágenes
- Reutilizar el carrusel presente.
- Mostrar indicadores y navegación existente.

3. Información General
- Tipo, estado, propietario (si aplica), zona, topografía, años construcción.
- Áreas: construcción y terreno.
- Servicios básicos: listar array basicServices (manejar string JSON vs array).

4. Precios
- Precio, min/max, comisión y precio de venta si existe.

5. Documentos
- Listar archivos con fileType=document y botón Descargar (usa URL pública).

6. Redes Sociales
- Mostrar enlaces si existen: facebookUrl, tiktokUrl, instagramUrl, youtubeUrl.

7. Asesor
- Nombre y datos de contacto del asesor (firstName, lastName, email, phone).

8. Mapa
- Insertar iframe de Google Maps responsive (aspect ratio 16:9):
- Construcción de URL embebida:
  - Si hay latitude y longitude: https://www.google.com/maps?q=<lat>,<lng>&hl=es&z=15&output=embed
  - Si solo hay locationUrl: intentar normalizar a formato embed; si no se puede, mostrar enlace externo “Ver en Google Maps”.

## Estructura Técnica
- Archivo a actualizar: frontend/src/pages/public/PropertyDetailPage.tsx
- Añadir helper buildMapsEmbedUrl(locationUrl, latitude, longitude) local a la página.
- Renderizar nuevas secciones bajo el contenedor principal, manteniendo la grilla existente.
- Usar clases Tailwind ya utilizadas (bg-white, rounded-xl, shadow-sm, grid, text-*, etc.).

## Consideraciones
- Internacionalización: mantener textos en español.
- Formateo números: usar Number(...).toLocaleString() como ya en precio.
- Robustez datos: condicionalmente mostrar secciones si el campo existe.
- Accesibilidad: alt en imágenes, títulos semánticos.

## Resultado
- Vista unificada y completa de la propiedad: multimedia, detalles, precios, documentos, asesor y mapa embebido.
- Sin cambios en backend.

¿Confirmas que avance con estos cambios en PropertyDetailPage.tsx?