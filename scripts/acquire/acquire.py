"""
Radar data acquisition CLI (offline only). Downloads and catalogues source
files; it never aggregates, filters or analyses them.

    .venv/Scripts/python scripts/acquire/acquire.py <source> [--dry-run] [--limit N] [--start YYYY-MM-DD] [--end YYYY-MM-DD] [--confirm-bulk]

Sources: maiac, imerg_daily, aeronet, apims, firms, all
  --dry-run       metadata only: list what would be downloaded and its size
  --limit N       download at most N files (sample / test run)
  --confirm-bulk  allow downloads estimated above 2 GB
Re-running the same command resumes: files already in the manifest with a
matching size are skipped. See docs/data-sources.md.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

import nasa  # noqa: E402
import web  # noqa: E402
from common import get_logger, load_config  # noqa: E402

SOURCES = {
    "maiac": nasa.acquire_maiac,
    "imerg_daily": nasa.acquire_imerg_daily,
    "aeronet": web.acquire_aeronet,
    "apims": web.acquire_apims,
    "firms": web.acquire_firms,
}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("source", choices=[*SOURCES, "all"])
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--limit", type=int)
    parser.add_argument("--start")
    parser.add_argument("--end")
    parser.add_argument("--confirm-bulk", action="store_true")
    args = parser.parse_args()

    cfg = load_config()
    start = args.start or cfg["study"]["start"]
    end = args.end or cfg["study"]["end"]
    nasa.confirm_bulk(args.confirm_bulk)
    for name in (SOURCES if args.source == "all" else [args.source]):
        logger = get_logger(name)
        logger.info("=== %s %s..%s%s%s", name, start, end, " (dry run)" if args.dry_run else "", f" limit={args.limit}" if args.limit else "")
        try:
            SOURCES[name](cfg, start, end, dry_run=args.dry_run, limit=args.limit, logger=logger)
        except nasa.BulkNotConfirmed as exc:
            logger.error("%s", exc)
        except SystemExit as exc:
            logger.error("%s", exc)


if __name__ == "__main__":
    main()
