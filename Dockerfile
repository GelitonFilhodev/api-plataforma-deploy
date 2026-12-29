# API da Plataforma de Deploy (NestJS / ESM)
# Build: docker build -t plataforma-api:local .

FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY tsconfig*.json nest-cli.json ./
COPY src ./src
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
# git e docker-cli são usados pelo DeploymentProcessor (clone + build/push da imagem)
RUN apk add --no-cache git docker-cli
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=builder /app/dist ./dist
EXPOSE 3000
CMD ["node", "dist/main.js"]
