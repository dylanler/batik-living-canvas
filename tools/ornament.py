from paint import *
import paint as p

gold = "ffc45c"
cream = "ffe39b"


def hibiscus():
    setup(600, 600, 2)
    ctx = p.ctx
    ctx.translate(300, 308)
    for j in range(5):
        ctx.rotate(2 * pi / 5)
        size = rand(0.9, 1.03)
        ctx.save()
        ctx.scale(size, size)
        pts = [
            (0, 0),
            (-13, -67, -155, -62, -149, -181),
            (-146, -225, -118, -211, -115, -238),
            (-99, -267, -73, -249, -58, -265),
            (-38, -287, -30, -260, -10, -274),
            (26, -293, 40, -257, 63, -269),
            (90, -277, 86, -244, 111, -248),
            (144, -249, 137, -206, 149, -198),
            (204, -83, 49, -35, 0, 0),
        ]
        path(pts)
        grad(
            c.RadialGradient(0, -14, 0, 5, -20, 287),
            ["4a0a30", "9d0f3a", "e01040", "fa3440", "ff6343", "ffb445"],
        )
        ctx.fill_preserve()
        stroke("570e39", 9)
        line(pts, gold, 4)
        ctx.save()
        path(pts)
        ctx.clip()
        for k in range(160):
            t = rand(-1, 1)
            d = rand(140, 279)
            x = t * 198
            y = -d + 67 * t * t
            h = choice(["f72136", "ffab59", "ffde70", "bf0b28", "8a0636"])
            line(
                [(0, 5), (36 + t * 13, -55, x * 0.76, -d * 0.5, x, y)],
                h,
                rand(1, 7),
                rand(0.09, 0.46),
            )
        for k in range(10):
            t = k / 4.5 - 1
            d = rand(172, 241)
            x = t * 150
            y = -d + 66 * t * t
            line(
                [(8, -18), (15, -65, x * 0.89, -d * 0.48, x, y)],
                "ffd359",
                rand(1, 2.7),
                0.72,
            )
            dot(x, y, rand(2.2, 4.5), cream)
        for k in range(47):
            x = rand(-130, 130)
            dot(
                x,
                -250 + 45 * (x / 130) ** 2 + rand(0, 24),
                rand(1.5, 4),
                cream,
                rand(0.45, 0.99),
            )
        ctx.restore()
        ctx.restore()
    glow(0, 0, 105, "6f0035")
    for i in range(40):
        a = rand(0, pi * 2)
        r = rand(18, 78)
        dot(cos(a) * r, sin(a) * r, rand(1, 4), gold)
    pts = [(0, 0), (47, -7, 77, -54, 105, -115), (123, -148, 148, -168, 176, -175)]
    line(pts, "631032", 16)
    line(pts, "ff9832", 11)
    line(pts, "fff395", 4)
    for i in range(47):
        a = rand(-pi, pi)
        x = rand(115, 178)
        y = -175 + (176 - x) * 0.76
        r = rand(13, 35)
        u = x + cos(a) * r
        v = y + sin(a) * r
        line([(x, y), (u, v)], "ffd537", 2)
        dot(u, v, rand(3, 6), "ffdb36")
        dot(u - 1, v - 1, 2, "fff9bf")
    for i in range(5):
        a = i * 0.7 - 2.2
        x = 176 + cos(a) * 39
        y = -175 + sin(a) * 39
        line([(176, -175), (x, y)], gold, 4)
        dot(x, y, 9, "ff9d24")
        dot(x, y, 5, "fff199")
    save("hibiscus", (640, 640))


def leaf(index):
    setup(300, 600, 2)
    ctx = p.ctx
    ctx.translate(150, 596)
    pts = [(0, 0), (-50, -123, -253, -266, 3, -588), (50, -458, 291, -292, 0, 0)]
    path(pts)
    grad(
        c.LinearGradient(0, 0, 11, -589),
        (
            ["061433", "093654", "0b5365", "359e91", "e4c56d"]
            if index
            else ["080f2c", "0c2246", "144676", "267e9b", "6eb5be"]
        ),
    )
    ctx.fill_preserve()
    stroke("e9af56", 4, 0.81)
    ctx.save()
    path(pts)
    ctx.clip()
    for k in [-1, 1]:
        for i in range(29):
            t = i / 29
            y = -53 - t * 461
            x = k * rand(140, 190)
            end = rand(80, 145)
            line(
                [(13 * sin(t * 5), y), (k * 40, y - 51, x * 0.76, y - 66, x, y - end)],
                choice(["49cbaf", "2c909c", "194173", "070d33"]),
                rand(2, 18),
                0.4,
            )
            if i % 3 == 0:
                x = k * (22 + 82 * sin(t * pi))
                y = -55 - t * 485
                line(
                    [
                        (13 * sin(t * 5), y),
                        (k * 40, y - 57, x * 0.8, y - 32, x, y - 88),
                    ],
                    "f9ca6b",
                    2,
                    0.66,
                )
                dot(x, y - 88, 3.2, gold)
    ctx.restore()
    line([(0, -4), (40, -245, -52, -474, 3, -582)], gold, 4, 0.92)
    for i in range(27):
        dot(10 + 13 * sin(i / 28 * 5), -54 - i * 18, rand(1, 3.5), cream, 0.85)
    save("leaf" + str(index), (210, 420))


