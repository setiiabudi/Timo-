from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
REFERENCE = ROOT / "design" / "reference"
OUTPUT = ROOT / "public" / "images"
OUTPUT.mkdir(parents=True, exist_ok=True)

dashboard = Image.open(REFERENCE / "Timo Productivity Dashboard Overview.png").convert("RGB")

# Crop only the decorative illustrations and their soft reference backgrounds.
mascot = dashboard.crop((865, 62, 1183, 242)).convert("RGBA")
alpha = Image.new("L", mascot.size, 255)
alpha_pixels = alpha.load()
width, height = mascot.size

# Feather the screenshot crop's empty canvas so the illustration has soft,
# transparent edges instead of a visible rectangular background panel.
for y in range(height):
    for x in range(width):
        left = min(1, x / 45)
        right = min(1, (width - 1 - x) / 28)
        top = min(1, y / 12)
        alpha_pixels[x, y] = round(255 * min(left, right, top))
mascot.putalpha(alpha)
mascot.save(OUTPUT / "dashboard-mascot.png")
dashboard.crop((1264, 600, 1496, 800)).save(OUTPUT / "learning-books.png")
dashboard.crop((41, 58, 85, 103)).save(OUTPUT / "brand-mark.png")
dashboard.crop((299, 266, 345, 319)).save(OUTPUT / "insight-bulb.png")
dashboard.crop((292, 368, 331, 408)).save(OUTPUT / "calendar-mark.png")
dashboard.crop((821, 368, 861, 411)).save(OUTPUT / "priority-target.png")
dashboard.crop((824, 610, 866, 652)).save(OUTPUT / "learning-cap.png")
dashboard.crop((829, 830, 866, 869)).save(OUTPUT / "expense-wallet.png")
