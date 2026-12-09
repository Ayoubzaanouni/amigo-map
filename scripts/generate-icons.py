"""Usage : python3 scripts/generate-icons.py assets/images

Génère l'identité visuelle d'Amigo : deux repères de carte (amis à
différents endroits) sur un dégradé bleu. Toutes les tailles sont dessinées
en haute résolution puis réduites (anticrénelage)."""
import sys
from PIL import Image, ImageDraw

out = sys.argv[1]
BLUE_TOP = (32, 138, 239)
BLUE_BOTTOM = (17, 89, 168)
CORAL = (255, 122, 89)
WHITE = (255, 255, 255)


def gradient(size):
    img = Image.new('RGBA', (size, size))
    draw = ImageDraw.Draw(img)
    for y in range(size):
        t = y / (size - 1)
        color = tuple(round(a + (b - a) * t) for a, b in zip(BLUE_TOP, BLUE_BOTTOM))
        draw.line([(0, y), (size, y)], fill=color + (255,))
    return img


def pin(draw, cx, cy, r, color, hole):
    """Repère : disque + pointe vers le bas, trou central transparent ou coloré."""
    draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=color)
    draw.polygon([(cx - r * 0.82, cy + r * 0.55), (cx + r * 0.82, cy + r * 0.55), (cx, cy + r * 2.1)], fill=color)
    hr = r * 0.42
    draw.ellipse([cx - hr, cy - hr, cx + hr, cy + hr], fill=hole)


def symbol(size, main=WHITE, second=CORAL, hole=(0, 0, 0, 0), scale=1.0):
    """Les deux repères, centrés, sur fond transparent."""
    s = size * 4
    img = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    r = s * 0.17 * scale
    pin(d, s * 0.5 + r * 0.95, s * 0.5 - r * 0.85, r * 0.72, second, hole)
    pin(d, s * 0.5 - r * 0.35, s * 0.5 - r * 0.55, r, main, hole)
    return img.resize((size, size), Image.LANCZOS)


def on_background(size, scale):
    bg = gradient(size * 4)
    sym = symbol(size * 4, hole=BLUE_BOTTOM + (255,), scale=scale).resize((size * 4, size * 4))
    bg.alpha_composite(sym)
    return bg.resize((size, size), Image.LANCZOS)


# iOS / icône générale : plein cadre, iOS arrondit lui-même les coins.
on_background(1024, 1.0).convert('RGB').save(f'{out}/icon.png')
# Android adaptative : fond et premier plan séparés (zone sûre ≈ 66 %).
gradient(512).save(f'{out}/android-icon-background.png')
symbol(512, hole=BLUE_BOTTOM + (255,), scale=0.78).save(f'{out}/android-icon-foreground.png')
# Android 13+ icône thématique : silhouette monochrome.
symbol(432, main=WHITE, second=WHITE, scale=0.78).save(f'{out}/android-icon-monochrome.png')
# Écran de démarrage : symbole blanc sur fond bleu (fond défini dans app.config).
symbol(512, main=WHITE, second=CORAL, hole=BLUE_TOP + (255,), scale=1.1).save(f'{out}/splash-icon.png')
print('ok')
