"""The Joyband 3D set. Each function builds one object around the origin, z up."""
import math

from kit import (C, ball, bevel, box, cyl, group, lathe, lumpy, mat, mesh, plate_shape, ring, rnd, rounded_rect,
                 scatter, spline, tube)

TAU = 2 * math.pi


def dish(r, material, rim=None, depth=0.16, **kw):
    """A shallow plate with a soft lip; optional coloured band on the rim."""
    g = group(**kw)
    lathe([(0, 0), (r * 0.55, 0), (r * 0.72, depth * 0.25), (r * 0.97, depth * 0.95), (r, depth * 1.12), (r * 0.965, depth * 1.2),
           (r * 0.74, depth * 0.62), (r * 0.58, depth * 0.42), (0, depth * 0.4)], material, parent=g)
    if rim:
        lathe([(r * 0.77, depth * 0.695), (r * 0.84, depth * 0.895), (r * 0.92, depth * 1.11)], rim, parent=g, loc=(0, 0, 0.012))
    return g


def cloche():
    tray = mat("steel", rough=0.3)
    dish(1.5, tray, depth=0.14)
    ring(1.06, 0.05, mat("white", rough=0.3), loc=(0, 0, 0.14))
    dome = [(1.06, 0.12), (1.06, 0.3), (1.0, 0.62), (0.82, 0.93), (0.5, 1.15), (0.2, 1.225), (0, 1.235)]
    lathe(dome, mat("lime", rough=0.2, coat=0.9), loc=(0, 0, 0))
    ring(1.075, 0.065, mat("lime_hi", rough=0.25), loc=(0, 0, 0.2))
    cyl(0.1, 0.14, mat("white"), loc=(0, 0, 1.28))
    ball(0.17, mat("white", rough=0.25), squash=0.86, loc=(0, 0, 1.45))


def chair(parent, seat, legs):
    g = group(parent=parent)
    cyl(0.5, 0.26, seat, edge=0.12, loc=(0, 0, 0.62), parent=g)
    # Curved padded back, opening towards -y.
    path = [(0.56 * math.cos(a), 0.56 * math.sin(a), 0) for a in (math.radians(d) for d in range(-18, 199, 12))]
    for z, r in ((0.82, 0.12), (1.0, 0.13), (1.17, 0.13)):
        tube([(x, y, z + 0.16 * max(0, math.sin(math.atan2(y, x)))) for x, y, _ in path], r, seat, parent=g)
        for x, y in (path[0][:2], path[-1][:2]):
            ball(r, seat, loc=(x, y, z + 0.16 * max(0, math.sin(math.atan2(y, x)))), parent=g)
    for a in (45, 135, 225, 315):
        x, y = math.cos(math.radians(a)), math.sin(math.radians(a))
        tube([(0.3 * x, 0.3 * y, 0.52), (0.44 * x, 0.44 * y, 0.0)], 0.055, legs, taper=[1, 0.7], smooth_path=False, parent=g)
    return g


def glass(parent, loc, wine="beet"):
    g = group(loc=loc, parent=parent)
    clear = mat("#eef3ee", rough=0.08, coat=0.6, glass=0.55)
    lathe([(0.13, 0), (0.13, 0.012), (0.025, 0.03), (0.02, 0.2), (0.06, 0.24), (0.13, 0.33), (0.135, 0.46), (0.11, 0.56)], clear, parent=g)
    lathe([(0, 0.25), (0.06, 0.255), (0.118, 0.33), (0.122, 0.41), (0, 0.41)], mat(wine, rough=0.2), smooth_profile=False, parent=g)
    return g


def set_table(parent=None):
    g = group(parent=parent)
    folds = 11

    def cloth(a, t, r, z):
        k = max(0.0, (t - 0.42) / 0.58) ** 1.3
        return r + 0.075 * k * math.sin(folds * a) + 0.03 * k * math.sin(5 * a + 1), z
    lathe([(0, 1.1), (0.9, 1.1), (1.1, 1.09), (1.17, 1.0), (1.17, 0.8), (1.2, 0.45), (1.26, 0.06)], mat("white", rough=0.6, coat=0.05), steps=220, wobble=cloth, parent=g)

    def overlay(a, t, r, z):
        k = max(0.0, (t - 0.5) / 0.5) ** 1.2
        # Four soft points, like a square cloth laid over a round table.
        return r + 0.018 * k * math.cos(8 * a), z - k * 0.2 * (0.5 + 0.5 * math.cos(4 * a))
    lathe([(0, 1.118), (0.9, 1.118), (1.11, 1.108), (1.195, 1.02), (1.2, 0.9), (1.205, 0.82)], mat("lime", rough=0.55, coat=0.05), steps=220, wobble=overlay, parent=g)
    for side in (-1, 1):
        dish(0.36, mat("white", rough=0.25), rim=mat("teal"), depth=0.07, loc=(0.62 * side, -0.12, 1.12), parent=g)
        cyl(0.19, 0.015, mat("sage_light"), loc=(0.62 * side, -0.12, 1.16), parent=g)
        glass(g, (0.42 * side, 0.42, 1.12))
    # Cloche in the middle.
    d = group(loc=(0, -0.28, 1.13), scale=0.34, parent=g)
    lathe([(0, 0), (1.2, 0), (1.45, 0.1), (1.4, 0.16), (1.05, 0.1), (0, 0.1)], mat("coal", rough=0.3), parent=d)
    lathe([(1.02, 0.1), (1.04, 0.32), (0.96, 0.66), (0.72, 0.98), (0.36, 1.15), (0, 1.2)], mat("gold", rough=0.22, metal=0.35, coat=0.8), parent=d)
    ball(0.17, mat("coal"), loc=(0, 0, 1.34), parent=d)
    # Candle.
    cyl(0.07, 0.3, mat("white", rough=0.5), loc=(0, 0.42, 1.27), parent=g)
    lathe([(0, 0), (0.05, 0.05), (0.04, 0.12), (0, 0.22)], mat("flame", emit=2.2), loc=(0, 0.42, 1.43), parent=g)
    return g


