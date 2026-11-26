#!/bin/sh
# Builds build/DirigeraJS.wgt. Needs `npm install` once. With the Tizen Studio CLI on PATH
# and TIZEN_PROFILE set to your signing profile, it also produces a signed package.
set -eu
cd "$(dirname "$0")"
node scripts/build.js
if command -v tizen >/dev/null 2>&1 && [ -n "${TIZEN_PROFILE:-}" ]; then
  tizen package -t wgt -s "$TIZEN_PROFILE" -- build/app
  mv build/app/*.wgt build/DirigeraJS.wgt
  echo "Signed package: build/DirigeraJS.wgt"
else
  rm -f build/DirigeraJS-unsigned.wgt
  (cd build/app && zip -qr ../DirigeraJS-unsigned.wgt .)
  echo "Unsigned package: build/DirigeraJS-unsigned.wgt (sign it before installing)"
fi
