FROM node:18-alpine

WORKDIR /app

# Copy source code first
COPY . .

# Install **all** dependencies (no --production flag)
RUN npm install

# Expose the port the app runs on
EXPOSE 3000

ENV NODE_ENV=production

# Start the server
CMD ["node", "server.js"]