def table():
    set_table()
    seat_a, seat_b, legs = mat("teal", rough=0.6, coat=0.1), mat("wood", rough=0.6, coat=0.1), mat("wood_light", rough=0.45)
    a = group(loc=(-1.78, 0.18, 0), rot=(0, 0, 96), scale=1.12)
    chair(a, seat_a, legs)
    b = group(loc=(1.78, 0.18, 0), rot=(0, 0, -96), scale=1.12)
    chair(b, seat_b, legs)


def armchair():
    chair(None, mat("teal", rough=0.62, coat=0.1), mat("wood", rough=0.45))
    cyl(0.43, 0.16, mat("#6a9a8f", rough=0.65, coat=0.05), edge=0.08, loc=(0, -0.03, 0.78))


def bell():
    cyl(1.2, 0.26, mat("coal", rough=0.3), edge=0.1, loc=(0, 0, 0.13))
    cyl(1.02, 0.1, mat("sage", rough=0.35), loc=(0, 0, 0.3))
    lathe([(0.98, 0.36), (1.0, 0.46), (0.93, 0.78), (0.72, 1.1), (0.4, 1.29), (0.12, 1.34), (0, 1.345)], mat("gold", rough=0.2, metal=0.45, coat=0.9))
    ring(0.985, 0.045, mat("gold", rough=0.25, metal=0.45), loc=(0, 0, 0.4))
    cyl(0.09, 0.22, mat("white"), loc=(0, 0, 1.42))
    ball(0.17, mat("coal", rough=0.22, coat=0.9), squash=0.75, loc=(0, 0, 1.56))
    # Sound marks.
    for side in (-1, 1):
        for r, z in ((1.42, 1.25), (1.72, 1.28)):
            arc = [(side * r * math.cos(math.radians(d)), 0, 0.55 + r * math.sin(math.radians(d)) * 0.9) for d in range(24, 53, 4)]
            tube(arc, 0.055, mat("coal"))
            for p in (arc[0], arc[-1]):
                ball(0.055, mat("coal"), loc=p)


def calendar():
    g = group(rot=(90, 0, 0), loc=(0, 0, 1.3))
    box((2.5, 2.4, 0.34), mat("white", rough=0.4), r=0.16, parent=g)
    plate_shape(rounded_rect(2.5, 0.78, 0.26), 0.42, mat("lime", rough=0.3), edge=0.09, loc=(0, 0.86, 0.02), parent=g)
    for x in (-0.68, 0.68):
        tube([(x, 1.02, -0.26), (x, 1.36, -0.2), (x, 1.46, 0.06), (x, 1.3, 0.3), (x, 1.02, 0.3)], 0.075, mat("coal", rough=0.28), parent=g)
    xs, ys = (-0.84, -0.28, 0.28, 0.84), (0.16, -0.36, -0.88)
    for j, y in enumerate(ys):
        for i, x in enumerate(xs):
            if (i, j) == (2, 1):
                continue
            box((0.4, 0.36, 0.12), mat("sage_light"), r=0.055, loc=(x, y, 0.19), parent=g)
    box((0.62, 0.58, 0.24), mat("coal", rough=0.28), r=0.11, loc=(0.28, -0.36, 0.26), parent=g)
    tube([(0.12, -0.36, 0.41), (0.24, -0.48, 0.41), (0.46, -0.22, 0.41)], 0.048, mat("lime_hi"), smooth_path=False, parent=g)
    for p in ((0.12, -0.36, 0.41), (0.24, -0.48, 0.41), (0.46, -0.22, 0.41)):
        ball(0.048, mat("lime_hi"), loc=p, parent=g)


# ---- cuisines -------------------------------------------------------------

def _leaf(parent, loc, rot, scale=1.0, color="leaf"):
    verts, faces, n, m = [], [], 14, 6
    for i in range(n + 1):
        t = i / n
        w = 0.34 * math.sin(math.pi * t ** 0.8) ** 0.9
        for j in range(-m, m + 1):
            u = j / m
            verts.append((t, u * w, 0.16 * math.sin(math.pi * t) - 0.1 * (1 - abs(u)) * math.sin(math.pi * t)))
    k = 2 * m + 1
    for i in range(n):
        for j in range(k - 1):
            faces.append((i * k + j, (i + 1) * k + j, (i + 1) * k + j + 1, i * k + j + 1))
    o = mesh(verts, faces, mat(color, rough=0.45))
    s = o.modifiers.new("solid", "SOLIDIFY")
    s.thickness = 0.035
    o.parent = parent
    o.location = loc
    o.rotation_euler = [math.radians(a) for a in rot]
    o.scale = (scale,) * 3
    return o


def _petals(parent, r, z, count, size, color, tilt=0.0):
    """Cotton-flower dots around a plate rim or a teapot."""
    for i in range(count):
        a = TAU * i / count
        ball(size, mat(color, rough=0.3), squash=0.35, loc=(r * math.cos(a), r * math.sin(a), z), rot=(0, tilt, math.degrees(a)), parent=parent)


