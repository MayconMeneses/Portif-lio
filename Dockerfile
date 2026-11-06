# Serviço do site MM System Creator (independente do Painel Master).
# node:24-slim: mesma versão principal do desenvolvimento (o `node:sqlite` muda entre versões) e glibc, que é o que
# os binários pré-compilados do `sharp` precisam (alpine NÃO serve).
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Prefixo do site: o MESMO valor vale para o build (Vite) e para a execução. "/marca" (padrão) ou "/" para a raiz do domínio.
ARG SITE_BASE=/marca
ENV SITE_BASE=$SITE_BASE
RUN npm run build

FROM node:24-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production PORT=4414 SITE_DATA_DIR=/data SITE_DIST_DIR=/app/dist TRUST_PROXY=true
ARG SITE_BASE=/marca
ENV SITE_BASE=$SITE_BASE
ARG GIT_COMMIT=unknown
ENV GIT_COMMIT=$GIT_COMMIT
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY server ./server
# O servidor importa módulos puros compartilhados com o front (tema e prefixo): sem esta pasta o serviço não sobe.
COPY src/shared ./src/shared
COPY tsconfig.server.json ./
# A pasta do volume precisa existir e ser do usuário "node" ANTES do USER node: se ela não existir na imagem, o Docker
# cria o ponto de montagem como root e todo envio de imagem em produção falharia com EACCES.
RUN mkdir -p /data/media && chown -R node:node /data /app/server
USER node
EXPOSE 4414
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 CMD node -e "fetch('http://127.0.0.1:4414'+(process.env.SITE_BASE==='/'?'':(process.env.SITE_BASE||'/marca'))+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "--disable-warning=ExperimentalWarning", "--import", "tsx", "server/index.ts"]
