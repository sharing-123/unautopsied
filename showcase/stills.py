"""Takes one still from every clip for the PyPI page, which cannot serve large animations, and the preview for shared links.

python showcase/stills.py          # after record.py and shrink.py
"""

import functools
import http.server
import io
import threading

import record
from PIL import Image, ImageStat
from playwright.sync_api import sync_playwright

out = record.ASSETS / "pypi"
out.mkdir(exist_ok=True)
for path in sorted(record.ASSETS.glob("*.webp")):
    clip = Image.open(path)
    frames = []
    for share in (0.15, 0.3, 0.45, 0.6, 0.75, 0.9):  # the frame with the strongest contrast
        clip.seek(int(clip.n_frames * share))
        frame = clip.convert("RGB")
        frames.append((ImageStat.Stat(frame.convert("L")).stddev[0], frame))
    max(frames, key=lambda f: f[0])[1].save(out / f"{path.stem}.jpg", quality=86, optimize=True, progressive=True)

handler = functools.partial(record.Quiet, directory=record.ROOT / "docs")
server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
record.PORT = server.server_address[1]
threading.Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome", args=record.ARGS)
    page = record.open_page(browser, 1200, 630)
    page.evaluate("shot.banner(0.5)")
    picture = Image.open(io.BytesIO(page.screenshot())).convert("RGB")
    picture.save(record.ROOT / "docs" / "cover.jpg", quality=88, optimize=True, progressive=True)
