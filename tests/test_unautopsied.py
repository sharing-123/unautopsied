import json
import math
import zipfile

import numpy as np
import pandas as pd
import pytest

import unautopsied as u
from unautopsied.cli import main

A, N1, C, N0 = [10, 30, 5], [100, 200, 40], [5, 20, 9], [400, 900, 300]


def test_ratio_matches_statsmodels():
    st = pytest.importorskip("statsmodels.stats.contingency_tables")
    tables = [np.array([[a, n1 - a], [c, n0 - c]]) for a, n1, c, n0 in zip(A, N1, C, N0, strict=True)]
    assert u.mantel_haenszel(A, N1, C, N0).rr == pytest.approx(st.StratifiedTable(tables).riskratio_pooled)


def test_single_stratum_variance_is_the_textbook_one():
    r = u.mantel_haenszel([12], [100], [8], [300])
    se = math.sqrt(1 / 12 - 1 / 100 + 1 / 8 - 1 / 300)
    assert r.rr == pytest.approx(4.5)
    assert r.high / r.rr == pytest.approx(math.exp(1.959963984540054 * se))


def test_interval_covers_a_known_ratio():
    rng = np.random.default_rng(7)
    n1, n0, p = np.array([80, 300, 500]), np.array([2000, 4000, 9000]), np.array([0.01, 0.004, 0.002])
    hit = 0
    for _ in range(2000):
        r = u.mantel_haenszel(rng.binomial(n1, 6 * p), n1, rng.binomial(n0, p), n0)
        hit += r.low <= 6 <= r.high
    assert 0.93 < hit / 2000 < 0.975


def test_no_effect_stays_quiet():
    r = u.mantel_haenszel([10, 20], [1000, 4000], [50, 5], [5000, 1000])
    assert r.rr == pytest.approx(1)
    assert r.low < 1 < r.high


def test_e_value_published_example():
    assert u.e_value(3.9) == pytest.approx(7.26, abs=0.005)
    assert u.e_value(1) == 1
    assert u.e_value(0.5) == u.e_value(2)


def test_unrecorded_and_tipping_agree():
    ceiling = u.unrecorded(A, N1, C, N0)
    expected = sum(n0 * a / n1 for a, n1, n0 in zip(A, N1, N0, strict=True))
    assert ceiling == pytest.approx(expected - sum(C))
    tip = u.tipping_selection(A, N1, C, N0)
    assert u.unrecorded(A, N1, C, N0, tip) == pytest.approx(0, abs=1e-9)
    assert u.unrecorded(A, N1, C, N0, tip * 2) == 0


def test_standardised_reports_lost_weight():
    s = u.standardised([1, 0], [10, 0], [1, 1], [50, 50])
    assert s["dropped"] == pytest.approx(0.5)
    assert s["p1"] == pytest.approx(0.1)


@pytest.mark.parametrize("bad", [([5], [3], [0], [9]), ([-1], [3], [0], [9]), ([1, 2], [3], [0], [9])])
def test_impossible_counts_are_refused(bad):
    with pytest.raises(ValueError):
        u.mantel_haenszel(*bad)


def nchs(rows, width=490):
    out = []
    for r in rows:
        line = [" "] * width
        for start, text in r.items():
            line[start - 1 : start - 1 + len(text)] = text
        out.append("".join(line))
    return ("\r\n".join(out) + "\r\n").encode()


ROW = {20: "1", 69: "M", 70: "1", 71: "067", 83: "2", 109: "Y", 146: "I710", 344: "I710 I10  "}


