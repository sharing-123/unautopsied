"""Scales the recorded clips to the size at which the README shows them, so that the page opens quickly."""

from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from PIL import Image

ASSETS = Path(__file__).resolve().parent.parent / "assets"
WIDTH = {"banner": 1280, "journey": 960, "phone": 340}


def shrink(path):
    clip, width = Image.open(path), WIDTH.get(path.stem, 800)
    if clip.width <= width:
        return f"{path.name} is small enough"
    frames = []
    for i in range(clip.n_frames):
        clip.seek(i)
        frames.append(clip.convert("RGB").resize((width, width * clip.height // clip.width), Image.LANCZOS))
    frames[0].save(path, save_all=True, append_images=frames[1:], duration=71, loop=0, quality=66, method=4)
    return f"{path.name} {path.stat().st_size / 1e6:.1f} MB"


if __name__ == "__main__":
    with ProcessPoolExecutor(5) as pool:
        print(*pool.map(shrink, sorted(ASSETS.glob("*.webp"))), sep="\n")
