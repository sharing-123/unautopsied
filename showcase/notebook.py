"""Writes unautopsied.ipynb and runs it, so the saved outputs always come from the code above them."""

import sys
from pathlib import Path

import nbformat as nf
from nbclient import NotebookClient

ROOT = Path(__file__).resolve().parent.parent
REPO = "https://github.com/sharing-123/unautopsied"
SITE = "https://sharing-123.github.io/unautopsied/"
RAW = "https://raw.githubusercontent.com/sharing-123/unautopsied/main/assets/"
cells = []


def md(s):
    cells.append(nf.v4.new_markdown_cell(s.strip()))


def code(s):
    cells.append(nf.v4.new_code_cell(s.strip()))


def clip(name, alt):
    return f'<p align="center"><img src="{RAW}{name}.webp" width="100%" alt="{alt}"></p>'


md(f"""{clip("banner", "Unautopsied, a sky in which every star stands for 100 deaths")}

<p align="center"><a href="{SITE}">Live 3D page</a> &nbsp;·&nbsp; <a href="{REPO}">Repository</a> &nbsp;·&nbsp; <a href="https://osf.io/jmrk3">Registration</a> &nbsp;·&nbsp; <a href="{REPO}#what-this-does-not-show">Limits</a></p>

# Unautopsied

When somebody dies in an emergency department, a cause has to be written down whether or not anyone looked inside. This notebook asks how much more often aortic dissection and pulmonary embolism are recorded when there was an autopsy, in two countries and over 21 years.

It runs on two small tables of counts, with no records of individual people. In Google Colab choose Runtime and then Run all. It takes about a minute.""")
md(
    "## The live page\n\nScroll inside the frame. In the scene with the sheet of glass you can move a slider, and in the scene of Brazil you can point at each state."
)
code(f'from IPython.display import IFrame\n\nIFrame("{SITE}", width="100%", height=700)')
md("## 1. Fetch the tables")
code(f"""import os

if not os.path.exists("data/brazil.csv"):
    !git clone -q --depth 1 {REPO}
    %cd -q unautopsied
    %pip install -q .

import json

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

import unautopsied as u

tables = {{"United States": pd.read_csv("data/united_states.csv"), "Brazil": pd.read_csv("data/brazil.csv")}}
results = {{"United States": json.load(open("results/us.json")), "Brazil": json.load(open("results/brazil.json"))}}
for country, t in tables.items():
    print(f"{{country}}: {{t.deaths.sum():,}} natural deaths, of which {{t.cardiovascular.sum():,}} cardiovascular")
tables["Brazil"].head()""")
md(
    "Each row is a group of people of the same age group and sex who died in the same year and share the same autopsy status. The diagnosis columns count underlying causes of death."
)
md(f"""## 2. The main comparison

{clip("thousand", "Two glass cylinders fill with beads, one for deaths with an autopsy and one for deaths without")}

People who are autopsied are younger, so a raw comparison would mislead. The Mantel-Haenszel ratio compares like with like inside every group and then combines the answers.""")
code("""def strata(country, diagnosis, within="cardiovascular", rows=None):
    t = tables[country] if rows is None else rows
    wide = t[t.autopsy != "unknown"].pivot_table(index=["year", "age", "sex"], columns="autopsy", values=[diagnosis, within], aggfunc="sum", fill_value=0)
    return [wide[c][a].to_numpy() for a in ("yes", "no") for c in (diagnosis, within)]

names = {"dissection": "cardiovascular", "embolism": "cardiovascular", "myocarditis": "cardiovascular", "brain_haemorrhage": "cardiovascular", "lung_cancer": "deaths"}
rows = []
for country in tables:
    for diagnosis, within in names.items():
        s = strata(country, diagnosis, within)
        r = u.mantel_haenszel(*s)
        rows.append((country, diagnosis.replace("_", " "), int(s[0].sum()), int(s[2].sum()), r.rr, r.low, r.high))
table = pd.DataFrame(rows, columns=["country", "diagnosis", "autopsied", "not autopsied", "risk ratio", "low", "high"])
table.round(2)""")
md(
    "These are the registered estimates, recomputed. The next cell confirms that they match the results file of the original analysis."
)
code("""key = {"dissection": "cv|AD", "embolism": "cv|PE", "myocarditis": "cv|MYO", "brain haemorrhage": "cv|ICH", "lung cancer": "natural|LUNGCA"}
gap = [abs(r["risk ratio"] - results[r.country]["rr"][key[r.diagnosis]]["rr"]) for _, r in table.iterrows()]
print(f"largest difference from the original analysis: {max(gap):.1e}")""")
code("""INK, PANEL, SILVER, COPPER, MUTED = "#070b16", "#0b1122", "#b9c6e2", "#e5a88a", "#9aa7c2"
HUE = {"United States": COPPER, "Brazil": SILVER}
plt.rcParams.update({
    "figure.facecolor": INK, "axes.facecolor": PANEL, "savefig.facecolor": INK, "axes.edgecolor": "#2b3856",
    "text.color": "#e6ebf5", "axes.labelcolor": "#e6ebf5", "xtick.color": MUTED, "ytick.color": MUTED, "font.size": 11,
    "axes.spines.top": False, "axes.spines.right": False, "figure.dpi": 110, "legend.frameon": False,
})

fig, ax = plt.subplots(figsize=(10, 4.4))
for k, country in enumerate(tables):
    part = table[table.country == country].reset_index(drop=True)
    y = part.index + (k - 0.5) * 0.3
    ax.hlines(y, part.low, part.high, color=HUE[country], linewidth=2.5)
    ax.scatter(part["risk ratio"], y, s=70, color=HUE[country], zorder=3, label=country)
ax.axvline(1, color="#e6ebf5", linewidth=0.9)
ax.set_xscale("log")
ax.set_xticks([0.3, 0.5, 1, 2, 5, 10], ["0.3", "0.5", "1", "2", "5", "10"])
ax.minorticks_off()
ax.set_yticks(range(len(names)), [n.replace("_", " ") for n in names])
ax.invert_yaxis()
ax.set_xlabel("risk ratio, autopsy against no autopsy")
ax.legend()
plt.show()""")
md(
    "Brain haemorrhage and lung cancer are usually known before death, and people with a known diagnosis are rarely autopsied. They are there to show that an autopsy does not simply raise every diagnosis."
)
md("## 3. Is it the same every year?")
code("""fig, ax = plt.subplots(figsize=(10, 4.2))
for k, country in enumerate(tables):
    for year, rows_of_year in tables[country].groupby("year"):
        r = u.mantel_haenszel(*strata(country, "dissection", rows=rows_of_year))
        x = year + (k - 0.5) * 0.24
        ax.vlines(x, r.low, r.high, color=HUE[country], linewidth=1.6)
        ax.scatter(x, r.rr, s=26, color=HUE[country], zorder=3, label=country if year == 2003 else None)
ax.axhline(1, color="#e6ebf5", linewidth=0.9)
ax.set_yscale("log")
ax.set_yticks([1, 2, 5, 10, 20, 40], ["1", "2", "5", "10", "20", "40"])
ax.minorticks_off()
ax.set_ylabel("risk ratio, aortic dissection")
ax.legend()
plt.show()""")
md("The year 2019 is absent because it was used to write the rules.")
md(f"""## 4. How many could be missing?

{clip("touch", "Beads below a sheet of glass disappear as a slider moves")}

Suppose the autopsied were a fair sample. Then the deaths without autopsy should hold the same share of dissections, and the shortfall is the ceiling. But coroners choose. If they pick deaths in which dissection really is more common, the shortfall shrinks, and at some point it is gone.""")
code("""choices = [1, 1.5, 2, 3, 4, 5, 6, 8, 10]
missing = pd.DataFrame({c: [round(u.unrecorded(*strata(c, "dissection"), selection=k)) for k in choices] for c in tables}, index=choices)
missing.index.name = "true enrichment"
for c in tables:
    s = strata(c, "dissection")
    print(f"{c}: {int(s[0].sum() + s[2].sum()):,} recorded, nothing missing at an enrichment of {u.tipping_selection(*s):.1f}")
missing""")
md("The data cannot tell which row is true. Change `mine` to your own guess.")
code("""mine = 3.0

for c in tables:
    print(f"{c}: about {u.unrecorded(*strata(c, 'dissection'), selection=mine):,.0f} dissections unrecorded in 21 years")""")
