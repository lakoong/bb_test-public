"""Rebuild the bundled Korean webfont from the installed Pretendard variable font.

Run from the project root after npm ci when adding new text:
    python -m pip install fonttools==4.62.1 Brotli==1.2.1
    python scripts/subset-font.py
The checked-in WOFF2 keeps Python out of ordinary builds. The derived font is
licensed under SIL OFL 1.1, distributed in public/pretendard-license.txt.
"""

from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont


def main():
    source = Path("node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2")
    output = Path("src/fonts/OvenNoteSans.woff2")
    font = TTFont(source, recalcTimestamp=False)
    chars = set(range(0x20, 0x7F)) | set(range(0x3131, 0x3164))
    for path in Path("src").rglob("*"):
        if path.suffix in {".ts", ".tsx", ".css", ".json"}:
            chars.update(map(ord, path.read_text(encoding="utf-8")))
    keep = chars.intersection(font.getBestCmap())

    # Retain copyright, designer, trademark, license and variable weight records.
    options = subset.Options()
    options.name_IDs = ["*"]
    options.name_languages = ["*"]
    options.layout_features = ["*"]
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=keep)
    subsetter.subset(font)
    for record in font["name"].names:
        if record.nameID in {1, 3, 4, 6, 16, 25} or record.nameID >= 256:
            name = record.toUnicode().replace("Pretendard Variable", "Oven Note Sans")
            record.string = name.replace("PretendardVariable", "OvenNoteSans").encode(record.getEncoding())

    output.parent.mkdir(exist_ok=True)
    font.save(output)
    result = TTFont(output)
    assert keep <= result.getBestCmap().keys()
    assert result["name"].getDebugName(1) == "Oven Note Sans"
    assert {a.axisTag for a in result["fvar"].axes} == {"wght"}
    print(f"{len(keep)} characters, {source.stat().st_size} -> {output.stat().st_size} bytes")


if __name__ == "__main__":
    main()
