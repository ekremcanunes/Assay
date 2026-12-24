# Stage 1: Build
FROM node:24-alpine AS build
WORKDIR /app
# Bağımlılık katmanı: yalnızca package*.json değişince yeniden çalışır
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stage 2: Runtime
FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
# 00-: nginx conf.d'yi ada göre okur; log biçimi default.conf'tan önce tanımlanmalı
COPY nginx.log.conf /etc/nginx/conf.d/00-log.conf
COPY nginx.conf /etc/nginx/conf.d/default.conf
