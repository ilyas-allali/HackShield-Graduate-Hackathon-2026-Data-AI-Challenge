.DEFAULT_GOAL := start

.PHONY: start stop status logs help private-env

# .env can hold the Gemini key: keep it readable by its owner only (review L7).
private-env:
	@if [ -f .env ]; then chmod go-rwx .env; fi

start: private-env
	docker compose up --build --detach --wait
	@address=$$(docker compose port web 3000) && printf '\nClaimShield is running at http://%s\n' "$$address"

stop:
	docker compose stop

status:
	docker compose ps --all

logs:
	docker compose logs --follow --tail=100

help:
	@printf '%s\n' 'make         Build and start ClaimShield' \
		'make setup   Start the isolated judge demo (customer and investigator logins prefilled)' \
		'make stop    Stop the services and keep your data' \
		'make status  Show service status' \
		'make logs    Follow service logs (Ctrl+C to exit)'

# Gemini settings come from .env when it exists; .env.judges is read last, so its database and
# demo passwords win. The shell's POSTGRES_PASSWORD is dropped so it cannot override them.
DEMO_COMPOSE = env -u POSTGRES_PASSWORD docker compose --project-name claimshield-judges $(if $(wildcard .env),--env-file .env) --env-file .env.judges -f compose.yaml -f compose.demo.yaml

.PHONY: setup demo-stop
setup: .env.judges private-env
	$(DEMO_COMPOSE) up --build --detach --wait
	$(DEMO_COMPOSE) exec -T api python -m claimshield.portal.demo
	@address=$$($(DEMO_COMPOSE) port web 3000) && printf '\nOpen http://%s and choose a demo role to sign in.\n' "$$address"
	@sed -n 's/^DEMO_ADMIN_PASSWORD=\(.*\)/Administrator (not offered on the login page): demo-admin, password \1/p' .env.judges

.env.judges:
	@umask 077; python3 -c 'import secrets; from pathlib import Path; keys = ("POSTGRES_PASSWORD", "DEMO_ADMIN_PASSWORD", "DEMO_INVESTIGATOR_PASSWORD", "DEMO_CUSTOMER_PASSWORD"); content = "".join(k + "=" + secrets.token_hex(20) + "\n" for k in keys); Path(".env.judges").open("x").write(content + "PORTAL_PORT=3001\nAPI_PORT=8001\n")'

demo-stop: .env.judges
	$(DEMO_COMPOSE) stop

.PHONY: evaluate
evaluate:
	@python3 backend/evaluation/judge_run.py
