.DEFAULT_GOAL := help
.PHONY: help install dev build preview test test-watch typecheck lint format format-check check ci clean

help: ## Muestra esta ayuda
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-15s\033[0m %s\n", $$1, $$2}'

install: ## Instala las dependencias
	npm install

dev: ## Arranca el servidor de desarrollo (HMR)
	npm run dev

build: ## Typecheck + build de producción a dist/
	npm run build

preview: ## Sirve el build de producción localmente
	npm run preview

test: ## Corre la suite de tests una vez
	npm run test

test-watch: ## Corre los tests en modo watch
	npm run test:watch

typecheck: ## Typecheck estricto sin emitir
	npm run typecheck

lint: ## Lint con ESLint
	npm run lint

format: ## Formatea el código con Prettier
	npm run format

format-check: ## Verifica el formato sin modificar archivos
	npm run format:check

check: typecheck lint format-check test ## Corre typecheck + lint + format:check + test

ci: install check build ## Pipeline completo de CI: install, check y build

clean: ## Elimina dist/ y node_modules/
	rm -rf dist node_modules
