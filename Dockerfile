# syntax=docker/dockerfile:1
# ---- Etapa 1: build (compila TS y genera el bundle con Vite) ----
FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

# Variables de build de Vite: se hornean en el bundle, por eso van como ARG
# y se pasan con --build-arg desde el workflow (no son secrets en runtime).
ARG VITE_API_URL
ARG VITE_APP_NAME
ENV VITE_API_URL=${VITE_API_URL}
ENV VITE_APP_NAME=${VITE_APP_NAME}

COPY . .
RUN npm run build

# SHA del commit: el workflow lo pasa para poder verificar qué versión quedó
# desplegada (GET /build-info.txt). Va después del build para no invalidar su caché.
ARG BUILD_SHA=local
RUN echo "Build completed at $(date) sha=${BUILD_SHA}" > dist/build-info.txt

# ---- Etapa 2: runtime (nginx sirviendo el build estático) ----
FROM nginx:stable-alpine AS runtime

# Host del backend en la red interna de EasyPanel. Producción usa el valor por
# defecto (bryan-backend); el workflow de test pasa bryan-backend-test para que
# el frontend de test nunca hable con el backend de producción.
ARG BACKEND_HOST=bryan-backend

COPY nginx.conf /etc/nginx/conf.d/default.conf
RUN sed -i "s#http://bryan-backend:3000#http://${BACKEND_HOST}:3000#g" /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
