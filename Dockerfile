# The game's server (spec 09-03), built on the owner's machine by `make server`. It holds only the
# server's code and the rules it shares with the game; the data, the pepper and every secret stay
# in the data folder the container mounts at /data. It runs as the server user (compose.yaml).
FROM node:24-slim
WORKDIR /app
COPY package.json ./
# The one runtime package the server needs is `ws` (live play, spec 14-02), pinned exactly in
# package.json; the game's own packages come along but nothing runs them here.
RUN npm install --omit=dev --ignore-scripts --no-package-lock --no-audit --no-fund && npm cache clean --force
COPY server ./server
COPY src/game ./src/game
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8787 TABLETOP_RACERS_DATA=/data
EXPOSE 8787
CMD ["node", "server/main.js"]