def plov():
    cobalt, white = mat("cobalt", rough=0.2, coat=0.8), mat("white", rough=0.22, coat=0.7)
    dish(1.75, cobalt, depth=0.26)
    lathe([(0, 0.112), (0.9, 0.112), (1.06, 0.125)], white)
    _petals(None, 1.42, 0.215, 18, 0.085, "white", -22)
    ring(1.71, 0.028, mat("gold", rough=0.3, metal=0.4), loc=(0, 0, 0.3))
    r = rnd(4)

    def top(x, y):
        d = math.hypot(x, y) / 1.2
        return 0.1 + 0.74 * max(0.0, 1 - d ** 2.1)
    lathe([(0, 0.8), (0.45, 0.74), (0.85, 0.46), (1.12, 0.16), (1.18, 0.08)], mat("#f3c564", rough=0.6))
    grain = ball(0.04, mat("rice", rough=0.45))
    grain.scale = (1, 1, 1)
    for v in grain.data.vertices:
        v.co.x *= 2.5
    spots = []
    for _ in range(2600):
        a, d = r.uniform(0, TAU), 1.2 * math.sqrt(r.random())
        x, y = d * math.cos(a), d * math.sin(a)
        spots.append(((x, y, top(x, y) + r.uniform(-0.01, 0.03)), (r.uniform(-25, 25), r.uniform(-30, 30), r.uniform(0, 360)), r.uniform(0.85, 1.15)))
    scatter(grain, spots)
    for _ in range(64):
        a, d = r.uniform(0, TAU), r.uniform(0.15, 1.05)
        x, y = d * math.cos(a), d * math.sin(a)
        box((r.uniform(0.26, 0.4), 0.065, 0.065), mat("carrot", rough=0.35), r=0.022, loc=(x, y, top(x, y) + 0.045),
            rot=(0, math.degrees(d * 0.62) * (1 if math.cos(a) > 0 else -1) * 0.6, r.uniform(0, 180)))
    for _ in range(20):
        a, d = r.uniform(0, TAU), r.uniform(0.3, 1.08)
        x, y = d * math.cos(a), d * math.sin(a)
        ball(0.06, mat("#e9b65a", rough=0.5), loc=(x, y, top(x, y) + 0.05))
    for i, (x, y, rz) in enumerate(((-0.34, -0.22, 20), (0.3, -0.34, -30), (0.02, 0.2, 60), (0.42, 0.12, 10), (-0.4, 0.26, -10))):
        o = box((0.44, 0.36, 0.3), mat("meat", rough=0.42, coat=0.5), r=0.11, loc=(x, y, top(x, y) + 0.12), rot=(8 * i - 16, 10, rz))
        lumpy(o, 0.09, 0.3)
    # Whole garlic head on top, the way plov is served.
    lathe([(0, 0), (0.16, 0.01), (0.235, 0.1), (0.2, 0.21), (0.075, 0.29), (0.045, 0.4), (0.0, 0.42)], mat("cream", rough=0.45),
          wobble=lambda a, t, rr, z: (rr * (1 + 0.1 * abs(math.sin(4 * a)) - 0.05), z), loc=(-0.02, -0.1, 0.96))


def teapot():
    cobalt, white, gold = mat("cobalt", rough=0.16, coat=0.9), mat("white", rough=0.2, coat=0.8), mat("gold", rough=0.25, metal=0.45)
    g = group(loc=(-0.35, 0.2, 0))
    lathe([(0, 0), (0.5, 0), (0.54, 0.07), (0.74, 0.2), (0.93, 0.5), (0.9, 0.82), (0.66, 1.1), (0.44, 1.2)], cobalt, parent=g)
    lathe([(0.47, 1.18), (0.4, 1.27), (0.2, 1.36), (0, 1.39)], cobalt, parent=g)
    ring(0.455, 0.035, gold, loc=(0, 0, 1.19), parent=g)
    ring(0.535, 0.03, gold, loc=(0, 0, 0.045), parent=g)
    ball(0.1, gold, loc=(0, 0, 1.46), parent=g)
    # White cotton flowers: four petals and a gold centre.
    for k in range(7):
        a = TAU * k / 7 - 1.75
        q = group(loc=(0.925 * math.cos(a), 0.925 * math.sin(a), 0.56), rot=(90, 0, math.degrees(a) + 90), parent=g)
        for p in range(4):
            b = TAU * p / 4
            ball(0.105, white, squash=0.3, loc=(0.115 * math.cos(b), 0.115 * math.sin(b), 0.0), parent=q)
        ball(0.05, gold, loc=(0, 0, 0.02), parent=q)
    _petals(g, 0.74, 1.03, 16, 0.045, "white", 55)
    tube([(0.82, 0, 0.42), (1.12, 0, 0.6), (1.2, 0, 0.92), (1.42, 0, 1.16)], 0.155, cobalt, taper=[1.15, 0.9, 0.68, 0.56], parent=g)
    ring(0.088, 0.024, gold, loc=(1.425, 0, 1.165), rot=(0, 48, 0), parent=g)
    tube([(-0.74, 0, 1.02), (-1.2, 0, 1.06), (-1.34, 0, 0.72), (-1.16, 0, 0.4), (-0.84, 0, 0.34)], 0.085, cobalt, parent=g)
    c = group(loc=(1.0, -0.95, 0))
    lathe([(0, 0), (0.22, 0), (0.24, 0.06), (0.42, 0.2), (0.53, 0.46), (0.5, 0.465), (0.4, 0.24), (0.2, 0.12), (0, 0.1)], cobalt, parent=c)
    ring(0.515, 0.022, gold, loc=(0, 0, 0.465), parent=c)
    cyl(0.462, 0.02, mat("#c9792b", rough=0.1, coat=0.9), edge=0.005, loc=(0, 0, 0.36), parent=c)
    _petals(c, 0.45, 0.25, 11, 0.06, "white", 62)


