.PHONY: up up-local-ai down test test-api test-ai test-connectors lint

python_for = $(or $(firstword $(wildcard apps/$(1)/.venv/bin/python apps/$(1)/.venv/Scripts/python.exe)),python)
app_python = $(if $(filter python,$(call python_for,$(1))),python,./$(patsubst apps/$(1)/%,%,$(call python_for,$(1))))

up:
	docker compose -f infra/docker-compose.yml up -d --build

up-local-ai:
	docker compose -f infra/docker-compose.yml --profile local-ai up -d --build

down:
	docker compose -f infra/docker-compose.yml down

test-api:
	cd apps/api && $(call app_python,api) -m pytest

test-ai:
	cd apps/ai && $(call app_python,ai) -m pytest

test-connectors:
	cd apps/connectors && $(call app_python,connectors) -m pytest

test: test-api test-ai test-connectors

lint:
	cd apps/api && $(call app_python,api) -m ruff check src tests
	cd apps/ai && $(call app_python,ai) -m ruff check src tests
	cd apps/connectors && $(call app_python,connectors) -m ruff check src tests
