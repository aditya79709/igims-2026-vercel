"""Create responsive delivery copies; never overwrite the source artwork."""

from pathlib import Path
from PIL import Image, ImageOps

root = Path(__file__).resolve().parents[1]
assets = root / "src/assets"
output = assets / "festival-imagery"
output.mkdir(exist_ok=True)

selected = {
    "world-academic": "world-academic-v2.jpg",
    "world-cultural": "partnership/rewind-5.jpg",
    "world-sports": "world-sports-v2.jpg",
    "world-pronites": "partnership/rewind-2.jpg",
    "world-workshops": "world-workshops-v2.jpg",
    "world-informal": "world-informal-v2.jpg",
    "world-art": "event-worlds/art-rangoli-v2.jpg",
    "world-literary": "event-worlds/literary-spoken-word-v2.jpg",
    "event-abhinay": "home-events/abhinay-film-reenactment-v3.jpg",
    "event-agora": "home-events/agora-debate-v2.jpg",
    "event-antakshari": "home-events/antakshari-v2.jpg",
    "event-aripan": "home-events/aripan-rangoli-v2.jpg",
    "event-athletics": "home-events/athletics-v2.jpg",
    "event-cine-seminar": "home-events/cine-seminar-psychiatry-v2.jpg",
    "campus": "igims-campus-lineart-optimized.jpg",
    "room": "accommodation-campus-room.jpg",
    "archive-crowd": "partnership/rewind-23.jpg",
    "archive-sports": "partnership/rewind-30.jpg",
    "archive-stage": "partnership/rewind-14.jpg",
}

def save_versions(source, stem, widths):
    with Image.open(source) as original:
        image = ImageOps.exif_transpose(original).convert("RGB")
        for width in widths:
            delivered = image.copy()
            delivered.thumbnail((width, width * 4), Image.Resampling.LANCZOS)
            delivered.save(output / f"{stem}-{width}.webp", quality=90, method=6)

for key, relative in selected.items():
    save_versions(assets / relative, key, (480, 960))

for source in (assets / "events-editorial").glob("*.jpg"):
    save_versions(source, source.stem, (480, 960))

save_versions(assets / "cerebrexia-royal-veil-source.png", "royal-veil", (960, 1672))

files = list(output.glob("*.webp"))
print(f"Created {len(files)} delivery images: {sum(p.stat().st_size for p in files):,} bytes")
