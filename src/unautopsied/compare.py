"""Compare one recorded diagnosis between deaths with and without autopsy."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass

import numpy as np
import pandas as pd

from .core import Ratio, e_value, mantel_haenszel, standardised, tipping_selection, unrecorded

AGES = [18, 30, 40, 50, 60, 70, 80, 90]


def _codes(codes):
    if isinstance(codes, str):
        codes = codes.split(",")
    cleaned = tuple(c.strip().upper().replace(".", "") for c in codes if c.strip())
    if not cleaned:
        raise ValueError("give at least one ICD-10 code or prefix")
    return cleaned


@dataclass(frozen=True)
class Comparison:
    """Result of :func:`compare`."""

    diagnosis: tuple[str, ...]
    autopsied: int
    autopsied_with: int
    not_autopsied: int
    not_autopsied_with: int
    unknown_status: int
    strata: int
    ratio: Ratio
    e_value: float
    e_value_limit: float
    standardised_autopsied: float
    standardised_not: float
    ceiling: float
    tipping: float

    def as_dict(self):
        out = dict(vars(self))
        out["diagnosis"] = list(self.diagnosis)
        out["ratio"] = self.ratio.as_dict()
        return {k: _plain(v) for k, v in out.items()}

    def __str__(self):
        share = 100 * self.autopsied / max(self.autopsied + self.not_autopsied, 1)
        known = f"{self.autopsied + self.not_autopsied:,}"
        lines = [
            f"{', '.join(self.diagnosis)} in {known} deaths, {share:.1f}% autopsied, status unknown in {self.unknown_status:,}",
            f"  recorded after autopsy    {self.autopsied_with:>9,}  {100 * self.standardised_autopsied:.2f}% standardised",
            f"  recorded without autopsy  {self.not_autopsied_with:>9,}  {100 * self.standardised_not:.2f}%",
            f"  risk ratio {self.ratio.rr:.2f} (95% CI {self.ratio.low:.2f} to {self.ratio.high:.2f}), E-value {self.e_value:.1f}",
            f"  possibly unrecorded without autopsy, from 0 up to {self.ceiling:,.0f}",
            f"  nothing is missing if the autopsied truly had it {self.tipping:.1f} times as often",
        ]
        return "\n".join(lines)


def _plain(value):
    if isinstance(value, dict):
        return {k: _plain(v) for k, v in value.items()}
    if isinstance(value, (float, np.floating)):
        return float(value) if np.isfinite(value) else None
    return value


def compare(
    deaths: pd.DataFrame,
    diagnosis: str | Sequence[str],
    *,
    within: str | Sequence[str] | None = None,
    by: Sequence[str] = ("age", "sex"),
    autopsy: str = "autopsy",
    cause: str = "cause",
    age_breaks: Sequence[int] = AGES,
) -> Comparison:
    """Compare how often ``diagnosis`` is recorded with and without autopsy.

    ``diagnosis`` and ``within`` are ICD-10 prefixes. ``within`` limits the
    denominator, for example ``"I"`` for cardiovascular deaths. ``by`` lists the
    columns to stratify on, and a numeric ``age`` is cut at ``age_breaks``.
    ``autopsy`` must hold 1, 0 or missing. Rows with a missing stratum are left out.
    """
    needed = [autopsy, cause, *by]
    absent = [c for c in needed if c not in deaths]
    if absent:
        raise KeyError(f"columns not found: {', '.join(absent)}")
    codes = _codes(diagnosis)
    data = deaths[needed].copy()
    text = data[cause].fillna("").astype(str).str.upper().str.replace(".", "", regex=False)
    if within is not None:
        keep = text.str.startswith(_codes(within))
        data, text = data[keep], text[keep]
    if "age" in by and pd.api.types.is_numeric_dtype(data["age"]):
        data["age"] = pd.cut(data["age"], [*age_breaks, np.inf], right=False, labels=False)
    known = data[list(by)].notna().all(axis=1)
    data, text = data[known], text[known]
    status = pd.to_numeric(data[autopsy], errors="coerce")
    if not status.dropna().isin([0, 1]).all():
        raise ValueError(f"{autopsy} must hold 1, 0 or missing")
    unknown = int(status.isna().sum())
    data = data.assign(_y=text.str.startswith(codes).astype(int), _s=status)[status.notna()]
    if data.empty or data["_s"].nunique() < 2:
        raise ValueError("need deaths both with and without autopsy")
    if by:
        table = data.groupby([*by, "_s"], observed=True)["_y"].agg(["sum", "size"]).unstack(fill_value=0)
    else:
        table = data.assign(_all=0).groupby(["_all", "_s"])["_y"].agg(["sum", "size"]).unstack(fill_value=0)
    cells = [table[(m, s)].to_numpy() for s in (1.0, 0.0) for m in ("sum", "size")]
    a, n1, c, n0 = cells
    ratio, std = mantel_haenszel(*cells), standardised(*cells)
    limit = 1.0 if not ratio.low > 0 or ratio.low <= 1 <= ratio.high else e_value(min(ratio.low, ratio.high, key=lambda x: abs(np.log(x))))
    return Comparison(
        codes, int(n1.sum()), int(a.sum()), int(n0.sum()), int(c.sum()), unknown, len(table),
        ratio, e_value(ratio.rr), limit, std["p1"], std["p0"], unrecorded(*cells), tipping_selection(*cells),
    )  # fmt: skip
