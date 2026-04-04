IMAGE_APP := editor-plus-plus
CONTAINER_NAME := editor-plus-plus-dev
# Use the apple container CLI as the primary binary
CONTAINER_BIN := container

.PHONY: all build dev shell stop clean logs test

all: build

build:
	@echo '🔨 Building with Apple Container CLI...'
	$(CONTAINER_BIN) build -t $(IMAGE_APP) .

dev:
	@echo '🚀 Starting editor-plus-plus on port 3000...'
	$(CONTAINER_BIN) run -it --rm \
		--name $(CONTAINER_NAME) \
		-p 3000:3000 \
		-v "$(PWD):/app" \
		-v /app/node_modules \
		$(IMAGE_APP)

test:
	@echo '🧪 Running Playwright test suite...'
	$(CONTAINER_BIN) run -it --rm \
		-v "$(PWD):/app" \
		-v /app/node_modules \
		$(IMAGE_APP) npm run test

shell:
	$(CONTAINER_BIN) run -it --rm \
		-v "$(PWD):/app" \
		-v /app/node_modules \
		$(IMAGE_APP) bash

stop:
	-$(CONTAINER_BIN) stop $(CONTAINER_NAME)

clean: stop
	-$(CONTAINER_BIN) image rm $(IMAGE_APP)