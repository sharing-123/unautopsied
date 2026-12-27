"""Draws the still figures of the README from docs/evidence.json, once for each GitHub theme."""

import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
E = json.loads((ROOT / "docs" / "evidence.json").read_text(encoding="utf8"))
US, BR = E["us"], E["brazil"]
SANS, SERIF = "Figtree,Segoe UI,Helvetica,Arial,sans-serif", "Marcellus,Optima,Candara,Palatino Linotype,serif"
THEMES = {
    "dark": {"card": "#0b1122", "edge": "#2b3856", "text": "#e6ebf5", "muted": "#9aa7c2", "copper": "#e5a88a", "silver": "#b9c6e2"},
    "light": {"card": "#f6f7fa", "edge": "#cdd4e2", "text": "#111a30", "muted": "#566381", "copper": "#a34f2b", "silver": "#3d568f"},
}  # fmt: skip
ROWS = [("AD", "Aortic dissection"), ("MYO", "Myocarditis"), ("AAA", "Ruptured abdominal aneurysm"), ("PE", "Pulmonary embolism"), ("ICH", "Brain haemorrhage, control"), ("LUNGCA", "Lung cancer, control")]  # fmt: skip


def save(name, theme, height, label, body):
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="{height}" viewBox="0 0 1200 {height}" role="img" aria-label="{label}">{body}</svg>\n'
    (ROOT / "assets" / f"{name}-{theme}.svg").write_text(svg, encoding="utf8", newline="\n")


def text(x, y, words, size, fill, family=SANS, anchor="start", extra=""):
    return f'<text x="{x:.1f}" y="{y:.1f}" font-family="{family}" font-size="{size}" fill="{fill}" text-anchor="{anchor}" {extra}>{words}</text>'


def card(c, height):
    return f'<rect x="1" y="1" width="1198" height="{height - 2}" rx="14" fill="{c["card"]}" stroke="{c["edge"]}"/>'


def stats(theme, c):
    deaths = US["cardiovascular"] + BR["cardiovascular"]
    cells = [
        (f"{deaths / 1e6:.1f} million", "cardiovascular deaths read", "text"),
        (f"{US['ratios']['AD']['rr']:.1f}×", "dissection, United States", "copper"),
        (f"{BR['ratios']['AD']['rr']:.1f}×", "dissection, Brazil", "silver"),
        (f"{US['ratios']['ICH']['rr']:.1f}× and {BR['ratios']['ICH']['rr']:.1f}×", "brain haemorrhage, control", "text"),
    ]
    body = card(c, 170)
    for i, (value, label, hue) in enumerate(cells):
        x = 150 + i * 300
        body += text(x, 86, value, 42, c[hue], SERIF, "middle") + text(x, 126, label, 18, c["muted"], anchor="middle")
        if i:
            body += f'<path d="M{x - 150} 42V130" stroke="{c["edge"]}"/>'
    save("stats", theme, 170, ", ".join(f"{v} {label}" for v, label, _ in cells), body)


def forest(theme, c):
    def x(v):
        return 390 + math.log(v / 0.15) / math.log(200) * 480

    height, body = 480, card(c, 480)
    for v in (0.2, 0.5, 1, 2, 5, 10, 20):
        body += f'<path d="M{x(v):.1f} 84V410" stroke="{c["text"] if v == 1 else c["edge"]}"/>' + text(
            x(v), 434, f"{v:g}", 15, c["muted"], anchor="middle"
        )
    body += text(905, 60, "United States", 18, c["copper"], extra='font-weight="600"') + text(
        1055, 60, "Brazil", 18, c["silver"], extra='font-weight="600"'
    )
    for i, (k, name) in enumerate(ROWS):
        y = 112 + i * 54
        body += text(365, y + 6, name, 18, c["text"], anchor="end", extra='font-weight="600"' if not i else "")
        for r, hue, dy, tx in ((US["ratios"][k], "copper", -9, 905), (BR["ratios"][k], "silver", 9, 1055)):
            low, high = max(r["low"], 0.15), min(r["high"], 30)
            body += f'<path d="M{x(low):.1f} {y + dy}H{x(high):.1f}" stroke="{c[hue]}" stroke-width="3" stroke-linecap="round"/><circle cx="{x(r["rr"]):.1f}" cy="{y + dy}" r="7" fill="{c[hue]}"/>'
            body += text(tx, y + 6, f"{r['rr']:.2f} ({r['low']:.1f}–{r['high']:.1f})", 15, c["text"])
    body += text(
        600,
        462,
        "Risk ratio, autopsy against no autopsy, with 95% confidence interval. Above 1 means recorded more often after an autopsy.",
        15,
        c["muted"],
        anchor="middle",
    )
    save("forest", theme, height, "Risk ratios for six diagnoses in the United States and Brazil", body)


def shock(theme, c):
    months = [m for m in E["shock"]["months"]]
    x, y = lambda i: 90 + i / (len(months) - 1) * 860, lambda v: 330 - v * 200
    body = (
        card(c, 410)
        + f'<rect x="{x(38):.1f}" y="50" width="{x(59.5) - x(38):.1f}" height="280" fill="{c["edge"]}" opacity="0.35"/><path d="M90 {y(1)}H950" stroke="{c["muted"]}" stroke-dasharray="3 5"/>'
    )
    for v in (0, 0.5, 1):
        body += text(76, y(v) + 5, f"{100 * v:.0f}%", 15, c["muted"], anchor="end")
    for i, m in enumerate(months):
        if m[1] == 1:
            body += text(x(i + 5.5), 360, m[0], 15, c["muted"], anchor="middle")
    for k, name, hue, w, dy in (
        (4, "Brain haemorrhage", "muted", 2, 20),
        (2, "Autopsies", "silver", 4, 12),
        (3, "Aortic dissection", "copper", 3.5, -8),
    ):
        smooth = [
            sum(m[k] for m in months[max(0, i - 1) : i + 2]) / len(months[max(0, i - 1) : i + 2]) for i in range(len(months))
        ]
        body += f'<path d="M{"L".join(f"{x(i):.1f} {y(v):.1f}" for i, v in enumerate(smooth))}" fill="none" stroke="{c[hue]}" stroke-width="{w}" stroke-linejoin="round"/>'
        body += text(968, y(smooth[-1]) + dy, name, 18, c[hue], extra='font-weight="600"')
    body += text(
        600,
        392,
        "Brazil, natural deaths in all places by month, against the mean of 2017 to 2019. Three-month average.",
        15,
        c["muted"],
        anchor="middle",
    )
    save(
        "shock",
        theme,
        410,
        "Autopsies and recorded aortic dissection fell together in Brazil in 2020 while brain haemorrhage did not",
        body,
    )


for name, colors in THEMES.items():
    stats(name, colors)
    forest(name, colors)
    shock(name, colors)
