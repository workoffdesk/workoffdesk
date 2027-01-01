#!/usr/bin/env bash
# Draws the agents' marks (assets/agents/*.svg, the paths apps/web/src/icons.tsx inlines) as the PNGs the
# session list shows, at the size it draws them and at 2x and 3x. White on clear, so a tint colours them.
# Run after changing an .svg; needs rsvg-convert (brew install librsvg).
set -euo pipefail
cd "$(dirname "$0")/../assets/agents"
size=28
for svg in *.svg; do
  name=${svg%.svg}
  rsvg-convert -w "$size" -h "$size" "$svg" -o "$name.png"
  rsvg-convert -w $((size * 2)) -h $((size * 2)) "$svg" -o "$name@2x.png"
  rsvg-convert -w $((size * 3)) -h $((size * 3)) "$svg" -o "$name@3x.png"
done
