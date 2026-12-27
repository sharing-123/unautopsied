"""Collects every number that the page and the README show from results/ into docs/evidence.json."""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
R = {c: json.loads((ROOT / "results" / f"{c}.json").read_text(encoding="utf8")) for c in ("us", "brazil")}
SHOCK = json.loads((ROOT / "results" / "brazil_2020.json").read_text(encoding="utf8"))
STATES = json.loads((ROOT / "data" / "brazil_states.json").read_text(encoding="utf8"))
RATIOS = ["AD", "PE", "AAA", "MYO", "TAMP", "SAH", "CMP", "ICH", "AMI", "HF", "STROKE"]


def ratio(r):
    return {"rr": r["rr"], "low": r["low"], "high": r["high"], "with": [r["d1"], r["n1"]], "without": [r["d0"], r["n0"]]}


def country(r):
    rr, bound = r["rr"], r["batas"]["cv|AD"]
    out = {
        "years": [r["tahun"][0], r["tahun"][-1], len(r["tahun"])],
        "deaths": r["alur"]["igd_dewasa"],
        "cardiovascular": r["alur"]["kv"],
        "autopsied": r["alur"]["autopsi"]["kv"]["1"],
        "not_autopsied": r["alur"]["autopsi"]["kv"]["0"],
        "unknown": r["alur"]["autopsi"]["kv"]["2"],
        "ratios": {k: ratio(rr[f"cv|{k}"]) for k in RATIOS} | {"LUNGCA": ratio(rr["natural|LUNGCA"])},
        "natural": {k: ratio(rr[f"natural|{k}"]) for k in ("AD", "PE")},
        "jackknife": rr["cv|AD"].get("jack"),
        "per_1000": [1000 * bound["std"]["p1"], 1000 * bound["std"]["p0"]],
        "ceiling": bound["terlewat"]["1"],
        "missing": bound["terlewat"],
        "tipping": bound["titik_balik"],
        "recorded": bound["tercatat"],
        "e_value": bound["e_value"],
        "yearly": [[int(y), v["n"], v["n1"], v["AD"], v["PE"]] for y, v in r["tren"]["cv"].items()],
        "worst_missing": ratio(r["hilang"]["cv"]["terburuk"]),
        "slope": {k: {q: r["wilayah"][k][q] for q in ("lereng", "low", "high", "wilayah")} for k in ("cv|AD", "cv|PE", "cv|ICH") if r["wilayah"][k]},
        "slope_within": {k: v for k, v in (r.get("wilayah_fe") or {}).items() if v},
    }  # fmt: skip
    return out


def main():
    points = {p["st"]: p for p in R["brazil"]["wilayah"]["cv|AD"]["titik"]}
    states = [
        {**STATES[k], "deaths": int(p["n"]), "autopsy": p["a"], "dissection": 1000 * p["y"]}
        for k, p in sorted(points.items())
        if k in STATES
    ]
    base = [m for m in SHOCK["bulan"] if m["yr"] < 2020]
    mean = {k: sum(m[k] for m in base) / len(base) for k in ("aut", "AD", "ICH")}
    months = [[m["yr"], m["mon"], *[round(m[k] / mean[k], 4) for k in ("aut", "AD", "ICH")]] for m in SHOCK["bulan"]]
    out = {
        "us": country(R["us"]),
        "brazil": country(R["brazil"]),
        "states": states,
        "shock": {"months": months, "ratio": SHOCK["rasio"], "per100": SHOCK["lereng"], "years": SHOCK["tahun"]},
    }
    (ROOT / "docs" / "evidence.json").write_text(json.dumps(out, separators=(",", ":")) + "\n", encoding="utf8")
    print({c: (out[c]["years"], round(out[c]["ratios"]["AD"]["rr"], 2)) for c in ("us", "brazil")}, len(states), len(months))


if __name__ == "__main__":
    main()
