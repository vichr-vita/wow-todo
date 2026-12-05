#!/usr/bin/env python3
"""Extract the WoW UI assets the quest log theme needs from a local install.

Run through `frontend/scripts/wow-assets/setup.sh`, which builds CascLib and
downloads the community listfile first. Usage:

    uv run --with pillow frontend/scripts/wow-assets/extract.py            # extract manifest.json
    uv run --with pillow frontend/scripts/wow-assets/extract.py --probe 'questframe/.*\\.blp$'
    uv run --with pillow frontend/scripts/wow-assets/extract.py --dump 'framexml/questlogframe' /tmp/out

The install is only ever opened for reading.
"""

import argparse
import csv
import ctypes
import io
import json
import os
import re
import struct
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]
DEFAULT_WOW_DIR = Path.home() / "Games/battlenet/drive_c/Program Files (x86)/World of Warcraft"
CASC_OPEN_BY_FILEID = 3


class Storage:
    """Read-only handle on a CASC storage, addressed by FileDataID."""

    def __init__(self, library: Path, wow_dir: Path, product: str):
        lib = ctypes.CDLL(str(library))
        handle = ctypes.c_void_p
        lib.CascOpenStorage.argtypes = [ctypes.c_char_p, ctypes.c_uint32, ctypes.POINTER(handle)]
        lib.CascOpenStorage.restype = ctypes.c_bool
        lib.CascOpenFile.argtypes = [handle, ctypes.c_void_p, ctypes.c_uint32, ctypes.c_uint32, ctypes.POINTER(handle)]
        lib.CascOpenFile.restype = ctypes.c_bool
        lib.CascGetFileSize64.argtypes = [handle, ctypes.POINTER(ctypes.c_uint64)]
        lib.CascGetFileSize64.restype = ctypes.c_bool
        lib.CascReadFile.argtypes = [handle, ctypes.c_void_p, ctypes.c_uint32, ctypes.POINTER(ctypes.c_uint32)]
        lib.CascReadFile.restype = ctypes.c_bool
        lib.CascCloseFile.argtypes = [handle]
        lib.GetCascError.restype = ctypes.c_uint32
        self.lib = lib
        self.handle = handle()
        if not lib.CascOpenStorage(f"{wow_dir}*{product}".encode(), 0, ctypes.byref(self.handle)):
            raise SystemExit(f"cannot open CASC storage at {wow_dir} (product {product}), error {lib.GetCascError()}")

    def read(self, file_data_id: int) -> bytes | None:
        """Returns the file's bytes, or None when this build does not ship it."""
        file = ctypes.c_void_p()
        if not self.lib.CascOpenFile(self.handle, ctypes.c_void_p(file_data_id), 0, CASC_OPEN_BY_FILEID, ctypes.byref(file)):
            return None
        try:
            size = ctypes.c_uint64()
            if not self.lib.CascGetFileSize64(file, ctypes.byref(size)):
                return None
            buffer = ctypes.create_string_buffer(size.value)
            read = ctypes.c_uint32()
            if not self.lib.CascReadFile(file, buffer, size.value, ctypes.byref(read)) or read.value != size.value:
                return None
            return buffer.raw
        finally:
            self.lib.CascCloseFile(file)


def build_info(wow_dir: Path) -> dict[str, str]:
    """Reads the installed product (for example `wowf`) and version from .build.info."""
    lines = (wow_dir / ".build.info").read_text().splitlines()
    columns = [column.split("!")[0] for column in lines[0].split("|")]
    return dict(zip(columns, lines[1].split("|")))


class Atlases:
    """Atlas members of this build: a name maps to a texture file and a rectangle in it."""

    def __init__(self, tables: Path):
        with (tables / "UiTextureAtlas.csv").open() as rows:
            files = {row["ID"]: int(row["FileDataID"]) for row in csv.DictReader(rows)}
        self.members: dict[str, tuple[int, tuple[int, int, int, int]]] = {}
        with (tables / "UiTextureAtlasMember.csv").open() as rows:
            # Later rows win: some names exist twice and the newer sheet is the one the client draws.
            for row in sorted(csv.DictReader(rows), key=lambda row: int(row["ID"])):
                box = tuple(int(row[side]) for side in ("CommittedLeft", "CommittedTop", "CommittedRight", "CommittedBottom"))
                self.members[row["CommittedName"].lower()] = (files[row["UiTextureAtlasID"]], box)


