# Cloud Run image: zero dependencies, the same server used for local development.
FROM node:22-slim
WORKDIR /app
COPY . .
ENV NODE_ENV=production PORT=8080
EXPOSE 8080
USER node
CMD ["node", "dev-server.mjs"]