def palm():
    setup(1000, 440, 2)
    ctx = p.ctx
    for j in [1, -1]:
        for i in range(68):
            t = i / 68
            x = 43 + t * 935
            y = 208
            s = (
                (sin(t * pi) ** 0.5 + 0.22)
                * rand(0.72, 1.22)
                * (0.95 if j > 0 else 0.77)
            )
            a = rand(70, 199) * s + 7
            b = j * 132 * s
            pts = [
                (x, y),
                (
                    x + a * 0.2,
                    y + b * 0.68,
                    x + a * 0.71,
                    y + b * 0.81,
                    x + a,
                    y + b * rand(0.88, 1.35),
                ),
                (
                    x + a * 0.72,
                    y + b * 0.67,
                    x + a * 0.24 + 25,
                    y + b * 0.48,
                    x + 11,
                    y,
                ),
            ]
            h = choice(
                ["0c2e48", "113452", "0c4f58", "082647", "071b30", "126362", "092749"]
            )
            fill(pts, h)
            line(
                pts,
                choice(["148679", "1f5860", "b99451", "174263", "d19349"]),
                rand(1, 3),
            )
            if i % 2 == 0:
                line(pts[:2], choice(["f9c561", "81c2a3", "35968d"]), rand(0.8, 2.8))
    fill([(0, 201), (1000, 210), (0, 219)], "12283b")
    line([(0, 201), (1000, 210)], gold, 4)
    save("frond", (1024, 450))


def daisy(x, y, r, n=8):
    ctx = p.ctx
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(r, r)
    for i in range(n):
        ctx.rotate(pi * 2 / n)
        pts = [
            (0, 0),
            (-0.05, -0.3, -0.52, -0.77, 0, -1),
            (0.52, -0.77, 0.05, -0.3, 0, 0),
        ]
        path(pts)
        grad(c.LinearGradient(0, 0, 0, -1), ["0c2849", "12798a", "f6bf50"])
        ctx.fill()
        line(pts, cream, 0.033)
        line([(0, -0.08), (0, -0.7)], gold, 0.032)
        dot(0, -0.8, 0.045, cream)
    dot(0, 0, 0.23, gold)
    dot(0, 0, 0.13, "ac3426")
    dot(0, 0, 0.065, "fff4b2")
    ctx.restore()


def fabric():
    setup(640, 640, 2)
    ctx = p.ctx
    grad(
        c.LinearGradient(0, 0, 0, 640),
        ["091634", "183575", "124467", "09818a", "0f3153", "111530"],
    )
    ctx.paint()
    for i in range(380):
        x = rand(0, 640)
        line(
            [(x, 0), (x + 80, 180, x - 68, 420, x, 640)],
            choice(["101137", "2b93b2", "d69c42"]),
            rand(1, 10),
            0.10,
        )
    for j in range(4):
        for k in range(-1, 5):
            x = k * 160 + 80 * (j % 2)
            y = j * 145 + 80
            pts = [
                (x, y),
                (x + 56, y - 79, x + 119, y - 65, x + 114, y - 10),
                (x + 109, y + 28, x + 65, y + 7, x + 84, y - 10),
            ]
            line(pts, gold, 3)
            line([(x, y), (x - 65, y + 113, x - 151, y + 72, x - 120, y + 36)], gold, 2)
            for i in range(12):
                a = pi * 2 * i / 12
                dot(x + cos(a) * 63, y + sin(a) * 63, 2.1, cream)
            daisy(x, y, 53 if (j + k) % 2 else 69)
    for y in [4, 12, 582, 625, 634]:
        line([(0, y), (640, y)], gold, 4)
    for x in range(0, 640, 40):
        pts = [(x, 584), (x - 16, 604), (x, 624), (x + 16, 604), (x, 584)]
        fill(pts, "b11f37")
        line(pts, cream, 2.3)
        dot(x, 604, 6, gold)
    save("cloth", (640, 640))
    setup(256, 256, 2)
    daisy(128, 128, 121)
    save("bloom", (256, 256))


def brush():
    # Tileable, irregular veins, fine brush marks and dye pooling
    n = 768

    def noise(x, y):
        xy = np.arange(n, dtype="f") / n
        return cv2.remap(
            np.random.rand(y, x).astype("f"),
            *np.meshgrid(xy * x, xy * y),
            cv2.INTER_CUBIC,
            borderMode=cv2.BORDER_WRAP
        )

    r = (
        noise(5, 5) * 0.47
        + noise(11, 11) * 0.21
        + noise(32, 32) * 0.18
        + noise(82, 82) * 0.09
        + noise(330, 330) * 0.05
    )
    g = (
        noise(56, 6) * 0.34
        + noise(173, 9) * 0.25
        + noise(340, 23) * 0.22
        + noise(693, 119) * 0.19
    )
    b = (
        noise(27, 11) * 0.39
        + noise(78, 17) * 0.3
        + noise(223, 43) * 0.16
        + noise(422, 92) * 0.15
    )
    Image.fromarray(np.uint8(np.clip(np.stack([r, g, b], -1) * 255, 0, 255))).save(
        "public/art/dye.png"
    )


if __name__ == "__main__":
    hibiscus()
    leaf(0)
    leaf(1)
    palm()
    fabric()
    brush()
