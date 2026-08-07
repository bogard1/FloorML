.DEFAULT_GOAL := help
.PHONY: help install dev build preview test test-watch typecheck lint format format-check check ci clean

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-15s\033[0m %s\n", $$1, $$2}'

install: ## Install dependencies
	npm install

dev: ## Start the dev server (HMR)
	npm run dev

build: ## Typecheck + production build to dist/
	npm run build

preview: ## Serve the production build locally
	npm run preview

test: ## Run the test suite once with a coverage report
	npm run test

test-watch: ## Run tests in watch mode
	npm run test:watch

typecheck: ## Strict typecheck, no emit
	npm run typecheck

lint: ## Lint with ESLint
	npm run lint

format: ## Format the code with Prettier
	npm run format

format-check: ## Check formatting without modifying files
	npm run format:check

check: typecheck lint format-check test ## Run typecheck + lint + format:check + test

ci: install check build ## Full CI pipeline: install, check, and build

clean: ## Remove dist/ and node_modules/
	rm -rf dist node_modules