md(
    "## 5. Unknown autopsy status\n\nMany Brazilian records do not say whether there was an autopsy. The worst case puts every dissection of unknown status on the side without autopsy and every other unknown death on the side with one."
)
code("""rows = []
for c in tables:
    for name, k in {"unknown left out": None, "all unknown not autopsied": "semua_tidak", "all unknown autopsied": "semua_ya", "worst case": "terburuk"}.items():
        r = results[c]["rr"]["cv|AD"] if k is None else results[c]["hilang"]["cv"][k]
        rows.append((c, name, r["rr"], r["low"], r["high"]))
pd.DataFrame(rows, columns=["country", "assumption", "risk ratio", "low", "high"]).round(2)""")
md(f"""## 6. The year the autopsies stopped

{clip("shock", "Three rows of monthly bars, two of which drop in 2020")}

In 2020 the pandemic interrupted autopsies across Brazil. We saw this only after opening the data, so read it as a lead and not as a test.""")
code("""months = pd.DataFrame(json.load(open("results/brazil_2020.json"))["bulan"])
when = months.yr + (months.mon - 0.5) / 12
usual = months[months.yr < 2020].mean()
fig, ax = plt.subplots(figsize=(10, 4.2))
for column, name, hue, width in (("ICH", "brain haemorrhage", MUTED, 1.4), ("aut", "autopsies", SILVER, 3), ("AD", "aortic dissection", COPPER, 2.6)):
    ax.plot(when, 100 * (months[column] / usual[column]).rolling(3, center=True, min_periods=1).mean(), color=hue, linewidth=width, label=name)
ax.axhline(100, color="#e6ebf5", linewidth=0.7)
ax.set(ylim=(0, 135), ylabel="% of the 2017 to 2019 mean")
ax.legend(ncol=3, loc="lower left")
plt.show()""")
md(
    "## 7. Try it on your own table\n\n`compare` takes any table with one row per death. Here is an invented one in which autopsy finds a disease that is otherwise missed in half of the cases."
)
code("""rng = np.random.default_rng(1)
size = 40_000
invented = pd.DataFrame({"age": rng.integers(18, 95, size), "sex": rng.choice(["male", "female"], size), "autopsy": rng.integers(0, 2, size)})
ill = rng.random(size) < 0.02
found = ill & ((invented.autopsy == 1) | (rng.random(size) < 0.5))
invented["cause"] = np.where(found, "I710", "I219")
print(u.compare(invented, "I710", within="I"))
print()
print(f"truly missed: {(ill & ~found).sum()}")""")
md(
    "Here autopsy was assigned at random, so the ceiling lands near the truth. Real autopsies are not random, which is why the ceiling in section 4 is only a ceiling."
)
md(f"""## 8. What to keep in mind

The study compares records and does not check any of them against an autopsy report. Brazil has no code for emergency departments, so the nearest category stands in. A certificate without autopsy may rest on a scan that the record does not mention.

The [repository]({REPO}#readme) explains the design, and the [registration](https://osf.io/jmrk3) shows what was fixed before the data were opened.""")

for i, cell in enumerate(cells):
    cell["id"] = f"cell-{i:02d}"
nb = nf.v4.new_notebook(
    cells=cells,
    metadata={
        "colab": {"provenance": [], "toc_visible": True},
        "kernelspec": {"display_name": "Python 3", "language": "python", "name": "python3"},
        "language_info": {"name": "python"},
    },
)
NotebookClient(nb, timeout=120, record_timing=False, resources={"metadata": {"path": str(ROOT)}}).execute()
nb.metadata["language_info"] = {"name": "python"}
nf.validate(nb)
out = nf.writes(nb) + "\n"
if str(ROOT).lower().replace("\\", "/") in out.lower().replace("\\\\", "/"):
    sys.exit("an output contains a local path")
(ROOT / "unautopsied.ipynb").write_text(out, encoding="utf-8", newline="\n")
for c in cells:
    for o in c.get("outputs", []):
        print(">>", "".join(o.get("text", "") or o.get("data", {}).get("text/plain", "")).strip()[:900])
