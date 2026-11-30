#!/bin/sh
# make-images.sh: renders the Open Graph image from scripts/og/og.html and the icons from public/favicon.svg.
# Needs agent-browser (headless Chrome) and ImageMagick. Run from the site folder; commit the results.
set -e
export AGENT_BROWSER_SESSION=site45-og
agent-browser set viewport 1200 630 1 >/dev/null
agent-browser set media light >/dev/null
agent-browser open "file://$(pwd)/scripts/og/og.html" >/dev/null
agent-browser wait 800 >/dev/null
agent-browser screenshot public/og.png >/dev/null
agent-browser close >/dev/null
# Icons: the mark in its light colors, on white for the touch icon.
sed 's/@media[^}]*}[^}]*}[^}]*}}//' public/favicon.svg > /tmp/manualyst-mark.svg
magick -background white -density 600 /tmp/manualyst-mark.svg -resize 140x140 -gravity center -extent 180x180 public/apple-touch-icon.png
magick -background none -density 600 /tmp/manualyst-mark.svg -define icon:auto-resize=32,16 public/favicon.ico
