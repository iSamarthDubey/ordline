.PHONY: up up-local-ai down test test-api test-ai test-connectors lint

up:
	docker compose -f infra/docker-compose.yml up -d --build

up-local-ai:
	docker compose -f infra/docker-compose.yml --profile local-ai up -d --build

down:
	docker compose -f infra/docker-compose.yml down

test-api:
	cd apps/api && pytest

test-ai:
	cd apps/ai && pytest

test-connectors:
	cd apps/connectors && pytest

test: test-api test-ai test-connectors

lint:
	cd apps/api && ruff check src tests
	cd apps/ai && ruff check src tests
	cd apps/connectors && ruff check src tests
