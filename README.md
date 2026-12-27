# unautopsied

Compare how often a diagnosis is recorded in deaths with and without autopsy, and bound how many may be missing.

```python
import unautopsied as u

deaths = u.read_nchs("mort2019us.zip", places=["emergency", "dead on arrival"], min_age=18)
print(u.compare(deaths, "I710", within="I"))
```

```
unautopsied Mortalidade_Geral_2019_csv.zip I710 --format sim --within I
```
