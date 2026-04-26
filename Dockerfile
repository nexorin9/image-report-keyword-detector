# Build stage
FROM node:20-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy source code
COPY tsconfig.json ./
COPY src/ ./src/
COPY rules/ ./rules/
COPY data/ ./data/
COPY config/ ./config/
COPY web/ ./web/
COPY api/ ./api/

# Build TypeScript
RUN npm run build

# Production stage
FROM node:20-alpine

WORKDIR /app

# Install tesseract.js peer dependency (OCR备用依赖，当前不用)
RUN apk add --no-cache tesseract-ocr

# Copy package files
COPY package*.json ./

# Install production dependencies only
RUN npm ci --only=production && npm cache clean --force

# Copy built files from builder
COPY --from=builder /app/dist/ ./dist/
COPY --from=builder /app/rules/ ./rules/
COPY --from=builder /app/data/ ./data/
COPY --from=builder /app/config/ ./config/
COPY --from=builder /app/web/ ./web/
COPY --from=builder /app/api/ ./api/

# Copy entrypoint script
COPY docker-entrypoint.sh /

# Create output directory
RUN mkdir -p /app/output

# Expose port for API server (optional)
EXPOSE 3000

# Set entrypoint
ENTRYPOINT ["/docker-entrypoint.sh"]
CMD ["node", "dist/cli.js", "--help"]