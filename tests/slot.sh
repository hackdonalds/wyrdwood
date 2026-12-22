#!/bin/bash
# tests/slot.sh <command...>: runs a browser test when one of three places is free, so software rendering never swamps the machine
for t in $(seq 600); do for i in 1 2 3; do exec 9>"/tmp/wyrd-slot-$i"; if flock -n 9; then "$@"; exit $?; fi; done; sleep 1; done; echo "no free slot"; exit 75
