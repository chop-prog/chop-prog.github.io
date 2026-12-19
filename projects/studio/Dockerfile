FROM node:24-slim AS build
WORKDIR /app/projects/studio
COPY package*.json ./
RUN npm ci
COPY *.ts *.tsx *.html *.css *.mjs tsconfig.json ./
RUN npm run build && npm prune --omit=dev
FROM node:24-slim
WORKDIR /app/projects/studio
COPY --from=build /app/projects/studio/build ./build
COPY --from=build /app/projects/studio/node_modules ./node_modules
COPY --from=build /app/src/apps /app/src/apps
USER node
CMD ["node","build/server.mjs"]
