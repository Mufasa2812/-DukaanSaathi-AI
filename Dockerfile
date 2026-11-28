FROM node:22-alpine
ENV NODE_ENV=production PORT=3000 DATA_FILE=/app/data/store.json
WORKDIR /app
COPY package.json ./
COPY server.mjs ./
COPY public ./public
RUN mkdir -p /app/data && chown -R node:node /app
USER node
EXPOSE 3000
CMD ["node","server.mjs"]