def sound_kit_files(tables: Path) -> dict[str, int]:
    """Maps a SoundKit ID to its first sound file."""
    files: dict[str, int] = {}
    with (tables / "SoundKitEntry.csv").open() as rows:
        for row in csv.DictReader(rows):
            files.setdefault(row["SoundKitID"], int(row["FileDataID"]))
    return files


def listfile_matches(listfile: Path, pattern: str) -> list[tuple[int, str]]:
    regex = re.compile(pattern)
    matches = []
    with listfile.open(encoding="utf-8", errors="replace") as lines:
        for line in lines:
            file_data_id, _, path = line.rstrip("\n").partition(";")
            if regex.search(path):
                matches.append((int(file_data_id), path))
    return matches


def resolve(listfile: Path, wanted: set[str]) -> dict[str, int]:
    """Maps listfile paths to FileDataIDs. Numeric entries stand for themselves."""
    resolved = {entry: int(entry) for entry in wanted if entry.isdigit()}
    names = wanted - resolved.keys()
    with listfile.open(encoding="utf-8", errors="replace") as lines:
        for line in lines:
            file_data_id, _, path = line.rstrip("\n").partition(";")
            if path in names:
                resolved[path] = int(file_data_id)
    return resolved


def decode_blp(data: bytes):
    """Decodes a BLP2 texture. Pillow lacks the uncompressed BGRA encoding the newer UI sheets use."""
    from PIL import Image

    encoding = data[8]
    if data[:4] == b"BLP2" and encoding == 3:
        width, height, offset = struct.unpack_from("<II", data, 12) + struct.unpack_from("<I", data, 20)
        return Image.frombuffer("RGBA", (width, height), data[offset : offset + width * height * 4], "raw", "BGRA", 0, 1)
    return Image.open(io.BytesIO(data)).convert("RGBA")


def write_asset(data: bytes, source: str, target: Path, box: tuple[int, int, int, int] | None = None) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.suffix == ".png":
        image = decode_blp(data)
        (image.crop(box) if box else image).save(target)
    elif target.suffix == ".jpg":
        # Full-screen paintings: a 1920px JPEG is a tenth of the PNG's size.
        image = decode_blp(data).convert("RGB")
        image.thumbnail((1920, 1920))
        image.save(target, quality=88)
    elif target.suffix == ".mp3" and not source.endswith(".mp3"):
        subprocess.run(
            ["ffmpeg", "-loglevel", "error", "-y", "-i", "pipe:0", "-q:a", "4", str(target)],
            input=data,
            check=True,
        )
    else:
        target.write_bytes(data)


def stitch(out: Path, tiles: list[list[str]], crop: list[int] | None):
    """Joins a grid of extracted textures into one frame image, the way the client lays them out."""
    from PIL import Image

    rows = [[Image.open(out / f"textures/{tile}.png") for tile in row] for row in tiles]
    width = sum(image.width for image in rows[0])
    height = sum(row[0].height for row in rows)
    frame = Image.new("RGBA", (width, height))
    top = 0
    for row in rows:
        left = 0
        for image in row:
            frame.paste(image, (left, top))
            left += image.width
        top += row[0].height
    if crop:
        left, top, width, height = crop
        frame = frame.crop((left, top, left + width, top + height))
    return frame


