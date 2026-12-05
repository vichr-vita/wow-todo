# WoW interface assets

The quest log skin uses the Classic interface art, fonts and sounds of a local World of Warcraft install. They belong to Blizzard, so they are never committed. This folder holds the script that extracts them on your machine.

## Extract

```sh
frontend/scripts/wow-assets/setup.sh "/path/to/World of Warcraft"
```

The path defaults to `~/Games/battlenet/drive_c/Program Files (x86)/World of Warcraft`, or to `$WOW_DIR` when set. The script needs `git`, `cmake`, a C++ compiler, `curl`, `ffmpeg` and `uv`. It only reads the install.

It does three things:

1. Builds [CascLib](https://github.com/ladislav-zezula/CascLib) and downloads the [community listfile](https://github.com/wowdev/wow-listfile) and three DB2 tables from wago.tools into `.wow-tools/` (gitignored, about 270 MB).
2. Reads every file named in `manifest.json` from the game's CASC storage.
3. Writes PNG textures, TTF fonts, OGG sounds and JPEG backdrops to `frontend/public/wow/` (gitignored, about 12 MB).

After the first run, `uv run --with pillow frontend/scripts/wow-assets/extract.py` is enough to re-extract.

## Without the assets

The app builds and runs without `frontend/public/wow/`, because the code only refers to the art by runtime URL: `url('/wow/...')` in styles and a bound `:src="'/wow/...'"` in templates. A static `src="/wow/..."` would be compiled into an import and break that build. A probe in `src/main.ts` then adds the `no-wow-assets` class to `<html>`: frames fall back to plain borders, the fonts fall back to system serifs, and sounds stay silent.

## The manifest

`manifest.json` has one section per kind of output:

| Section | Entry | Result |
| --- | --- | --- |
| `textures` | path below `interface/`, without extension | `textures/<path>.png` |
| `fonts`, `sounds`, `backgrounds` | output path and its source | the file, converted by its extension |
| `frames` | output path, a grid of texture tiles and a crop box | tiles stitched into one PNG, then cropped |
| `borders` | output path and a backdrop edge file | the eight edge tiles laid out as a 3x3 image for CSS `border-image` |

A source is a listfile path, a FileDataID, `atlas:<name>` or `soundkit:<id>`. To find what the installed build ships:

```sh
uv run --with pillow frontend/scripts/wow-assets/extract.py --probe 'interface/questframe/.*\.blp$'
```

The script reports every manifest entry the build does not contain.

## Demo data

`frontend/scripts/seed-quest-log.mjs` fills a fresh Vikunja instance with zones, quests and guilds:

```sh
node frontend/scripts/seed-quest-log.mjs http://127.0.0.1:3466
```
