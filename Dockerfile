# Use Node.js 25 slim as the baseline
FROM node:25-slim

# Install system dependencies for Playwright
# Apple's 'container' tool runs these in a lightweight Linux VM
RUN apt-get update && apt-get install -y \
    wget \
    gnupg \
    && npx playwright install-deps \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# 1. Copy only manifests to cache the 'npm ci' layer
COPY package*.json ./

# 2. Install dependencies (npm ci is faster and more reliable for containers)
RUN npm ci

# 3. Install the specific browser binary
RUN npx playwright install chromium

# 4. Copy the rest of the project (after dependencies are baked in)
COPY . .

# Add local binaries to the path
ENV PATH /app/node_modules/.bin:$PATH

EXPOSE 3000

# Vite needs '--host' to be reachable from your Mac's browser
CMD ["npm", "run", "dev", "--", "--host"]