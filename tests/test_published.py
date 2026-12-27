"""The published tables must give back the published estimates."""

import json
from pathlib import Path

import pandas as pd
import pytest

import unautopsied as u

ROOT = Path(__file__).resolve().parent.parent


@pytest.mark.parametrize("country, table", [("us", "united_states"), ("brazil", "brazil")])
@pytest.mark.parametrize(
    "column, within, key",
    [
        ("dissection", "cardiovascular", "cv|AD"),
        ("embolism", "cardiovascular", "cv|PE"),
        ("brain_haemorrhage", "cardiovascular", "cv|ICH"),
        ("lung_cancer", "deaths", "natural|LUNGCA"),
    ],
)
def test_ratio(country, table, column, within, key):
    deaths = pd.read_csv(ROOT / "data" / f"{table}.csv")
    known = deaths[deaths.autopsy != "unknown"]
    wide = known.pivot_table(
        index=["year", "age", "sex"], columns="autopsy", values=[column, within], aggfunc="sum", fill_value=0
    )
    ratio = u.mantel_haenszel(*[wide[c][a] for a in ("yes", "no") for c in (column, within)])
    published = json.loads((ROOT / "results" / f"{country}.json").read_text(encoding="utf8"))["rr"][key]
    assert (ratio.rr, ratio.low, ratio.high) == pytest.approx((published["rr"], published["low"], published["high"]))
    assert wide[column]["yes"].sum() == published["d1"]


def test_the_exploratory_year_is_left_out():
    for table in ("united_states", "brazil"):
        assert 2019 not in set(pd.read_csv(ROOT / "data" / f"{table}.csv").year)