def khinkali():
    dish(1.7, mat("white", rough=0.22, coat=0.7), rim=mat("teal", rough=0.3), depth=0.22)
    dough = mat("dough", rough=0.42, coat=0.45, sss=0.15)

    def dumpling(loc, rot, s):
        g = group(loc=loc, rot=rot, scale=s)
        n = 15

        def pleat(a, t, r, z):
            k = min(1.0, max(0.0, (t - 0.28) / 0.35)) * (1.0 if t < 0.82 else max(0.25, (1 - t) / 0.18))
            return r * (1 + 0.085 * k * math.sin(n * (a + t * 0.9))), z
        lathe([(0, 0), (0.42, 0.0), (0.63, 0.13), (0.66, 0.34), (0.5, 0.58), (0.25, 0.74), (0.125, 0.86), (0.12, 0.96), (0.17, 1.04), (0.1, 1.1), (0, 1.1)],
              dough, steps=260, wobble=pleat, parent=g)
    dumpling((-0.62, -0.34, 0.1), (0, -4, 10), 0.98)
    dumpling((0.62, -0.38, 0.1), (0, 5, 70), 1.0)
    dumpling((0.02, 0.6, 0.1), (-4, 0, 130), 1.04)
    r = rnd(9)
    pepper = ball(0.018, mat("#3a2a24", rough=0.6))
    scatter(pepper, [((x, y, 0.16 + 0.02 * r.random()), (0, 0, 0), r.uniform(0.7, 1.4)) for x, y in
                     ((d * math.cos(a), d * math.sin(a)) for a, d in ((r.uniform(0, TAU), r.uniform(0.2, 1.1)) for _ in range(46)))])
    _leaf(None, (0.1, -1.08, 0.16), (0, -14, 18), 0.42)
    _leaf(None, (0.08, -1.06, 0.16), (0, -18, 152), 0.36)


def shashlik():
    dish(1.8, mat("coal", rough=0.28, coat=0.6), depth=0.2)
    ring(1.78, 0.03, mat("gold", rough=0.3, metal=0.45), loc=(0, 0, 0.225))
    r = rnd(12)
    bread = lathe([(0, 0.0), (0.9, 0.0), (1.22, 0.06), (1.3, 0.15), (1.16, 0.24), (0.85, 0.2), (0.4, 0.15), (0, 0.15)], mat("#e5ad66", rough=0.6, coat=0.1), loc=(0, 0.08, 0.1))
    lumpy(bread, 0.05, 0.5, subdiv=0)
    for a in range(26):
        t = TAU * a / 26
        ball(0.022, mat("cream"), squash=0.6, loc=(1.12 * math.cos(t), 0.08 + 1.12 * math.sin(t), 0.35))
    steel = mat("steel", rough=0.18, metal=0.85)
    for k, (y, z) in enumerate(((-0.46, 0.5), (0.06, 0.52), (0.58, 0.5))):
        g = group(loc=(0, y, z), rot=(0, 0, 11))
        tube([(-2.1, 0, 0), (2.0, 0, 0)], 0.034, steel, smooth_path=False, parent=g)
        ring(0.12, 0.03, steel, loc=(-2.21, 0, 0), rot=(90, 0, 0), parent=g)
        x = -1.12
        for i in range(5):
            o = box((0.4, 0.42, 0.38), mat("meat" if (i + k) % 2 else "meat_dark", rough=0.36, coat=0.6), r=0.11, loc=(x, 0, 0), rot=(r.uniform(-28, 28), r.uniform(-6, 6), r.uniform(-6, 6)), parent=g)
            lumpy(o, 0.085, 0.28)
            x += 0.31
            if i < 4:
                color = ("tomato", "leaf", "onion", "tomato")[(i + k) % 4]
                cyl(0.23, 0.085, mat(color, rough=0.3, coat=0.6), edge=0.035, loc=(x, 0, 0), rot=(0, 90, 0), parent=g)
                x += 0.27
    for x, y, t in ((0.95, -1.02, 10), (1.22, -0.78, -16), (-1.02, -0.98, 12)):
        ring(0.17, 0.034, mat("#e8c9d6", rough=0.25, coat=0.7), loc=(x, y, 0.27), rot=(t, 8, 0))
    _leaf(None, (-0.4, -1.22, 0.2), (0, -14, 12), 0.42)
    _leaf(None, (-0.42, -1.2, 0.2), (0, -14, 160), 0.34)