def backdrop_border(out: Path, edge_file: str):
    """Turns a backdrop edge file (eight square tiles: left, right, top, bottom, then the
    four corners, with the horizontal edges stored turned on their side) into a 3x3 image
    that CSS `border-image` can slice."""
    from PIL import Image

    edges = Image.open(out / f"textures/{edge_file}.png")
    size = edges.height
    left, right, top, bottom, top_left, top_right, bottom_left, bottom_right = (
        edges.crop((index * size, 0, (index + 1) * size, size)) for index in range(8)
    )
    border = Image.new("RGBA", (size * 3, size * 3))
    for piece, column, row in (
        (top_left, 0, 0), (top.transpose(Image.Transpose.ROTATE_270).transpose(Image.Transpose.FLIP_LEFT_RIGHT), 1, 0), (top_right, 2, 0),
        (left, 0, 1), (right, 2, 1),
        (bottom_left, 0, 2), (bottom.transpose(Image.Transpose.ROTATE_270).transpose(Image.Transpose.FLIP_LEFT_RIGHT), 1, 2), (bottom_right, 2, 2),
    ):
        border.paste(piece, (column * size, row * size))
    return border


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--wow-dir", type=Path, default=Path(os.environ.get("WOW_DIR", DEFAULT_WOW_DIR)))
    parser.add_argument("--tools", type=Path, default=REPO / ".wow-tools")
    parser.add_argument("--out", type=Path, default=REPO / "frontend/public/wow")
    parser.add_argument("--manifest", type=Path, default=HERE / "manifest.json")
    parser.add_argument("--probe", metavar="REGEX", help="list the listfile entries this build ships")
    parser.add_argument("--dump", nargs=2, metavar=("REGEX", "DIR"), help="write matching files unconverted")
    parser.add_argument("--atlases", nargs=2, metavar=("REGEX", "DIR"), help="write matching atlas members as PNG")
    arguments = parser.parse_args()

    if not (arguments.wow_dir / ".build.info").exists():
        raise SystemExit(f"no WoW install at {arguments.wow_dir}; pass --wow-dir or set WOW_DIR")
    build = build_info(arguments.wow_dir)
    listfile = arguments.tools / "listfile/community-listfile.csv"
    library = arguments.tools / "CascLib/build/libcasc.so"
    tables = arguments.tools / "db2" / build["Version"]
    for required in (listfile, library, tables / "UiTextureAtlasMember.csv"):
        if not required.exists():
            raise SystemExit(f"missing {required}; run frontend/scripts/wow-assets/setup.sh")
    storage = Storage(library, arguments.wow_dir, build["Product"])
    atlases = Atlases(tables)

    if arguments.atlases:
        regex = re.compile(arguments.atlases[0])
        sheets: dict[int, bytes | None] = {}
        for name, (file_data_id, box) in sorted(atlases.members.items()):
            if not regex.search(name):
                continue
            if file_data_id not in sheets:
                sheets[file_data_id] = storage.read(file_data_id)
            if sheets[file_data_id] is None:
                continue
            print(f"{name};{file_data_id};{box[2] - box[0]}x{box[3] - box[1]}")
            write_asset(sheets[file_data_id], "", Path(arguments.atlases[1]) / f"{name}.png", box)
        return 0

    if arguments.probe or arguments.dump:
        pattern = arguments.probe or arguments.dump[0]
        for file_data_id, path in listfile_matches(listfile, pattern):
            data = storage.read(file_data_id)
            if data is None:
                continue
            print(f"{file_data_id};{path};{len(data)}")
            if arguments.dump:
                target = Path(arguments.dump[1]) / path
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(data)
        return 0

    groups = json.loads(arguments.manifest.read_text())
    # `textures` lists paths below interface/; each becomes textures/<path>.png.
    manifest: dict[str, str] = {f"textures/{path}.png": f"interface/{path}.blp" for path in groups.pop("textures")}
    frames: dict[str, dict] = groups.pop("frames")
    borders: dict[str, str] = groups.pop("borders")
    for group in groups.values():
        manifest.update(group)
    sound_kits = sound_kit_files(tables)
    file_data_ids = resolve(listfile, {source for source in manifest.values() if ":" not in source})
    missing = []
    for target, source in sorted(manifest.items()):
        # A source is a listfile path, a FileDataID, `atlas:<name>` or `soundkit:<id>`.
        kind, _, name = source.rpartition(":")
        box = None
        if kind == "atlas":
            file_data_id, box = atlases.members.get(name.lower(), (None, None))
        elif kind == "soundkit":
            file_data_id = sound_kits.get(name)
        else:
            file_data_id = file_data_ids.get(source)
        data = storage.read(file_data_id) if file_data_id else None
        if data is None:
            missing.append(f"{target} <- {source}")
            continue
        write_asset(data, source, arguments.out / target, box)
    print(f"extracted {len(manifest) - len(missing)} of {len(manifest)} assets to {arguments.out}")
    if missing:
        print("not in this build:\n  " + "\n  ".join(missing), file=sys.stderr)
        return 1
    for target, frame in frames.items():
        (arguments.out / target).parent.mkdir(parents=True, exist_ok=True)
        stitch(arguments.out, frame["tiles"], frame.get("crop")).save(arguments.out / target)
    for target, edge_file in borders.items():
        backdrop_border(arguments.out, edge_file).save(arguments.out / target)
    print(f"composed {len(frames)} frames and {len(borders)} borders")
    return 0


if __name__ == "__main__":
    sys.exit(main())
