#!/usr/bin/env bash
# Downloads the source maps of public/textures (sprint 8b, S8b-1) into a new folder:
#   scripts/textures/fetch.sh /tmp/maps && python3 -I scripts/textures/convert.py /tmp/maps public/textures
# Sources and licences: public/textures/CREDITS.md.
set -euo pipefail
dest="$1"
mkdir -p "$dest/sss" "$dest/nasa"

SSS=https://www.solarsystemscope.com/textures/download
for f in 2k_sun 2k_mercury 2k_venus_atmosphere 8k_earth_daymap 2k_earth_nightmap 2k_earth_clouds \
  8k_moon 2k_mars 2k_jupiter 2k_saturn 2k_uranus 2k_neptune 2k_ceres_fictional 2k_eris_fictional \
  2k_makemake_fictional; do
  curl -sfL -o "$dest/sss/$f.jpg" "$SSS/$f.jpg"
done
curl -sfL -o "$dest/sss/2k_saturn_ring_alpha.png" "$SSS/2k_saturn_ring_alpha.png"

NASA=https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master/Images%20and%20Textures
for d in "Jupiter - Callisto" "Jupiter - Europa" "Jupiter - Ganymede" "Jupiter - Io (A)" \
  "Mars - Deimos" "Mars - Phobos" "Neptune - Triton" "Pluto - Charon" "Pluto" "Saturn - Dione" \
  "Saturn - Enceladus" "Saturn - Iapetus" "Saturn - Mimas" "Saturn - Rhea" "Saturn - Tethys" \
  "Saturn - Titan" "Uranus - Ariel" "Uranus - Miranda" "Uranus - Oberon" "Uranus - Titania" \
  "Uranus - Umbriel"; do
  e=$(python3 -c 'import sys, urllib.parse; print(urllib.parse.quote(sys.argv[1]))' "$d")
  curl -sfL -o "$dest/nasa/$d.jpg" "$NASA/$e/$e.jpg"
done
