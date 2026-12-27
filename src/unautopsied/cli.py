"""Command line entry point."""

from __future__ import annotations

import argparse
import json
import sys

import pandas as pd

from . import __version__
from .compare import compare
from .readers import read_nchs, read_sim

ED = {"nchs": ["emergency", "dead on arrival"], "sim": ["other health unit"]}


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(
        prog="unautopsied",
        description="Compare how often a diagnosis is recorded in deaths with and without autopsy.",
    )
    parser.add_argument("file", help="NCHS or SIM file, zipped or not, or a csv with one row per death")
    parser.add_argument("diagnosis", help="ICD-10 code or prefix, several separated by commas")
    parser.add_argument("--format", choices=["nchs", "sim", "csv"], default="csv")
    parser.add_argument("--within", help="ICD-10 prefixes that limit the denominator, for example I")
    parser.add_argument("--by", default="age,sex", help="columns to stratify on (default age,sex)")
    parser.add_argument("--place", default="emergency", help="emergency, all, or place names separated by commas")
    parser.add_argument("--min-age", type=int, default=18)
    parser.add_argument("--json", action="store_true", help="print the result as JSON")
    parser.add_argument("--version", action="version", version=__version__)
    args = parser.parse_args(argv)
    try:
        if args.format == "csv":
            deaths = pd.read_csv(args.file, dtype={"cause": str})
            if "age" in deaths and pd.api.types.is_numeric_dtype(deaths["age"]):
                deaths = deaths[deaths["age"] >= args.min_age]
        else:
            places = {"emergency": ED[args.format], "all": None}.get(args.place, args.place.split(","))
            read = read_nchs if args.format == "nchs" else read_sim
            deaths = read(args.file, places=places, min_age=args.min_age)
        by = [c for c in args.by.split(",") if c]
        result = compare(deaths, args.diagnosis, within=args.within, by=by)
    except (OSError, ValueError, KeyError) as error:
        print(f"unautopsied: {error.args[0] if isinstance(error, KeyError) else error}", file=sys.stderr)
        return 2
    print(json.dumps(result.as_dict(), indent=2) if args.json else result)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