def sushi():
    plate = box((3.5, 2.3, 0.16), mat("coal", rough=0.3, coat=0.6), r=0.07, loc=(0, 0, 0.16))
    plate.name = "board"
    for x in (-1.2, 1.2):
        box((0.34, 1.9, 0.16), mat("coal", rough=0.35), r=0.06, loc=(x, 0, 0.06))
    r = rnd(31)
    white, rice = mat("white", rough=0.5, coat=0.15), ball(0.052, mat("#fffaf0", rough=0.45))
    for v in rice.data.vertices:
        v.co.x *= 1.7
    spots = []

    def grains(x, y, z, count, inside):
        for _ in range(count):
            gx, gy, gz = inside()
            spots.append(((x + gx, y + gy, z + gz), (r.uniform(-60, 60), r.uniform(-60, 60), r.uniform(0, 360)), r.uniform(0.85, 1.1)))

    # Nigiri: a pillow of rice with salmon over it.
    salmon, stripe = mat("#f58a4e", rough=0.26, coat=0.8), mat("#ffd9bd", rough=0.3, coat=0.7)
    for x, y, rz in ((-0.98, -0.5, 14), (-0.1, -0.56, 8)):
        g = group(loc=(x, y, 0.24), rot=(0, 0, rz))
        box((0.56, 1.14, 0.36), white, r=0.16, loc=(0, 0, 0.2), parent=g)
        for _ in range(170):
            a, side = r.uniform(0, TAU), r.uniform(0.06, 0.3)
            px, py = 0.27 * math.cos(a) / max(abs(math.cos(a)), abs(math.sin(a))), 0.55 * math.sin(a) / max(abs(math.cos(a)), abs(math.sin(a)))
            c_, s_ = math.cos(math.radians(rz)), math.sin(math.radians(rz))
            spots.append(((x + px * c_ - py * s_, y + px * s_ + py * c_, 0.24 + side), (r.uniform(-60, 60), r.uniform(-60, 60), r.uniform(0, 360)), r.uniform(0.85, 1.1)))
        arc = [(0, -0.74, 0.22), (0, -0.62, 0.4), (0, -0.3, 0.5), (0, 0.3, 0.5), (0, 0.62, 0.4), (0, 0.74, 0.22)]
        for off in (-0.17, 0, 0.17):
            tube([(off, b, c) for _, b, c in arc], 0.135, salmon, parent=g)
        for t in (-0.42, -0.14, 0.14, 0.42):
            tube([(-0.28, t - 0.1, 0.56), (0, t, 0.645), (0.28, t + 0.1, 0.56)], 0.024, stripe, parent=g)

    # Maki: seaweed, rice, and a filling.
    nori = mat("#1f2a20", rough=0.5, coat=0.25)
    for x, y, fill in ((0.95, -0.62, "#f58a4e"), (-0.55, 0.62, "leaf"), (0.28, 0.6, "#f58a4e"), (1.1, 0.5, "carrot")):
        cyl(0.4, 0.5, nori, edge=0.03, loc=(x, y, 0.5))
        cyl(0.345, 0.05, white, edge=0.02, loc=(x, y, 0.745))
        grains(x, y, 0.765, 95, lambda: (lambda a, d: (d * math.cos(a), d * math.sin(a), r.uniform(0, 0.02)))(r.uniform(0, TAU), r.uniform(0.17, 0.32)))
        cyl(0.145, 0.08, mat(fill, rough=0.28, coat=0.7), edge=0.03, loc=(x, y, 0.775))
    scatter(rice, spots)
    # Wasabi and ginger.
    lumpy(ball(0.2, mat("#a9c95a", rough=0.55, coat=0.1), squash=0.75, loc=(-1.38, 0.62, 0.34)), 0.08, 0.2, subdiv=1)
    # Chopsticks leaning on the board.
    for k in (0, 0.2):
        tube([(-1.55, -1.36 - k, 0.12), (1.75, -1.28 - k * 0.6, 0.3)], 0.055, mat("wood", rough=0.4), taper=[0.65, 1.15], smooth_path=False)


def simit():
    dish(1.75, mat("white", rough=0.22, coat=0.7), rim=mat("tomato", rough=0.3), depth=0.22)
    r = rnd(17)
    crust = mat("#b9692a", rough=0.42, coat=0.4)
    g = group(loc=(-0.34, 0.1, 0.36))
    # Two strands twisted into a ring.
    big, small, turns = 0.86, 0.15, 9
    for phase in (0, math.pi):
        pts = []
        for i in range(160):
            a = TAU * i / 160
            b = turns * a + phase
            pts.append(((big + small * math.cos(b)) * math.cos(a), (big + small * math.cos(b)) * math.sin(a), small * math.sin(b)))
        tube(pts, 0.2, crust, closed=True, smooth_path=False, parent=g)
    seed = ball(0.034, mat("cream", rough=0.5))
    for v in seed.data.vertices:
        v.co.x *= 1.6
    spots = []
    for _ in range(520):
        a, b = r.uniform(0, TAU), r.uniform(0.15, math.pi - 0.15)
        lift = 0.335 + 0.03 * math.cos(2 * turns * a)
        spots.append(((-0.34 + (big + lift * math.cos(b)) * math.cos(a), 0.1 + (big + lift * math.cos(b)) * math.sin(a), 0.36 + lift * math.sin(b)),
                      (r.uniform(-30, 30), r.uniform(-30, 30), r.uniform(0, 360)), r.uniform(0.8, 1.15)))
    scatter(seed, spots)
    # Tulip glass of tea on its saucer.
    t = group(loc=(1.16, -0.86, 0.27))
    dish(0.66, mat("white", rough=0.2, coat=0.8), rim=mat("gold", rough=0.25, metal=0.45), depth=0.12, parent=t)
    lathe([(0, 0.1), (0.2, 0.1), (0.31, 0.2), (0.34, 0.42), (0.25, 0.68), (0.24, 0.8), (0.31, 0.98)], mat("#b5461c", rough=0.08, coat=1.0), parent=t)
    cyl(0.29, 0.03, mat("#d9752c", rough=0.08, coat=1.0), edge=0.01, loc=(0, 0, 0.965), parent=t)
    lathe([(0.315, 0.96), (0.345, 1.06), (0.36, 1.13), (0.335, 1.13), (0.31, 1.02)], mat("white", rough=0.1, coat=1.0), parent=t)
    ring(0.348, 0.018, mat("gold", rough=0.25, metal=0.45), loc=(0, 0, 1.13), parent=t)
    for x, y, rz in ((1.45, 0.42, 20), (1.2, 0.62, -15)):
        box((0.2, 0.2, 0.2), mat("white", rough=0.6, coat=0.1), r=0.035, loc=(x, y, 0.34), rot=(0, 0, rz))


