FROM node:22-bookworm-slim AS production-dependencies

WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev

FROM node:22-bookworm-slim AS runtime

ENV NODE_ENV=production \
	PORT=8080

WORKDIR /app
COPY --from=production-dependencies --chown=node:node /app/backend/node_modules ./backend/node_modules
COPY --chown=node:node backend/server.js backend/auth-middleware.js backend/firebase-admin.js backend/firestore-data.js backend/job-applications.js backend/career-goals.js backend/resume-skills.js backend/community-posts.js backend/community-data.js ./backend/
COPY --chown=node:node index.html style.css script.js auth.js authenticated-api.mjs application-filters.mjs firebase-config.js ./

WORKDIR /app/backend
USER node

EXPOSE 8080

CMD ["node", "server.js"]
