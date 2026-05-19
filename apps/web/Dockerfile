FROM node:22-alpine
WORKDIR /app

RUN apk add --no-cache openssl

COPY package.json ./
COPY prisma ./prisma
RUN npm install

COPY . .

# Dummy URL for build-time type checks only; runtime uses compose env.
ARG DATABASE_URL=postgresql://constrained:constrained@postgres:5432/constrained_planner?schema=public
ENV DATABASE_URL=${DATABASE_URL}

RUN npm run build

EXPOSE 3000
ENV HOSTNAME=0.0.0.0
ENV NODE_ENV=production
CMD ["npm", "start"]