def pasta():
    white = mat("white", rough=0.22, coat=0.7)
    lathe([(0, 0), (0.6, 0), (0.64, 0.07), (1.05, 0.24), (1.42, 0.6), (1.62, 0.78), (1.6, 0.84), (1.36, 0.7), (1.0, 0.36), (0.5, 0.2), (0, 0.18)], white)
    ring(1.61, 0.035, mat("coal", rough=0.3), loc=(0, 0, 0.81))
    r = rnd(21)
    noodle = mat("pasta", rough=0.36, coat=0.5)
    for i in range(64):
        base, tilt, phase = r.uniform(0.28, 1.06), r.uniform(-0.16, 0.16), r.uniform(0, TAU)
        sweep = r.uniform(3.4, 6.0)
        pts = []
        for s in range(22):
            a = phase + sweep * s / 21
            rad = base * (1 + 0.1 * math.sin(2 * a + phase))
            height = 0.56 + 0.56 * max(0.0, 1 - (rad / 1.2) ** 2)
            pts.append((rad * math.cos(a), rad * math.sin(a), height + tilt * math.sin(a + phase) + r.uniform(-0.01, 0.01)))
        tube(pts, 0.048, noodle)
    lumpy(lathe([(0, 0.26), (0.26, 0.2), (0.48, 0.05), (0.54, -0.08), (0, -0.08)], mat("tomato", rough=0.25, coat=0.8), loc=(0, 0, 1.12)), 0.1, 0.3, subdiv=1)
    for x, y, z in ((-0.62, -0.5, 0.98), (0.66, -0.36, 0.98), (0.1, 0.68, 1.0)):
        ball(0.2, mat("tomato", rough=0.16, coat=1.0), loc=(x, y, z))
        _leaf(None, (x, y, z + 0.17), (0, -18, 40), 0.17)
    _leaf(None, (0.0, -0.02, 1.36), (0, -26, 196), 0.6)
    _leaf(None, (0.0, -0.04, 1.37), (0, -22, 318), 0.52)
    _leaf(None, (0.0, 0.0, 1.38), (0, -30, 78), 0.46)


def borscht():
    clay = mat("teal", rough=0.25, coat=0.7)
    lathe([(0, 0), (0.62, 0), (0.7, 0.09), (1.18, 0.34), (1.44, 0.82), (1.46, 1.02), (1.38, 1.03), (1.3, 0.84), (0.9, 0.4), (0, 0.24)], clay)
    ring(1.42, 0.05, mat("white", rough=0.3), loc=(0, 0, 1.03))
    _petals(None, 1.33, 0.6, 22, 0.075, "white", 66)
    cyl(1.32, 0.06, mat("beet", rough=0.24, coat=0.4), edge=0.01, loc=(0, 0, 0.86))
    r = rnd(5)
    for _ in range(34):
        a, d = r.uniform(0, TAU), 1.12 * math.sqrt(r.random())
        color = r.choice(["#8d1540", "carrot", "cream", "#d3305f"])
        box((r.uniform(0.2, 0.36), 0.085, 0.07), mat(color, rough=0.3, coat=0.7), r=0.03, loc=(d * math.cos(a), d * math.sin(a), 0.9), rot=(r.uniform(-8, 8), r.uniform(-8, 8), r.uniform(0, 180)))
    # Sour cream swirl.
    for i, (rad, z) in enumerate(((0.46, 0.94), (0.33, 1.05), (0.2, 1.15))):
        ball(rad, mat("white", rough=0.35, sss=0.1), squash=0.42, loc=(0.06 - 0.02 * i, -0.06, z))
    lathe([(0.12, 0), (0.08, 0.08), (0.0, 0.16)], mat("white", rough=0.35), loc=(0.03, -0.06, 1.2))
    for a in range(0, 360, 40):
        x, y = 0.3 * math.cos(math.radians(a)), 0.3 * math.sin(math.radians(a))
        tube([(0.05 + x * 0.3, -0.06 + y * 0.3, 1.25), (0.05 + x, -0.06 + y, 1.2 + 0.03 * (a % 3))], 0.02, mat("leaf", rough=0.5), taper=[1, 0.4], smooth_path=False)
    _leaf(None, (0.0, 0.0, 1.3), (0, -24, 30), 0.34)
    _leaf(None, (0.0, 0.0, 1.3), (0, -20, 170), 0.3)
    g = group(loc=(0.82, 0.5, 0.98), rot=(0, -38, 34))
    tube([(0, 0, 0), (1.5, 0, 0.05)], 0.06, mat("wood", rough=0.45), taper=[0.9, 1.25], smooth_path=False, parent=g)
    ball(0.075, mat("wood", rough=0.45), loc=(1.5, 0, 0.05), parent=g)


