#!/usr/bin/env bash
# Draws the full-quality pictures (1920x1080 PNG) into out/final, part by part. Safe to stop and start again: finished pictures
# are kept. The fast rise and dive get 24 moments per picture, the rest 16. Use: bash tools/final.sh [first] [last]
cd "$(dirname "$0")/.." || exit 1
first=${1:-0}; last=${2:-5819}; out=out/final; mkdir -p "$out"
for part in 0-299:16 300-599:24 600-1199:16 1200-1799:16 1800-2399:16 2400-2999:16 3000-3599:16 3600-4199:16 4200-4799:16 4800-5399:16 5400-5699:24 5700-5819:24; do
  range=${part%:*}; sub=${part#*:}; a=${range%-*}; b=${range#*-}
  (( a < first )) && a=$first; (( b > last )) && b=$last; (( a > b )) && continue
  for try in 1 2 3; do
    node tools/render.mjs --frames "$a-$b" --h 1080 --sub "$sub" --fmt png --out "$out" --resume > "$out/log-$a.txt" 2>&1
    have=0; for ((n = a; n <= b; n++)); do [ -s "$out/f$(printf %05d "$n").png" ] && have=$((have + 1)); done
    (( have == b - a + 1 )) && break
  done
  echo "$(date +%H:%M) pictures $a to $b: $have of $((b - a + 1)), try $try"
done
