#!/bin/zsh
# Renders one script's layers, one Blender at a time (the graphics memory is shared).
#   run.sh worlds/garden.py <out dir> <light> [px per unit] [samples] [layer,layer…]
#   run.sh bunny.py <out dir> layers 4 64 0.42
# LUCKY_LOCK: another lock file makes a second lane (two at a time is what 16 GB can take).
# BLENDER: the program (Blender 4.5 LTS from blender.org; it needs no installation).
HERE=${0:a:h}; BLENDER=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}; S=$1; shift; OUT=${1:a}; shift
# (its exit code is of the last grep: look whether the pictures are there)
exec lockf -k ${LUCKY_LOCK:-/tmp/lucky-render.lock} zsh -c '"$0" -b -P "$1" -- "${@:2}" 2>&1 | grep -E "^(Error|Traceback|  File|    |[A-Za-z]*Error)|EMPTY|^Time:"' "$BLENDER" "$HERE/$S" "$OUT" "$@"