def croissant():
    dish(1.75, mat("white", rough=0.22, coat=0.7), rim=mat("teal", rough=0.3), depth=0.2)
    g = group(loc=(0, -0.42, 0.62), rot=(0, 0, 0))
    n = 11
    for i in range(n):
        t = (i - (n - 1) / 2) / ((n - 1) / 2)
        a = math.radians(90 + 98 * t)
        rad = 0.15 + 0.43 * math.cos(t * math.pi / 2) ** 0.75
        # Wide overlapping rolls: each one tucks under its neighbour, like laminated dough.
        seg = lathe([(0, -0.3), (0.62, -0.28), (0.86, -0.17), (0.985, -0.04), (1.0, 0.03), (0.9, 0.17), (0.66, 0.28), (0, 0.3)],
                    mat("#e09a4a" if i % 2 else "crust", rough=0.36, coat=0.5),
                    wobble=lambda aa, tt, rr, z: (rr * (1 + 0.012 * math.sin(7 * aa)), z + 0.1 * math.sin(aa)), parent=g)
        seg.scale = (rad * 1.06, rad, 0.62 + 0.2 * (1 - abs(t)))
        seg.location = (1.02 * math.cos(a), 0.86 * math.sin(a), -0.5 + rad)
        seg.rotation_euler = (math.radians(90), 0, a + math.pi)
        # Baked edge along each roll.
        for off, width in ((-0.1, 0.03),):
            pts = [(1.0 * math.cos(b), 1.0 * math.sin(b), off + 0.1 * math.sin(b)) for b in (math.radians(d) for d in range(10, 175, 12))]
            o = tube(pts, width, mat("crust_dark", rough=0.5), taper=[0.2, 1, 0.2], parent=g)
            o.location, o.rotation_euler, o.scale = seg.location, seg.rotation_euler, seg.scale
    r = rnd(2)
    crumb = box((0.07, 0.05, 0.03), mat("crust", rough=0.6), r=0.012)
    scatter(crumb, [((r.uniform(-0.6, 0.6), r.uniform(-1.05, -0.6), 0.17), (0, 0, r.uniform(0, 360)), r.uniform(0.6, 1.6)) for _ in range(16)])


# ---- moments --------------------------------------------------------------

def cake():
    dish(1.75, mat("coal", rough=0.28, coat=0.6), depth=0.18)
    cyl(1.22, 0.78, mat("white", rough=0.5, coat=0.15), edge=0.1, loc=(0, 0, 0.5))
    cyl(1.235, 0.14, mat("lime", rough=0.45), edge=0.05, loc=(0, 0, 0.46))

    def drip(base, deep):
        def w(a, t, r, z):
            k = max(0.0, (t - 0.55) / 0.45)
            return r, z - k * deep * (0.5 + 0.5 * math.sin(base * a + math.sin(3 * a))) ** 2
        return w
    lathe([(0, 0.06), (1.0, 0.06), (1.22, 0.03), (1.27, -0.06), (1.265, -0.14)], mat("chocolate", rough=0.22, coat=0.8), steps=240, wobble=drip(12, 0.34), loc=(0, 0, 0.9))
    cyl(0.74, 0.6, mat("white", rough=0.5, coat=0.15), edge=0.09, loc=(0, 0, 1.24))
    lathe([(0, 0.06), (0.58, 0.06), (0.74, 0.03), (0.785, -0.05), (0.78, -0.12)], mat("chocolate", rough=0.22, coat=0.8), steps=240, wobble=drip(8, 0.26), loc=(0, 0, 1.55))
    for i in range(10):
        a = TAU * i / 10 + 0.2
        ball(0.115, mat("white", rough=0.35), squash=0.85, loc=(1.0 * math.cos(a), 1.0 * math.sin(a), 1.02))
        ball(0.075, mat("tomato", rough=0.14, coat=1.0), loc=(1.0 * math.cos(a), 1.0 * math.sin(a), 1.13))
    for x, y, color in ((-0.3, -0.12, "blue"), (0.0, 0.16, "gold"), (0.3, -0.14, "teal")):
        cyl(0.055, 0.5, mat(color, rough=0.4), edge=0.02, loc=(x, y, 1.84))
        for z in (1.72, 1.84, 1.96):
            ring(0.053, 0.016, mat("white"), loc=(x, y, z), rot=(16, 0, 0))
        lathe([(0, 0), (0.062, 0.07), (0.045, 0.15), (0, 0.27)], mat("flame", emit=2.4), loc=(x, y, 2.12))


def phone():
    g = group(rot=(90, 0, 0), loc=(0, 0, 1.7))
    plate_shape(rounded_rect(1.72, 3.3, 0.34), 0.3, mat("coal", rough=0.25, coat=0.7), edge=0.09, parent=g)
    plate_shape(rounded_rect(1.5, 3.08, 0.25), 0.04, mat("mist", rough=0.4), edge=0.015, loc=(0, 0, 0.15), parent=g)
    plate_shape(rounded_rect(0.46, 0.12, 0.06), 0.04, mat("coal"), edge=0.012, loc=(0, 1.36, 0.175), parent=g)
    plate_shape(rounded_rect(0.92, 0.34, 0.14), 0.07, mat("sage_light"), edge=0.03, loc=(-0.2, 0.92, 0.2), parent=g)
    plate_shape(rounded_rect(0.7, 0.26, 0.12), 0.07, mat("sage_light"), edge=0.03, loc=(-0.31, 0.5, 0.2), parent=g)
    plate_shape(rounded_rect(1.18, 0.4, 0.16), 0.1, mat("coal", rough=0.3), edge=0.04, loc=(0, -1.12, 0.21), parent=g)
    plate_shape(rounded_rect(0.5, 0.07, 0.034), 0.05, mat("lime"), edge=0.02, loc=(0, -1.12, 0.28), parent=g)
    # Chat bubble with a tick, popping out of the screen.
    b = group(loc=(0.36, -0.28, 0.52), rot=(0, -6, -5), parent=g)
    b.name = "bubble"  # rendered on its own too, see LAYERS in build.py
    plate_shape(rounded_rect(1.62, 0.98, 0.36), 0.32, mat("lime", rough=0.24, coat=0.8), edge=0.13, parent=b)
    tail = [(-0.62, -0.28), (-0.2, -0.4), (-0.74, -0.74)]
    plate_shape(tail, 0.24, mat("lime", rough=0.24, coat=0.8), edge=0.08, parent=b)
    tick = [(-0.3, 0.02, 0.22), (-0.08, -0.2, 0.22), (0.36, 0.24, 0.22)]
    tube(tick, 0.085, mat("coal", rough=0.3), smooth_path=False, parent=b)
    for p in tick:
        ball(0.085, mat("coal", rough=0.3), loc=p, parent=b)
    # Paper plane.
    p = group(loc=(-0.92, 1.28, 0.8), rot=(18, 24, 14), scale=0.92, parent=g)
    nose, left, right, keel = (0.72, 0.46, 0.0), (-0.72, 0.28, 0.1), (0.08, -0.66, 0.1), (-0.2, -0.1, -0.06)
    low = (-0.26, -0.3, -0.3)
    for tri, color in (((nose, left, keel), "#8fc0f5"), ((nose, keel, right), "blue"), ((nose, keel, low), "#3a69a6")):
        o = mesh(list(tri), [(0, 1, 2)], mat(color, rough=0.35), smooth=False)
        s = o.modifiers.new("solid", "SOLIDIFY")
        s.thickness = 0.05
        s.offset = 0
        bevel(o, 0.018, 3)
        o.parent = p


