"""Readers for the NCHS multiple cause-of-death file and the Brazilian SIM file.

Both return one row per death with the same columns.
age in years, sex (M or F), place, autopsy (1, 0 or missing), cause (the
underlying ICD-10 code without a dot) and mentions (every code on the record).
"""

from __future__ import annotations

import io
import zipfile
from contextlib import contextmanager
from pathlib import Path

import numpy as np
import pandas as pd

NCHS_PLACES = {
    "1": "inpatient", "2": "emergency", "3": "dead on arrival", "4": "home",
    "5": "hospice", "6": "nursing home", "7": "other", "9": "unknown",
}  # fmt: skip
SIM_PLACES = {
    "1": "hospital", "2": "other health unit", "3": "home", "4": "public road",
    "5": "other", "6": "indigenous village", "9": "unknown",
}  # fmt: skip
_SIM = ["LOCOCOR", "NECROPSIA", "CAUSABAS", "IDADE", "SEXO"]
_SIM_LINES = ["LINHAA", "LINHAB", "LINHAC", "LINHAD", "LINHAII"]


@contextmanager
def _open(path):
    path = Path(path)
    if not zipfile.is_zipfile(path):
        with path.open("rb") as handle:
            yield handle
        return
    with zipfile.ZipFile(path) as archive:
        biggest = max(archive.infolist(), key=lambda item: item.file_size)
        with archive.open(biggest) as handle:
            yield handle


def _keep(frame, places, min_age):
    keep = frame["age"].ge(min_age).fillna(False).to_numpy(bool) if min_age else np.ones(len(frame), bool)
    if places is not None:
        keep &= frame["place"].isin(list(places)).to_numpy()
    return frame[keep]


def read_nchs(path, *, places=None, min_age=0, foreign_residents=False, chunk=100_000):
    """Read a US public-use file, 2003 layout onwards, zipped or not.

    Deaths of foreign residents are left out unless asked for, as in the
    published national counts.
    """
    parts, rest = [], b""
    with _open(path) as handle:
        first = handle.readline()
        width = len(first)
        if width < 444 or not first.endswith(b"\n"):
            raise ValueError(f"{path}: expected fixed-width records of at least 443 characters")
        rest = first
        while True:
            block = handle.read(width * chunk)
            rest += block
            rows = len(rest) // width
            if rows:
                grid = np.frombuffer(rest[: rows * width], np.uint8).reshape(rows, width)
                if not (grid[:, -1] == 10).all():
                    raise ValueError(f"{path}: records differ in length")
                parts.append(_keep(_nchs_rows(grid, foreign_residents), places, min_age))
                rest = rest[rows * width :]
            if not block:
                break
    if rest.strip():
        raise ValueError(f"{path}: the last record is cut short, is the download complete?")
    return pd.concat(parts, ignore_index=True)


def _nchs_rows(grid, foreign_residents):
    def field(start, stop):
        cut = np.ascontiguousarray(grid[:, start - 1 : stop])
        return pd.Series(cut.view(f"S{stop - start + 1}")[:, 0].astype(str)).str.strip()

    unit, number = field(70, 70), pd.to_numeric(field(71, 73), errors="coerce")
    age = number.where(unit.eq("1"), 0.0).mask(unit.eq("9") | number.eq(999))
    frame = pd.DataFrame(
        {
            "age": age,
            "sex": field(69, 69).where(lambda s: s.isin(["M", "F"])),
            "place": field(83, 83).map(NCHS_PLACES).fillna("unknown"),
            "autopsy": field(109, 109).map({"Y": 1.0, "N": 0.0}),
            "cause": field(146, 149),
            "mentions": field(344, 443),
        }
    )
    return frame if foreign_residents else frame[field(20, 20).ne("4")]


def read_sim(path, *, places=None, min_age=0, chunk=200_000):
    """Read a Brazilian Mortalidade_Geral csv, zipped or not."""
    parts = []
    with _open(path) as handle:
        text = io.TextIOWrapper(handle, encoding="latin1", newline="")
        header = text.readline()
        sep = ";" if ";" in header else ","
        names = [c.strip().strip('"').upper() for c in header.strip().split(sep)]
        lost = [c for c in _SIM if c not in names]
        if lost:
            raise ValueError(f"{path}: missing columns {', '.join(lost)}")
        wanted = [c for c in _SIM + _SIM_LINES if c in names]
        for raw in pd.read_csv(text, sep=sep, names=names, usecols=wanted, dtype=str, chunksize=chunk):
            parts.append(_keep(_sim_rows(raw), places, min_age))
    if not parts:
        raise ValueError(f"{path}: no records")
    return pd.concat(parts, ignore_index=True)


def _sim_rows(raw):
    code = pd.to_numeric(raw["IDADE"], errors="coerce")
    age = (code - 400).where(code.ge(400) & code.lt(600)).mask(code.lt(400), 0.0)
    cause = raw["CAUSABAS"].fillna("").str.strip().str.replace(".", "", regex=False)
    lines = [raw[c].fillna("") for c in _SIM_LINES if c in raw]
    mentions = cause.str.cat(lines, sep=" ") if lines else cause
    return pd.DataFrame(
        {
            "age": age,
            "sex": raw["SEXO"].str.strip().map({"1": "M", "2": "F", "M": "M", "F": "F"}),
            "place": raw["LOCOCOR"].str.strip().map(SIM_PLACES).fillna("unknown"),
            "autopsy": raw["NECROPSIA"].str.strip().map({"1": 1.0, "2": 0.0}),
            "cause": cause,
            "mentions": mentions.str.replace("*", " ", regex=False),
        }
    )
