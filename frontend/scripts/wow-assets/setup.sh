#!/usr/bin/env bash
# Prepares the tools extract.py needs, then runs it. Everything lands in the
# gitignored .wow-tools/ and frontend/public/wow/ directories; the WoW install
# is only read. Usage:
#
#   frontend/scripts/wow-assets/setup.sh [path to the "World of Warcraft" folder]
#
# Needs git, cmake, a C++ compiler, curl, ffmpeg and uv.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
repo="$(cd "$here/../../.." && pwd)"
tools="$repo/.wow-tools"
export WOW_DIR="${1:-${WOW_DIR:-$HOME/Games/battlenet/drive_c/Program Files (x86)/World of Warcraft}}"

if [[ ! -f "$WOW_DIR/.build.info" ]]; then
	echo "no WoW install at $WOW_DIR; pass its path as the first argument" >&2
	exit 1
fi

# CascLib reads the game's CASC storage.
if [[ ! -f "$tools/CascLib/build/libcasc.so" ]]; then
	[[ -d "$tools/CascLib" ]] || git clone --depth 1 https://github.com/ladislav-zezula/CascLib.git "$tools/CascLib"
	cmake -S "$tools/CascLib" -B "$tools/CascLib/build" \
		-DCMAKE_BUILD_TYPE=Release -DCASC_BUILD_SHARED_LIB=ON -DCMAKE_POLICY_VERSION_MINIMUM=3.5
	cmake --build "$tools/CascLib/build" --parallel
fi

# The community listfile maps file paths to FileDataIDs.
if [[ ! -f "$tools/listfile/community-listfile.csv" ]]; then
	mkdir -p "$tools/listfile"
	curl --fail --location --output "$tools/listfile/community-listfile.csv" \
		https://github.com/wowdev/wow-listfile/releases/latest/download/community-listfile.csv
fi

# The first product line of .build.info names the installed version; the atlas and
# sound kit tables of that exact build come from wago.tools.
version="$(awk -F'|' 'NR == 1 { for (i = 1; i <= NF; i++) if ($i ~ /^Version!/) column = i } NR == 2 { print $column }' "$WOW_DIR/.build.info")"
mkdir -p "$tools/db2/$version"
for table in UiTextureAtlasMember UiTextureAtlas SoundKitEntry; do
	[[ -f "$tools/db2/$version/$table.csv" ]] || curl --fail --location \
		--output "$tools/db2/$version/$table.csv" "https://wago.tools/db2/$table/csv?build=$version"
done

exec uv run --with pillow "$here/extract.py"