def pin():
    cyl(1.15, 0.2, mat("white", rough=0.4), edge=0.09, loc=(0, 0, 0.1))
    cyl(0.78, 0.1, mat("sage_light", rough=0.4), edge=0.04, loc=(0, 0, 0.22))
    cyl(0.36, 0.08, mat("coal", rough=0.4), edge=0.03, loc=(0, 0, 0.28))
    g = group(loc=(0, 0, 1.86), rot=(90, 0, 0))
    rad, tip, lim = 0.86, -1.5, math.radians(33)
    outline = [(rad * math.cos(a), rad * math.sin(a)) for a in (-lim + (math.pi + 2 * lim) * i / 56 for i in range(57))]
    left, right = outline[-1], outline[0]
    side = lambda a, b: [(a[0] + (b[0] - a[0]) * t * (2 - t) ** 0.35, a[1] + (b[1] - a[1]) * t) for t in (i / 12 for i in range(1, 12))]  # noqa: E731
    point = [(-0.08, tip + 0.05), (0, tip), (0.08, tip + 0.05)]
    outline = outline + side(left, point[0]) + point + list(reversed(side(right, point[2])))
    plate_shape(outline, 0.66, mat("lime", rough=0.2, coat=0.9), edge=0.24, parent=g)
    cyl(0.5, 0.24, mat("white", rough=0.35), edge=0.08, loc=(0, 0, 0.3), parent=g)
    # Fork and knife on the badge.
    dark = mat("coal", rough=0.35)
    tube([(-0.14, -0.3, 0.44), (-0.14, 0.04, 0.44)], 0.04, dark, smooth_path=False, parent=g)
    tube([(-0.235, 0.28, 0.44), (-0.235, 0.12, 0.44), (-0.14, 0.04, 0.44), (-0.045, 0.12, 0.44), (-0.045, 0.28, 0.44)], 0.028, dark, parent=g)
    tube([(-0.14, 0.05, 0.44), (-0.14, 0.28, 0.44)], 0.028, dark, smooth_path=False, parent=g)
    tube([(0.17, -0.3, 0.44), (0.17, 0.0, 0.44)], 0.04, dark, smooth_path=False, parent=g)
    plate_shape([(0.13, -0.02), (0.25, 0.02), (0.26, 0.18), (0.2, 0.31), (0.13, 0.31)], 0.07, dark, edge=0.025, loc=(0, 0, 0.44), parent=g)


def _cutlery(parent, kind, loc, rot):
    g = group(loc=loc, rot=rot, parent=parent)
    steel = mat("gold", rough=0.22, metal=0.5, coat=0.8)
    tube([(0, -1.25, 0), (0, -0.4, 0.02), (0, 0.35, 0)], 0.075, steel, taper=[1.2, 0.75, 0.8], parent=g)
    ball(0.09, steel, loc=(0, -1.25, 0), parent=g)
    if kind == "fork":
        tube([(-0.2, 0.95, 0.06), (-0.2, 0.62, 0), (0, 0.34, 0), (0.2, 0.62, 0), (0.2, 0.95, 0.06)], 0.055, steel, parent=g)
        for x in (-0.07, 0.07):
            tube([(x, 0.46, 0), (x, 0.95, 0.06)], 0.05, steel, smooth_path=False, parent=g)
        for x in (-0.2, -0.07, 0.07, 0.2):
            ball(0.052, steel, loc=(x, 0.95, 0.06), parent=g)
    else:
        plate_shape([(-0.08, 0.2), (0.1, 0.24), (0.15, 0.6), (0.14, 0.95), (0.06, 1.2), (-0.08, 1.3)], 0.09, steel, edge=0.035, parent=g)


def plate():
    dish(1.3, mat("white", rough=0.2, coat=0.8), rim=mat("lime", rough=0.28), depth=0.2)
    ring(0.72, 0.018, mat("sage_light"), loc=(0, 0, 0.1))
    _cutlery(None, "fork", (-1.72, 0, 0.1), (0, 0, 4))
    _cutlery(None, "knife", (1.72, 0, 0.1), (0, 0, -4))
    r = rnd(7)
    crumb = box((0.09, 0.07, 0.05), mat("crust", rough=0.6), r=0.02)
    scatter(crumb, [((r.uniform(-0.5, 0.5), r.uniform(-0.45, 0.45), 0.12), (0, 0, r.uniform(0, 360)), r.uniform(0.7, 1.7)) for _ in range(9)])
