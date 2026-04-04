# Use Node.js 25 slim as the baseline
FROM node:25-slim

# Install system dependencies
RUN apt-get update && apt-get install -y \
    wget \
    gnupg \
    curl \
    ca-certificates \
    python3 \
    && npx playwright install-deps \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

# Install uv (high-performance python package manager)
ENV UV_INSTALL_DIR /usr/local/bin
RUN curl -LsSf https://astral.sh/uv/install.sh | sh

WORKDIR /app

# 1. Copy only manifests
COPY package*.json ./

# 2. Install Node dependencies
RUN npm install

# 3. Create Python environment and install dependencies using uv
RUN uv venv /opt/venv && \
    . /opt/venv/bin/activate && \
    uv pip install fastapi uvicorn httpx python-dotenv

# 4. Install Playwright browser
RUN npx playwright install chromium

# 5. Copy the rest of the project
COPY . .

# 6. Build the frontend for unified FastAPI serving
RUN npm run build

# Add local binaries and uv venv to the path
ENV PATH="/opt/venv/bin:/app/node_modules/.bin:${PATH}"

# Expose port 8000 for the unified FastAPI experience
EXPOSE 8000

# Run FastAPI (Unified Hub)
CMD ["uvicorn", "server.main:app", "--host", "0.0.0.0", "--port", "8000"]