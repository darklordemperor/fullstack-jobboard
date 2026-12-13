FROM node:20-alpine AS base

WORKDIR /app

ENV NEXT_TELEMETRY_DISABLED=1

COPY package*.json ./
RUN npm ci

COPY . .

EXPOSE 3000

CMD ["npm", "run", "dev", "--", "--hostname", "0.0.0.0"]

FROM base AS release
ENV NEXT_INTERNAL_API_URL=http://laravel-api:80
RUN npm run build
CMD ["npm", "run", "start", "--", "--hostname", "0.0.0.0"]

FROM base AS development
