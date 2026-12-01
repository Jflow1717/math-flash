# =====================================================================
#  Draws the app icon: a yellow lightning bolt on purple
# =====================================================================
#  Writes the PNG files for the home-screen icon into icons/.
#  Plain Python, nothing to install. Run it again only if the icon
#  should change:
#
#    python3 tools/make-icons.py
# =====================================================================

import bisect
import os
import struct
import zlib

PURPLE = (91, 63, 217)     # the app's main color (--brand in style.css)
YELLOW = (250, 204, 21)

# The bolt's corners, on a 0-1 square (x across, y down)
BOLT = [(0.50, 0.08), (0.72, 0.08), (0.56, 0.40), (0.72, 0.40),
        (0.34, 0.92), (0.44, 0.52), (0.28, 0.52)]

SAMPLES = 4  # smoothing: 4 x 4 samples per pixel


def crossings(y, shape):
    """Where a flat line at height y crosses the bolt's edges, left to right."""
    xs = []
    for (x1, y1), (x2, y2) in zip(shape, shape[1:] + shape[:1]):
        if (y1 > y) != (y2 > y):
            xs.append(x1 + (y - y1) * (x2 - x1) / (y2 - y1))
    return sorted(xs)


def draw(size, scale):
    shape = [(0.5 + (x - 0.5) * scale, 0.5 + (y - 0.5) * scale) for x, y in BOLT]
    rows = []
    for py in range(size):
        cover = [0] * size
        for j in range(SAMPLES):
            xs = crossings((py + (j + 0.5) / SAMPLES) / size, shape)
            for px in range(size):
                for i in range(SAMPLES):
                    # inside the bolt if an odd number of edges are to the left
                    if bisect.bisect(xs, (px + (i + 0.5) / SAMPLES) / size) % 2:
                        cover[px] += 1
        row = bytearray([0])  # each PNG row starts with a filter byte
        for px in range(size):
            c = cover[px] / (SAMPLES * SAMPLES)
            row += bytes(round(p + (q - p) * c) for p, q in zip(PURPLE, YELLOW))
        rows.append(bytes(row))
    return rows


def write_png(path, size, rows):
    def chunk(kind, body):
        data = kind + body
        return struct.pack('>I', len(body)) + data + struct.pack('>I', zlib.crc32(data) & 0xffffffff)
    png = b'\x89PNG\r\n\x1a\n'
    png += chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0))  # 8-bit RGB
    png += chunk(b'IDAT', zlib.compress(b''.join(rows), 9))
    png += chunk(b'IEND', b'')
    with open(path, 'wb') as f:
        f.write(png)


here = os.path.dirname(os.path.abspath(__file__))
out = os.path.join(here, '..', 'icons')
os.makedirs(out, exist_ok=True)
for name, size, scale in [
    ('icon-512.png', 512, 0.84),
    ('icon-192.png', 192, 0.84),
    ('apple-touch-icon.png', 180, 0.8),     # iPad / iPhone home screen
    ('icon-maskable-512.png', 512, 0.64),   # Android, may be cropped to a circle
    ('favicon-32.png', 32, 0.95),
]:
    write_png(os.path.join(out, name), size, draw(size, scale))
    print('wrote icons/' + name)
