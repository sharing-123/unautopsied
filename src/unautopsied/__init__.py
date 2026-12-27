"""What do death certificates record when nobody looks inside."""

from .compare import Comparison, compare
from .core import Ratio, e_value, mantel_haenszel, standardised, tipping_selection, unrecorded
from .readers import read_nchs, read_sim

__version__ = "0.1.0"
__all__ = [
    "Comparison",
    "Ratio",
    "compare",
    "e_value",
    "mantel_haenszel",
    "read_nchs",
    "read_sim",
    "standardised",
    "tipping_selection",
    "unrecorded",
]
