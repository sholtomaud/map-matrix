IMAGE_APP := editor-plus-plus
CONTAINER_NAME := editor-plus-plus-dev
CONTAINER_BIN := container

.PHONY: all build build-ui dev shell stop clean logs test install check clean-volumes

all: build build-ui

build:
	@echo '🔨 Building with Apple Container CLI...'
	$(CONTAINER_BIN) build -t $(IMAGE_APP) .

build-ui:
	@echo '📦 Building UI inside container...'
	$(CONTAINER_BIN) run -it --rm \
		-v "$(PWD):/app" \
		-v node_modules_cache:/app/node_modules \
		$(IMAGE_APP) npm run build

dev:
	@echo '🚀 Starting Matrix Studio (Unified Hub) on port 8000...'
	$(CONTAINER_BIN) run -it --rm \
		--name $(CONTAINER_NAME) \
		-p 8000:8000 \
		-v "$(PWD):/app" \
		-v node_modules_cache:/app/node_modules \
		$(IMAGE_APP) uvicorn server.main:app --host 0.0.0.0 --port 8000

test:
	@echo '🧪 Running Playwright test suite...'
	$(CONTAINER_BIN) run -it --rm \
		-v "$(PWD):/app" \
		-v node_modules_cache:/app/node_modules \
		$(IMAGE_APP) npm run test

check:
	@echo '🔍 Running Type Check...'
	$(CONTAINER_BIN) run -it --rm \
		-v "$(PWD):/app" \
		-v node_modules_cache:/app/node_modules \
		$(IMAGE_APP) npm run check

install:
	@echo '📦 Installing dependencies in container...'
	$(CONTAINER_BIN) run -it --rm \
		-v "$(PWD):/app" \
		-v node_modules_cache:/app/node_modules \
		$(IMAGE_APP) npm install

shell:
	$(CONTAINER_BIN) run -it --rm \
		-v "$(PWD):/app" \
		-v node_modules_cache:/app/node_modules \
		$(IMAGE_APP) bash

stop:
	-$(CONTAINER_BIN) stop $(CONTAINER_NAME)

clean-volumes:
	-$(CONTAINER_BIN) volume rm node_modules_cache
	-$(CONTAINER_BIN) volume prune

clean: stop clean-volumes
	-$(CONTAINER_BIN) image rm $(IMAGE_APP)