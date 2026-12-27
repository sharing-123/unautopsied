"""Stratified comparison of a recorded diagnosis between examined and unexamined deaths.

Every function takes four aligned count arrays, one entry per stratum.
a, n1 are recorded diagnoses and deaths among the autopsied.
c, n0 are the same among the deaths without autopsy.
"""

from __future__ import annotations

import math
from dataclasses import asdict, dataclass

import numpy as np

Z = 1.959963984540054


def _tables(a, n1, c, n0):
    arrays = [np.asarray(x, dtype=float).ravel() for x in (a, n1, c, n0)]
    if len({x.size for x in arrays}) != 1:
        raise ValueError("a, n1, c and n0 must have the same number of strata")
    a, n1, c, n0 = arrays
    if any((~np.isfinite(x)).any() or (x < 0).any() for x in arrays):
        raise ValueError("counts must be finite and non-negative")
    if (a > n1).any() or (c > n0).any():
        raise ValueError("a stratum records more diagnoses than deaths")
    return a, n1, c, n0


@dataclass(frozen=True)
class Ratio:
    """A risk ratio with its 95% confidence limits."""

    rr: float
    low: float
    high: float

    def as_dict(self):
        return asdict(self)


def mantel_haenszel(a, n1, c, n0) -> Ratio:
    """Mantel-Haenszel risk ratio with the Greenland-Robins variance."""
    a, n1, c, n0 = _tables(a, n1, c, n0)
    keep = (n1 > 0) & (n0 > 0)
    a, n1, c, n0 = a[keep], n1[keep], c[keep], n0[keep]
    n = n1 + n0
    r, s = (a * n0 / n).sum(), (c * n1 / n).sum()
    if r == 0 or s == 0:
        return Ratio(math.nan if r == s else (0.0 if r == 0 else math.inf), math.nan, math.nan)
    var = ((n1 * n0 * (a + c) - a * c * n) / n**2).sum() / (r * s)
    rr, half = r / s, Z * math.sqrt(max(var, 0.0))
    return Ratio(rr, rr * math.exp(-half), rr * math.exp(half))


def standardised(a, n1, c, n0, weights=None):
    """Directly standardised proportions and their ratio.

    The default weights are the deaths without autopsy, so the first proportion
    answers what would have been recorded had they resembled the autopsied.
    Strata without autopsied deaths carry no information and are dropped, and
    the share of the weight they held is reported as ``dropped``.
    """
    a, n1, c, n0 = _tables(a, n1, c, n0)
    w = n0 if weights is None else np.asarray(weights, dtype=float).ravel()
    keep = (n1 > 0) & (n0 > 0)
    dropped = 1 - w[keep].sum() / w.sum()
    a, n1, c, n0, w = a[keep], n1[keep], c[keep], n0[keep], w[keep] / w[keep].sum()
    p1, p0 = a / n1, c / n0
    m1, m0 = (w * p1).sum(), (w * p0).sum()
    v1 = (w**2 * p1 * (1 - p1) / n1).sum()
    v0 = (w**2 * p0 * (1 - p0) / n0).sum()
    out = {"p1": m1, "p0": m0, "dropped": dropped, "difference": m1 - m0}
    half = Z * math.sqrt(v1 + v0)
    out["difference_low"], out["difference_high"] = m1 - m0 - half, m1 - m0 + half
    if m1 > 0 and m0 > 0:
        half = Z * math.sqrt(v1 / m1**2 + v0 / m0**2)
        rr = m1 / m0
        out |= {"rr": rr, "low": rr * math.exp(-half), "high": rr * math.exp(half)}
    else:
        out |= {"rr": math.nan, "low": math.nan, "high": math.nan}
    return out


def unrecorded(a, n1, c, n0, selection=1.0):
    """Diagnoses that may be missing among the deaths without autopsy.

    ``selection`` is the assumed ratio of true prevalence, autopsied over not,
    within a stratum. One means autopsies were as good as random given the
    strata, which is the ceiling whenever pathologists favour suspicious deaths.
    The count is never allowed below zero.
    """
    a, n1, c, n0 = _tables(a, n1, c, n0)
    if selection <= 0:
        raise ValueError("selection must be positive")
    p1 = np.divide(a, n1, out=np.zeros_like(a), where=n1 > 0)
    return max(0.0, float((n0 * p1).sum() / selection - c[n1 > 0].sum()))


def tipping_selection(a, n1, c, n0) -> float:
    """Selection ratio at which nothing is missing (observed over expected)."""
    a, n1, c, n0 = _tables(a, n1, c, n0)
    k = n1 > 0
    found = c[k].sum()
    return float((n0[k] * a[k] / n1[k]).sum() / found) if found else math.inf


def e_value(rr: float) -> float:
    """VanderWeele and Ding E-value of a risk ratio."""
    if not rr > 0:
        return math.nan
    rr = max(rr, 1 / rr)
    return rr + math.sqrt(rr * (rr - 1))
