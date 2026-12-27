"""Fills README.template.md with the numbers in docs/evidence.json, so that none is typed by hand."""

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
E = json.loads((ROOT / "docs" / "evidence.json").read_text(encoding="utf8"))
tools = {
    "us": E["us"],
    "br": E["brazil"],
    "n": lambda v: f"{round(v):,}",
    "f": lambda c, k: f"{c['ratios'][k]['rr']:.1f}",
    "ci": lambda c, k: "{rr:.2f} ({low:.2f} to {high:.2f})".format(**c["ratios"][k]),
    "pc": lambda c: f"{100 * c['autopsied'] / (c['autopsied'] + c['not_autopsied']):.1f}%",
    "sh": lambda k: f"{100 * E['shock']['ratio']['2020'][k]['rr']:.0f}%",
    "million": lambda v: f"{v / 1e6:.1f} million",
    "example": (ROOT / "showcase" / "example.txt").read_text(encoding="utf8").rstrip(),
}


def fill(match):
    inside = match[1]
    return str(eval(f"f{'{' + inside + '}'!r}", tools))  # the template is part of this repository


template = (ROOT / "showcase" / "README.template.md").read_text(encoding="utf8")
code = re.compile(r"\{((?:us|br|n|f|ci|pc|sh|million|example|100)\b[^{}\n]*)\}")
(ROOT / "README.md").write_text(code.sub(fill, template), encoding="utf8", newline="\n")
print(len(code.findall(template)), "numbers filled")
