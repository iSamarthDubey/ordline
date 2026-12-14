"""CLI entrypoint for outbound accounting connectors."""

import argparse
import asyncio
import json
import logging

from src.core.api_client import ApiClient
from src.core.runner import ConnectorRunner, ConnectorSettings
from src.tally.connector import TallyPrimeConnector


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="connector",
        description="Outbound bridge for TallyPrime XML Server.",
    )
    parser.add_argument(
        "command",
        choices=["doctor", "sync-ledgers", "flush-pending", "run-once", "watch"],
        help="Bridge action to execute.",
    )
    parser.add_argument("--client-id", type=int, default=None)
    parser.add_argument("--company", type=str, default=None)
    parser.add_argument("--limit", type=int, default=None)
    parser.add_argument("--interval", type=float, default=None)
    return parser


async def _run(args: argparse.Namespace) -> int:
    settings = ConnectorSettings()
    client_id = args.client_id or settings.CLIENT_ID
    company = args.company or settings.TALLY_COMPANY_NAME
    limit = args.limit or settings.BATCH_LIMIT
    interval = args.interval or settings.POLL_INTERVAL_SECONDS

    api = ApiClient(base_url=settings.API_URL, api_token=settings.API_TOKEN)
    connector = TallyPrimeConnector(tally_url=settings.TALLY_XML_URL)
    runner = ConnectorRunner(api=api, connector=connector)

    if args.command == "doctor":
        health = await connector.healthcheck(company_name=company or None)
        print(health.model_dump_json(indent=2))
        return 0 if health.reachable else 1

    if args.command == "sync-ledgers":
        if not company:
            raise ValueError("Provide --company or set TALLY_COMPANY_NAME.")
        count = await runner.sync_ledgers_once(client_id=client_id, company_name=company)
        print(json.dumps({"client_id": client_id, "synced_ledgers": count}))
        return 0

    if args.command == "flush-pending":
        report = await runner.flush_pending_once(client_id=client_id, limit=limit)
        print(report.model_dump_json(indent=2))
        return 0

    if args.command == "run-once":
        if not company:
            raise ValueError("Provide --company or set TALLY_COMPANY_NAME.")
        report = await runner.run_full_cycle(
            client_id=client_id, company_name=company, limit=limit
        )
        print(report.model_dump_json(indent=2))
        return 0

    await runner.watch(
        client_id=client_id,
        company_name=company,
        poll_interval_seconds=interval,
        limit=limit,
    )
    return 0


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    args = build_parser().parse_args()
    return asyncio.run(_run(args))


if __name__ == "__main__":
    raise SystemExit(main())
