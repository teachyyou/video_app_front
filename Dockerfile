# ===== 1) Build (glibc) =====
FROM node:22-bookworm-slim AS build
WORKDIR /app

# Кладём только манифест, не тащим старый lock
COPY package.json ./
# (Важно) Если у тебя лежит package-lock.json — не копируй его,
# либо удали из репо/добавь в .dockerignore, чтобы не конфликтовал.

# Чистая установка создаст свежий lock под твои версии
RUN npm install

# Кладём остальной код и собираем
COPY . .
RUN npm run build

# ===== 2) Runtime (nginx на Alpine) =====
FROM nginx:1.27-alpine
COPY --from=build /app/dist /usr/share/nginx/html
# Если у тебя есть свой nginx.conf, раскомментируй следующую строку:
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
