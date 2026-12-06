.DEFAULT_GOAL := help

IMAGE_NAME      ?= labcabrera/rmu-mfe-core
IMAGE_TAG       ?= local
PLATFORMS       ?= linux/amd64,linux/arm64
SHARED_LIB_DIR  ?= ../rmu-react-shared-lib
SHARED_LIB_NAME ?= @labcabrera-rmu/rmu-react-shared-lib
REMOTE          ?= origin
MASTER_BRANCH   ?= master
DEVELOP_BRANCH  ?= develop
RELEASE_BUMP    ?=

export IMAGE_NAME IMAGE_TAG SHARED_LIB_DIR

COMPOSE := docker compose --profile application

##@ General

.PHONY: help
help: ## Show the available targets
	@awk 'BEGIN {FS = ":.*## "} /^##@ / {printf "\n%s\n", substr($$0, 5); next} /^[a-zA-Z0-9_-]+:.*## / {printf "  %-20s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

##@ Build

.PHONY: build lint format typecheck check clean create-image push-image _shared-lib-linked _shared-lib-checkout
build: _shared-lib-linked ## Build the production bundle into dist/
	pnpm run build

lint: ## Run ESLint without changing files
	pnpm run lint

format: ## Format the source code with Prettier
	pnpm run format

typecheck: _shared-lib-linked ## Type-check the sources
	pnpm run typecheck

check: lint typecheck ## Run what CI checks before the build: lint and types

clean: ## Remove the build output
	rm -rf dist

create-image: _shared-lib-checkout ## Build the nginx image as IMAGE_NAME:IMAGE_TAG, with the shared lib of SHARED_LIB_DIR
	docker build --build-context shared-lib="$(SHARED_LIB_DIR)" --tag "$(IMAGE_NAME):$(IMAGE_TAG)" .

push-image: _shared-lib-checkout ## Build the image for PLATFORMS and push it as IMAGE_NAME:IMAGE_TAG
	docker buildx build --platform "$(PLATFORMS)" --build-context shared-lib="$(SHARED_LIB_DIR)" --tag "$(IMAGE_NAME):$(IMAGE_TAG)" --push .

# The shared lib is not on npm: package.json declares it as link:../rmu-react-shared-lib, so its dist/ has to be
# built before this project compiles.
_shared-lib-linked:
	@test -e "node_modules/$(SHARED_LIB_NAME)/dist/index.js" || { echo "$(SHARED_LIB_NAME) is not built or installed. Run 'make dev-link-shared-lib' first." >&2; exit 1; }

_shared-lib-checkout:
	@test -f "$(SHARED_LIB_DIR)/package.json" || { echo "Missing $(SHARED_LIB_DIR). Set SHARED_LIB_DIR to your rmu-react-shared-lib checkout." >&2; exit 1; }

##@ Local execution

.PHONY: compose-up compose-down compose-logs compose-ps
compose-up: _shared-lib-checkout ## Build the image and start the remote on the rmu-platform network, where the gateway serves it
	$(COMPOSE) up --build --detach

compose-down: ## Stop and remove the local container
	$(COMPOSE) down

compose-logs: ## Follow the logs of the local container
	$(COMPOSE) logs --follow

compose-ps: ## Show the local container and its status
	$(COMPOSE) ps

##@ Development

.PHONY: dev-start dev-link-shared-lib
dev-start: _shared-lib-linked ## Start the dev server with hot reload (needs .env, copied from .env.example)
	@test -f .env || test -f .env.development || { echo "Missing .env. Copy .env.example to .env." >&2; exit 1; }
	pnpm run start:live

dev-link-shared-lib: _shared-lib-checkout ## Build the rmu-react-shared-lib checkout of SHARED_LIB_DIR and install it as the link: dependency
	@test -d "$(SHARED_LIB_DIR)/node_modules" || pnpm --dir "$(SHARED_LIB_DIR)" install --frozen-lockfile
	pnpm --dir "$(SHARED_LIB_DIR)" run build
	pnpm install

##@ Release

.PHONY: release-create
release-create: ## Release develop to master with semantic-release and move develop to the next -SNAPSHOT. Optional RELEASE_BUMP=patch|minor|major
	REMOTE="$(REMOTE)" MASTER_BRANCH="$(MASTER_BRANCH)" DEVELOP_BRANCH="$(DEVELOP_BRANCH)" RELEASE_BUMP="$(RELEASE_BUMP)" scripts/create-release.sh
