#!/bin/sh
cd "$(dirname "$0")/.."
fail=0
for t in ${TESTS:-structure today progress today-widgets responsive sync calendar groceries routines notebook rules dkb-parser csv-parser crypto privacy finance-ui dashboard shortcut login offline url-shortcut backup themes travel media}; do
  out=$(timeout 150 node tests/verify-$t.mjs 2>&1 | grep -v -e agent-proxy -e "^If a host" -e "^Allowed domains" -e "^Use the Read" -e "^- .*:443" | head -3)
  echo "$t: $out" | head -2; echo "$out" | grep -q "verification passed" || fail=1
done
[ $fail = 0 ] && echo "ALL TESTS PASSED"