def test_nchs_reader(tmp_path):
    rows = [ROW, ROW | {109: "U", 69: "F"}, ROW | {20: "4"}, ROW | {70: "2", 71: "005"}, ROW | {83: "4"}]
    path = tmp_path / "m.zip"
    with zipfile.ZipFile(path, "w") as z:
        z.writestr("note.txt", "x")
        z.writestr("m.dat", nchs(rows))
    d = u.read_nchs(path)
    assert len(d) == 4
    assert d.age.tolist() == [67, 67, 0, 67]
    assert d.autopsy.isna().tolist() == [False, True, False, False]
    assert d.mentions[0] == "I710 I10"
    assert len(u.read_nchs(path, places=["emergency"], min_age=18, chunk=1)) == 2
    assert len(u.read_nchs(path, foreign_residents=True)) == 5


def test_nchs_reader_refuses_a_cut_file(tmp_path):
    path = tmp_path / "m.dat"
    path.write_bytes(nchs([ROW, ROW])[:-100])
    with pytest.raises(ValueError, match="cut short"):
        u.read_nchs(path)


def test_sim_reader(tmp_path):
    path = tmp_path / "s.csv"
    text = '"IDADE";"SEXO";"LOCOCOR";"NECROPSIA";"CAUSABAS";"LINHAA"\n'
    text += '"467";"1";"2";"1";"I710";"*I710"\n"502";"2";"1";"2";"I219";""\n"310";"2";"2";"";"P220";""\n'
    path.write_text(text, encoding="latin1")
    d = u.read_sim(path)
    assert d.age.tolist() == [67, 102, 0]
    assert d.sex.tolist() == ["M", "F", "F"]
    assert d.autopsy.isna().tolist() == [False, False, True]
    assert "I710" in d.mentions[0]
    path.write_text("A;B\n1;2\n")
    with pytest.raises(ValueError, match="missing columns"):
        u.read_sim(path)


def deaths():
    rng = np.random.default_rng(1)
    n = 20000
    d = pd.DataFrame({"age": rng.integers(18, 100, n), "sex": rng.choice(["M", "F"], n)})
    d["autopsy"] = rng.binomial(1, np.where(d.age < 50, 0.5, 0.1)).astype(float)
    hit = rng.random(n) < np.where(d.autopsy == 1, 0.08, 0.02)
    d["cause"] = np.where(hit, "I71.0", rng.choice(["I219", "J449"], n))
    return d


def test_compare_finds_the_built_in_ratio():
    r = u.compare(deaths(), "I710")
    assert r.ratio.low < 4 < r.ratio.high
    assert r.ratio.low > 2
    assert r.ceiling > 0
    assert "risk ratio" in str(r)


def test_compare_is_quiet_on_an_unrelated_code():
    r = u.compare(deaths(), "J44", by=["age", "sex"])
    assert 0.8 < r.ratio.rr < 1.1


def test_compare_within_and_unknown_status():
    d = deaths()
    d.loc[:99, "autopsy"] = np.nan
    r = u.compare(d, "I71", within="I", by=[])
    assert r.autopsied + r.not_autopsied + r.unknown_status == d.cause.str.startswith("I").sum()
    assert r.strata == 1


def test_compare_errors():
    d = deaths()
    with pytest.raises(KeyError):
        u.compare(d.drop(columns="sex"), "I71")
    with pytest.raises(ValueError):
        u.compare(d.assign(autopsy=1), "I71")
    with pytest.raises(ValueError):
        u.compare(d.assign(autopsy=3), "I71")
    with pytest.raises(ValueError):
        u.compare(d, " ")


def test_never_recorded_gives_no_number():
    r = u.compare(deaths(), "Z99").as_dict()
    assert r["ratio"]["rr"] is None
    json.dumps(r, allow_nan=False)


def test_cli(tmp_path, capsys):
    path = tmp_path / "d.csv"
    deaths().to_csv(path, index=False)
    assert main([str(path), "I71.0", "--json"]) == 0
    assert json.loads(capsys.readouterr().out)["ratio"]["rr"] > 2
    assert main([str(path), "I71", "--by", "nope"]) == 2
    assert "nope" in capsys.readouterr().err
    assert main([str(tmp_path / "none.csv"), "I71"]) == 2
