FROM node:22-alpine

WORKDIR /app

# Instalar solo dependencias de producción
COPY package.json ./
RUN npm install --omit=dev

# Copiar código fuente del backend
COPY src ./src

EXPOSE 3000

CMD ["node", "src/server.js"]
