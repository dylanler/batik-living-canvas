"""Draw the original silk plates used by the shaders. Run from project root."""

import cairocffi as c
import numpy as np
import math, random
from PIL import Image
import cv2
from math import cos, sin, pi, exp, sqrt, atan2
from random import uniform as rand, choice

random.seed(53)
np.random.seed(25)


def setup(w, h, s=1):
    global ctx, surf
    surf = c.ImageSurface(c.FORMAT_ARGB32, round(w * s), round(h * s))
    ctx = c.Context(surf)
    ctx.scale(s, s)
    ctx.set_line_cap(c.LINE_CAP_ROUND)


def rgb(h):
    return tuple(int(h[i : i + 2], 16) / 255 for i in (0, 2, 4))


def col(h, a=1):
    ctx.set_source_rgba(*rgb(h), a)


def dot(x, y, r, h, a=1):
    col(h, a)
    ctx.arc(x, y, r, 0, 2 * pi)
    ctx.fill()


def path(pts):
    ctx.new_path()
    ctx.move_to(*pts[0])
    for p in pts[1:]:
        if len(p) == 2:
            ctx.line_to(*p)
        else:
            ctx.curve_to(*p)


def stroke(h, w, a=1):
    col(h, a)
    ctx.set_line_width(w)
    ctx.stroke()


def line(pts, h, w, a=1):
    path(pts)
    stroke(h, w, a)


def fill(pts, h, a=1):
    path(pts)
    col(h, a)
    ctx.fill()


def grad(g, colors):
    for i, h in enumerate(colors):
        g.add_color_stop_rgb(i / (len(colors) - 1), *rgb(h))
    ctx.set_source(g)


def ring(x, y, r, h, w, a=1):
    ctx.arc(x, y, r, 0, 2 * pi)
    stroke(h, w, a)


def save(name, size=None):
    surf.flush()
    img = Image.frombuffer(
        "RGBa",
        (surf.get_width(), surf.get_height()),
        surf.get_data(),
        "raw",
        "BGRa",
        0,
        1,
    ).convert("RGBA")
    if size:
        img = img.resize(size, Image.Resampling.LANCZOS)
    img.save("public/art/" + name + ".webp", quality=94, method=5)


def wave(points, width, palette, density=1):
    pts = []
    for i in range(1, len(points)):
        p0 = np.array(points[i - 1][-2:])
        a, b, d = np.reshape(points[i], (3, 2))
        t = np.linspace(0, 1, 80, endpoint=False)[:, None]
        pts.extend(
            (1 - t) ** 3 * p0
            + 3 * (1 - t) ** 2 * t * a
            + 3 * t**2 * (1 - t) * b
            + t**3 * d
        )
    xy = np.array(pts)
    arc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(xy, axis=0), axis=1))]
    u = np.linspace(0, 1, int(arc[-1] / 4))
    flat = lambda data: np.interp(u * arc[-1], arc, data)
    x, y = flat(xy[:, 0]), flat(xy[:, 1])
    a = np.arctan2(np.gradient(y), np.gradient(x))
    w = np.interp(u, np.linspace(0, 1, len(width)), width)

    def track(k, l, r, dev):
        v = k * w + dev
        return list(zip((x + np.sin(a) * v)[l:r], (y - np.cos(a) * v)[l:r]))

    for i in range(22):
        k = (i - 10.5) / 11
        line(
            track(k, 0, -1, 0),
            palette[int((i / 22) * len(palette))],
            max(w) * 0.13,
            0.32,
        )
    for i in range(int(max(w) * 1.8 * density)):
        k = rand(-1, 1)
        h = (
            choice(palette)
            if rand(0, 1) < 0.42
            else palette[int((k + 1) * 0.4999 * len(palette))]
        )
        l = random.randint(0, len(u) - 10)
        r = min(len(u), l + random.randint(8, 115))
        pts = track(k, l, r, np.sin(u * rand(10, 50)) * rand(-4, 4))
        line(pts, h, rand(1, 7), rand(0.28, 0.93))
    for k in [-0.93, -0.82, -0.3, 0.4, 0.88, 0.99]:
        pts = track(k, 0, -1, 0)
        line(
            pts,
            choice(["ffda86", "ffe6a3", "ffb645", "fce8b0", "8cead9"]),
            rand(0.75, 2.8),
            rand(0.53, 0.99),
        )
        if rand(0, 1) < 0.55:
            for i, p in enumerate(track(k + 0.058, 0, -1, 0)[::3]):
                dot(*p, rand(0.6, 2.5), "ffda86", 0.85)
    for i in range(int(len(u) * 0.15)):
        k = rand(-1, 1)
        p = random.randint(0, len(u) - 15)
        line(
            track(k, p, p + random.randint(2, 14), 0),
            choice(["fff6bb", "ec9f42", "b5f4ec"]),
            rand(0.65, 2.3),
            rand(0.3, 0.98),
        )


def glow(x, y, r, h, opacity=1):
    g = c.RadialGradient(x, y, 0, x, y, r)
    for t, v in [(0, 1), (0.1, 0.64), (0.4, 0.18), (1, 0)]:
        g.add_color_stop_rgba(t, *rgb(h), opacity * v)
    ctx.set_source(g)
    ctx.arc(x, y, r, 0, 2 * pi)
    ctx.fill()


def star(x, y, r):
    glow(x, y, r * 4, "ffbf49", 0.55)
    pts = []
    for i in range(16):
        a = i * pi / 8
        d = r * (0.13 if i % 2 else 0.43 if i % 4 else 1.2 if i % 8 else 0.87)
        pts.append([x + cos(a) * d, y + sin(a) * d])
    fill(pts, "ffeab1")
    dot(x, y, r * 0.22, "fffdda")


