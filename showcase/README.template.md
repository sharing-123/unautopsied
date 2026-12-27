<p align="center"><a href="https://sharing-123.github.io/unautopsied/"><img src="assets/banner.webp" width="100%" alt="Unautopsied, a sky in which every star stands for 100 deaths"></a></p>

<h1 align="center">Unautopsied</h1>

<p align="center"><em>A torn aorta leaves no mark on the skin. Whether it reaches the statistics depends on whether someone looks.</em></p>

<p align="center">
  <a href="https://sharing-123.github.io/unautopsied/"><img src="https://img.shields.io/badge/Live-3D_page-e5a88a?style=for-the-badge&labelColor=0b1122" alt="Live 3D page"></a>
  <a href="https://colab.research.google.com/github/sharing-123/unautopsied/blob/main/unautopsied.ipynb"><img src="https://img.shields.io/badge/Open_in-Colab-e5a88a?style=for-the-badge&labelColor=0b1122&logo=googlecolab&logoColor=e5a88a" alt="Open the notebook in Colab"></a>
  <a href="https://github.com/sharing-123/unautopsied/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/sharing-123/unautopsied/ci.yml?style=for-the-badge&label=Tests&labelColor=0b1122&color=3d568f" alt="Tests"></a>
  <a href="https://osf.io/jmrk3"><img src="https://img.shields.io/badge/Registered-OSF_jmrk3-3d568f?style=for-the-badge&labelColor=0b1122" alt="Registered on OSF"></a>
  <a href="https://pypi.org/project/unautopsied/"><img src="https://img.shields.io/pypi/v/unautopsied?style=for-the-badge&label=PyPI&labelColor=0b1122&color=3d568f" alt="Version on PyPI"></a>
  <a href="https://doi.org/10.5281/zenodo.25680339"><img src="https://img.shields.io/badge/DOI-10.5281/zenodo.25680339-3d568f?style=for-the-badge&labelColor=0b1122" alt="DOI 10.5281/zenodo.25680339"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-3d568f?style=for-the-badge&labelColor=0b1122" alt="MIT licence"></a>
</p>

<p align="center">In American emergency departments, aortic dissection is recorded <b>{f(us,'AD')} times</b> as often among cardiovascular deaths with an autopsy as among those without one. In Brazil the ratio is <b>{f(br,'AD')}</b>.</p>

<picture>
  <source media="(prefers-color-scheme: light)" srcset="assets/stats-light.svg">
  <img src="assets/stats-dark.svg" width="100%" alt="{million(us['cardiovascular'] + br['cardiovascular'])} cardiovascular deaths read, dissection ratio {f(us,'AD')} in the United States and {f(br,'AD')} in Brazil">
</picture>

<p align="center"><a href="https://sharing-123.github.io/unautopsied/"><img src="assets/journey.webp" width="100%" alt="One continuous zoom from a sky of deaths into the body, the aorta, the layers of its wall and the results"></a></p>
<p align="center"><sub>One unbroken zoom through eleven scenes. The body, the aorta and its wall are illustrations. Everything else is drawn from <a href="docs/evidence.json">the results</a>. <a href="https://sharing-123.github.io/unautopsied/">Travel through it yourself</a>.</sub></p>

## The problem

Someone collapses, reaches the emergency department and dies there. A doctor or coroner has to write down why. If there was no scan and there will be no autopsy, the most plausible answer wins, and that is usually a heart attack.

