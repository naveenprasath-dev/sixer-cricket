#!/bin/zsh
# Renders test scenes with headless Chrome. Usage: test/shots.sh OUTPUT_DIR [scene ...]
cd "${0:A:h}"; out=$1; shift; mkdir -p $out
[[ $# -gt 0 ]] || set -- title help toss bat-ready bat-flight bat-contact bat-field six bowl-aim bowl-run bowl-flight bowled over result champion flow
for s in $@; do
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --disable-gpu --user-data-dir=$out/profile --allow-file-access-from-files --autoplay-policy=no-user-gesture-required --window-size=1280,807 --virtual-time-budget=1500 --enable-logging=stderr --screenshot=$out/$s.png "file://$PWD/scene.html#$s" 2>&1 | grep 'CONSOLE' | sed 's/.*CONSOLE[^"]*//'
done; true
