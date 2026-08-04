FROM --platform=linux/amd64 node:22-bookworm

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

ENV MOCK_ONLY=true
ENV PORT=3000

EXPOSE 3000

CMD ["sh", "-c", "npm run start:web"]
