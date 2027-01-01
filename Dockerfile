# One small Node server: the game + the live rooms. Coolify: build pack "Dockerfile", port 80.
# Rooms live in memory, so run exactly one copy.
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production DROP_TO=node
COPY server.js index.html manifest.json sw.js ./
COPY css ./css
COPY js ./js
COPY vendor ./vendor
COPY fonts ./fonts
COPY icons ./icons
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s CMD wget -q -O /dev/null http://127.0.0.1:80/healthz || exit 1
CMD ["node", "server.js"]
