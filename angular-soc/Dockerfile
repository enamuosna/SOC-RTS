# ── Stage 1 : Build Angular ───────────────────────────────────────
FROM node:20-alpine AS builder
WORKDIR /app

# Dépendances (couche cache : ne change que si package.json change)
COPY package.json ./
RUN npm install --legacy-peer-deps --silent

# Code source réel (node_modules/dist exclus via .dockerignore)
COPY . .
RUN npm run build -- --output-path=dist/rts-angular-soc

# ── Stage 2 : Image finale Nginx ──────────────────────────────────
FROM nginx:1.27-alpine

# Angular 17 produit la sortie dans un sous-dossier browser/
COPY --from=builder /app/dist/rts-angular-soc /usr/share/nginx/html-tmp
RUN if [ -d "/usr/share/nginx/html-tmp/browser" ]; then \
        cp -r /usr/share/nginx/html-tmp/browser/* /usr/share/nginx/html/ ; \
    else \
        cp -r /usr/share/nginx/html-tmp/* /usr/share/nginx/html/ ; \
    fi && rm -rf /usr/share/nginx/html-tmp

COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