def sky():
    W = 8192
    H = 1408
    setup(W, H)
    ctx.translate(4096, 1024)
    grad(
        c.LinearGradient(0, -730, 0, 50),
        ["080e2c", "0c1642", "102861", "165388", "37a5b6", "ffd182", "ed7245"],
    )
    ctx.paint()
    ctx.scale(1, -1)
    for i in range(18000):
        x, y = rand(-4096, 4096), rand(40, 1024)
        dot(
            x,
            y,
            rand(0.4, 1.7),
            choice(["fbd98e", "ccfaff", "b8dcfc"]),
            rand(0.16, 0.88),
        )
    deep = [
        "142863",
        "153880",
        "1b5aa2",
        "2489b2",
        "52bfc8",
        "499cca",
        "194683",
        "112460",
    ]
    teal = ["256292", "379cae", "57d6d1", "91e1d5", "ffd480", "77babb", "285f9e"]
    fire = ["c44f38", "fa823c", "ffad42", "fed072", "ffedaa", "fbb647", "d06d37"]
    for dx in [-4096, -2048, 0, 2048, 4096]:
        ctx.save()
        ctx.translate(dx, 0)
        wave(
            [
                [-1090, 610],
                [-410, 880, -440, 260, 90, 505],
                [540, 752, 570, 900, 1110, 650],
            ],
            [1, 80, 56, 4],
            deep,
        )
        wave(
            [
                [-1190, 230],
                [-720, 10, -496, 186, -365, 219],
                [-110, 277, -45, 70, 310, 140],
                [570, 192, 862, 69, 1160, 147],
            ],
            [1, 51, 16, 25, 2],
            teal,
        )
        wave(
            [
                [-1120, 285],
                [-846, 190, -638, 487, -390, 467],
                [-164, 448, -231, 214, -379, 295],
                [-471, 345, -351, 440, -320, 373],
                [-307, 336, -355, 342, -345, 365],
            ],
            [1, 35, 72, 107, 60, 38, 22, 5],
            deep,
        )
        wave(
            [
                [-1015, 185],
                [-663, 420, -560, 556, -309, 542],
                [-10, 525, -91, 274, 89, 327],
                [205, 358, 227, 525, 120, 548],
                [5, 569, -10, 429, 79, 450],
                [123, 459, 100, 509, 69, 488],
            ],
            [3, 25, 67, 46, 46, 29, 28, 4],
            teal,
        )
        wave(
            [
                [-712, 246],
                [-312, 645, -232, 8, 95, 260],
                [333, 445, 517, 543, 706, 510],
                [943, 469, 773, 209, 631, 327],
                [550, 392, 688, 476, 708, 407],
                [720, 366, 665, 367, 676, 395],
            ],
            [3, 31, 46, 24, 38, 102, 66, 41, 12, 1],
            deep,
        )
        wave(
            [
                [235, 173],
                [521, 184, 474, 402, 677, 278],
                [897, 155, 809, 515, 1162, 478],
            ],
            [1, 25, 47, 26, 1],
            teal,
        )
        wave(
            [
                [-1060, 110],
                [-795, 175, -637, 25, -428, 138],
                [-250, 236, -60, 27, 158, 101],
                [409, 201, 548, 58, 810, 168],
                [969, 234, 1035, 159, 1127, 100],
            ],
            [1, 29, 16, 29, 12, 28, 1],
            fire,
        )
        wave(
            [
                [-830, 199],
                [-602, 246, -507, 49, -310, 165],
                [-162, 246, -21, 144, 66, 158],
                [176, 186, 124, 284, 55, 248],
                [16, 224, 72, 193, 72, 227],
            ],
            [1, 13, 31, 23, 28, 18, 1],
            teal,
        )
        wave(
            [
                [-1010, 70],
                [-614, 198, -590, 35, -247, 84],
                [66, 144, 362, 42, 679, 94],
                [870, 126, 880, 233, 1094, 162],
            ],
            [1, 12, 24, 17, 10, 1],
            fire,
        )
        ctx.restore()
    for i in range(800):
        x, y = rand(-4096, 4096), rand(125, 986)
        star(x, y, rand(2.3, 11) if i % 9 else rand(11, 21))
    surf.flush()
    img = (
        np.frombuffer(surf.get_data(), dtype=np.uint8).reshape(H, W, 4)[:, :, :3].copy()
    )
    X, Y = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))

    def noise(w, h):
        return cv2.resize(
            np.random.randn(h, w).astype("f"), (W, H), interpolation=cv2.INTER_CUBIC
        )

    def jiggle():
        return noise(600, 180) * 1.14 + noise(2000, 600) * 0.55 + noise(66, 20) * 3

    img = cv2.remap(
        img,
        X + jiggle(),
        Y + jiggle() * 0.69,
        cv2.INTER_LINEAR,
        borderMode=cv2.BORDER_WRAP,
    )
    img = np.clip(
        img + (noise(126, 66) * 5 + noise(2900, 1100) * 3)[:, :, None], 0, 255
    ).astype("uint8")
    # Ease into the opposite end to hide the longitude seam in a full orbit.
    a = np.linspace(0, pi, 192, endpoint=False)
    edge = (0.5 + 0.5 * np.cos(a))[None, :, None] * 0.5
    left = img[:, :192].copy()
    right = img[:, :-193:-1].copy()
    img[:, :192] = left * (1 - edge) + right * edge
    img[:, :-193:-1] = right * (1 - edge) + left * edge
    cv2.imwrite("public/art/sky.webp", img, [cv2.IMWRITE_WEBP_QUALITY, 91])


if __name__ == "__main__":
    sky()
