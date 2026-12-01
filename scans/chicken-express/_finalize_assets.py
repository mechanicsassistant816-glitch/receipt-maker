"""Trim leftover counter, recrop logo, copy overlay assets into src/."""

from pathlib import Path
import shutil

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent
SRC_ASSETS = ROOT.parent.parent / "src" / "assets"
SCAN = ROOT / "scan.png"
ASSETS = ROOT / "assets"


def main() -> None:
    ASSETS.mkdir(exist_ok=True)
    SRC_ASSETS.mkdir(exist_ok=True)
    scan = Image.open(SCAN).convert("RGB")
    # Drop leftover counter / empty tail after TOTAL
    trimmed = scan.crop((0, 0, scan.size[0], 930))
    trimmed.save(SCAN)
    print("trimmed", trimmed.size)

    # Logo lockup (Chicken word + bird + EXPRESS), keep paper
    logo = trimmed.crop((105, 98, 430, 212))
    logo.save(ASSETS / "logo-paper.png")

    g = np.asarray(logo.convert("L"))
    # keep dark ink, paper transparent
    alpha = np.clip((150 - g) * 4, 0, 255).astype(np.uint8)
    rgba = np.zeros((g.shape[0], g.shape[1], 4), dtype=np.uint8)
    rgba[:, :, 0:3] = 0
    rgba[:, :, 3] = alpha
    # tighten
    ys, xs = np.where(alpha > 20)
    pad = 3
    box = (
        max(0, int(xs.min()) - pad),
        max(0, int(ys.min()) - pad),
        min(g.shape[1], int(xs.max()) + 1 + pad),
        min(g.shape[0], int(ys.max()) + 1 + pad),
    )
    Image.fromarray(rgba, "RGBA").crop(box).save(ASSETS / "logo.png")
    print("logo", Image.open(ASSETS / "logo.png").size)

    shutil.copy2(SCAN, SRC_ASSETS / "chicken-express-scan.png")
    shutil.copy2(ASSETS / "logo.png", SRC_ASSETS / "chicken-express-logo.png")
    print("copied to", SRC_ASSETS)


if __name__ == "__main__":
    main()
