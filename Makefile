IMAGE_APP := editor-plus-plus
CONTAINER_NAME := editor-plus-plus-dev
CONTAINER_BIN := $(shell command -v container 2> /dev/null || echo docker)

.PHONY: all build dev shell stop clean logs test

all: build

build:
	@echo "🔨 Building App image '$(IMAGE_APP)'..."
	$(CONTAINER_BIN) build -t "$(IMAGE_APP)" -f Dockerfile .
	@echo "✅ App build complete."

dev:
	@if [ -z "$$($(CONTAINER_BIN) images -q $(IMAGE_APP))" ]; then $(MAKE) build; fi
	@echo "🚀 Starting development server with Hot Reload..."
	$(CONTAINER_BIN) run -it --rm \
		--publish 3000:3000 \
		-v "$(PWD):/app" \
		-v /app/node_modules \
		--name "$(CONTAINER_NAME)" \
		"$(IMAGE_APP)"

shell:
	@echo "🐚 Entering shell..."
	$(CONTAINER_BIN) run -it --rm \
		-v "$(PWD):/app" \
		-v /app/node_modules \
		"$(IMAGE_APP)" bash

test:
	@if [ -z "$$($(CONTAINER_BIN) images -q $(IMAGE_APP))" ]; then $(MAKE) build; fi
	@echo "🧪 Running tests in container..."
	$(CONTAINER_BIN) run -it --rm \
		-v "$(PWD):/app" \
		-v /app/node_modules \
		"$(IMAGE_APP)" npm run test

stop:
	@echo "🛑 Stopping any running containers..."
	-$(CONTAINER_BIN) stop "$(CONTAINER_NAME)" 2>/dev/null || true

clean: stop
	@echo "🧹 Removing images..."
	-$(CONTAINER_BIN) rmi "$(IMAGE_APP)" 2>/dev/null || true

logs:
	$(CONTAINER_BIN) logs --follow "$(CONTAINER_NAME)"