Aortic dissection and pulmonary embolism are poorly served by this habit. Both kill quickly and both hide. So how much does the national record of these diseases depend on autopsy? We read {n(us['deaths'])} American and {n(br['deaths'])} Brazilian deaths between 2003 and 2024 to find out. The plan was [registered](https://osf.io/jmrk3) before we opened any year but 2019, and 2019 is left out of the results.

## What came back

<picture>
  <source media="(prefers-color-scheme: light)" srcset="assets/forest-light.svg">
  <img src="assets/forest-dark.svg" width="100%" alt="Risk ratios for six diagnoses in the United States and Brazil">
</picture>

| | United States | Brazil |
|---|---|---|
| Cardiovascular deaths with known autopsy status | {n(us['autopsied'] + us['not_autopsied'])} | {n(br['autopsied'] + br['not_autopsied'])} |
| Autopsied | {pc(us)} | {pc(br)} |
| **Aortic dissection, risk ratio (95% CI)** | **{ci(us,'AD')}** | **{ci(br,'AD')}** |
| Pulmonary embolism | {ci(us,'PE')} | {ci(br,'PE')} |
| Brain haemorrhage, control | {ci(us,'ICH')} | {ci(br,'ICH')} |
| Lung cancer, control | {ci(us,'LUNGCA')} | {ci(br,'LUNGCA')} |
| Dissections missing if the autopsied were typical | {n(us['ceiling'])} | {n(br['ceiling'])} |
| Enrichment at which none would be missing | {us['tipping']:.1f} times | {br['tipping']:.1f} times |
| Ratio in the worst case for unknown autopsy status | {us['worst_missing']['rr']:.2f} | {br['worst_missing']['rr']:.2f} |

The ratios compare people of the same age group and sex who died in the same year. They do not say that anyone was misdiagnosed. Coroners pick deaths in which a hidden cause is likely, and part of the gap comes from that choice.

<table>
<tr>
<td width="50%"><img src="assets/years.webp" width="100%" alt="A corridor of illuminated frames, one for each year"><br><sub><i>The years.</i> One doorway per year of American records. The light along each frame is the share with an autopsy.</sub></td>
<td width="50%"><img src="assets/aorta.webp" width="100%" alt="A glass aorta in which a copper channel opens inside the wall"><br><sub><i>The aorta.</i> In a dissection, blood enters the wall and splits it along its length. Schematic.</sub></td>
</tr>
<tr>
<td><img src="assets/tear.webp" width="100%" alt="The inner lining of the vessel parts and shows the copper layers beneath"><br><sub><i>The tear.</i> The lining gives way and the layers of the media show beneath it. Schematic.</sub></td>
<td><img src="assets/thousand.webp" width="100%" alt="Two glass cylinders fill with beads"><br><sub><i>The comparison.</i> Dissections per 1,000 cardiovascular deaths, {us['per_1000'][0]:.1f} with an autopsy and {us['per_1000'][1]:.1f} without.</sub></td>
</tr>
<tr>
<td><img src="assets/controls.webp" width="100%" alt="Copper and silver rods on both sides of a glass pane"><br><sub><i>The controls.</i> Rods to the right are recorded more often after autopsy. Brain haemorrhage and lung cancer are not.</sub></td>
<td><img src="assets/touch.webp" width="100%" alt="Beads below a sheet of glass disappear as a slider moves"><br><sub><i>The ceiling.</i> The beads below the glass are deaths that may be missing. Move the slider to assume stronger selection and they vanish.</sub></td>
</tr>
<tr>
<td><img src="assets/states.webp" width="100%" alt="Columns of different heights at the positions of the Brazilian states"><br><sub><i>Brazil.</i> States that examine more cardiovascular deaths record more dissection. On the live page you can point at each one.</sub></td>
<td><img src="assets/shock.webp" width="100%" alt="Three rows of monthly bars, two of which drop in 2020"><br><sub><i>2020.</i> Autopsies fell to {sh('aut')} of the usual number and recorded dissections to {sh('AD')}. Brain haemorrhage stayed at {sh('ICH')}.</sub></td>
</tr>
</table>

### The year the autopsies stopped

<picture>
  <source media="(prefers-color-scheme: light)" srcset="assets/shock-light.svg">
  <img src="assets/shock-dark.svg" width="100%" alt="Autopsies and recorded aortic dissection fell together in Brazil in 2020 while brain haemorrhage did not">
</picture>

We noticed this after the data were open, so it is exploratory. The pandemic changed many things at once, including who went to hospital and who died of what.

## Use it on your own records

```bash
pip install unautopsied
```

```python
import unautopsied as u

deaths = u.read_nchs("mort2019us.zip", places=["emergency", "dead on arrival"], min_age=18)
print(u.compare(deaths, "I710", within="I"))
```

Or from the command line, here with a Brazilian file.

```bash
unautopsied Mortalidade_Geral_2019_csv.zip I710 --format sim --within I
```

```text
{example}
```

| Call | What you get |
|---|---|
| `read_nchs(path)` | deaths from a public file of the US National Center for Health Statistics, 2003 onwards |
| `read_sim(path)` | deaths from the Brazilian Mortality Information System |
| `compare(deaths, codes, within=...)` | counts, stratified risk ratio, E-value, ceiling and tipping point |
| `mantel_haenszel`, `standardised`, `unrecorded`, `tipping_selection`, `e_value` | the same steps on your own table of strata |

Any table with a cause of death, an autopsy column, age and sex will do. Add `--json` for output that another program can read. The files are read one death at a time on your own machine and nothing is sent anywhere.

## How it works

```mermaid
%%{init: {"theme": "base", "themeVariables": {"primaryColor": "#18233f", "primaryTextColor": "#e6ebf5", "primaryBorderColor": "#e5a88a", "lineColor": "#8a97b5"}}}%%
flowchart LR
    A[2019 files<br>explored] --> B[Protocol and code<br>frozen and registered]
    B --> C[21 other years<br>opened once]
    C --> D[United States<br>main test]
    C --> E[Brazil<br>replication]
    D & E --> F[Autopsy against none<br>same year, age and sex]
    F --> G[Controls]
    F --> H[Ceiling and<br>tipping point]
```

The measure is a Mantel-Haenszel risk ratio over strata of year, eight age groups and sex. The registered bar was a lower confidence limit above 2 in the United States and above 1 in Brazil. The [notebook](https://colab.research.google.com/github/sharing-123/unautopsied/blob/main/unautopsied.ipynb) recomputes the main results from the published tables in about a minute.

## What this does not show

- Autopsy is not random. The ceiling is an extreme value and not a count of missed cases.
- No certificate was checked against an autopsy report.
- Brazil has no code for emergency departments. The nearest category also holds other health establishments.
- Autopsy status is missing for {100 * br['unknown'] / br['cardiovascular']:.0f}% of the Brazilian cardiovascular deaths.
- A certificate without autopsy may rest on a scan that the record does not mention.
- Subarachnoid haemorrhage was also recorded more often after autopsy, and we had not planned it as a control.
- American areas with more autopsies did not record more pulmonary embolism, so that finding is weaker than the one for dissection.
- Recorded dissection rose in the United States while autopsies became rarer. Autopsy does not explain that trend.
- Everything about 2020 is exploratory.

Nothing here is medical advice, and nothing here identifies a person. Only national and Brazilian state totals are published.

## Reproduce it

```bash
git clone https://github.com/sharing-123/unautopsied
cd unautopsied
pip install -e ".[test]"
pytest
```

The tests check the statistics against statsmodels and by hand, and recompute the published ratios from [the tables](data). The original records are public, from the [NCHS](https://www.cdc.gov/nchs/data_access/vitalstatsonline.htm) and the [Brazilian Ministry of Health](https://opendatasus.saude.gov.br). They amount to about 4 GB.

| Folder | Contents |
|---|---|
| [src](src) | the Python package |
| [data](data) | deaths by year, age group, sex and autopsy status in both countries |
| [results](results) | every estimate of the registered analysis |
| [docs](docs) | the 3D page |
| [showcase](showcase) | scripts for the figures, clips and notebook |

<table>
<tr>
<td width="68%">

## Cite

Liastuti LD, Rafi MA, Suwana AG. unautopsied, a comparison of diagnoses recorded in deaths with and without autopsy. Zenodo. 2026. [doi:10.5281/zenodo.25680339](https://doi.org/10.5281/zenodo.25680339). GitHub offers this entry under *Cite this repository*.

The body and vessels come from the [HuBMAP Human Reference Atlas](https://humanatlas.io/3d-reference-library), CC BY 4.0, simplified and recoloured. The page uses [three.js](https://threejs.org/), [Marcellus](https://fonts.google.com/specimen/Marcellus) and [Figtree](https://fonts.google.com/specimen/Figtree). Code is under the [MIT licence](LICENSE).

</td>
<td width="32%"><img src="assets/phone.webp" width="100%" alt="The same journey on a phone"></td>
</tr>
</table>
