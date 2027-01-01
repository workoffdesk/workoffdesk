#!/bin/bash
# Builds the menu bar app for others: signed with a Developer ID, notarized by Apple and stapled, in a disk image
# at apps/mac/build/WorkOffDesk-<version>.dmg with its SHA-256 next to it. Publishing it is a separate step.
#
#   apps/mac/scripts/release-mac.sh                 build, sign, notarize, staple
#   apps/mac/scripts/release-mac.sh --no-notarize   stop after signing (WorkOffDesk-<version>-unnotarized.dmg)
#
# You sign with your own Apple Developer account:
#   WORKOFFDESK_TEAM_ID         your Team ID; a "Developer ID Application" certificate of it in the keychain
#   WORKOFFDESK_MAC_BUNDLE_ID   the app's bundle id
#   ASC_KEY_ID, ASC_ISSUER_ID   an App Store Connect API key, the one the iPhone release uses, for the notary service
#   ASC_KEY_PATH                its .p8 file (default ~/.appstoreconnect/private_keys/AuthKey_<id>.p8)
set -euo pipefail

here="$(cd "$(dirname "$0")/.." && pwd)"
team="${WORKOFFDESK_TEAM_ID:?set WORKOFFDESK_TEAM_ID to your Apple Developer Team ID}"
: "${WORKOFFDESK_MAC_BUNDLE_ID:?set WORKOFFDESK_MAC_BUNDLE_ID to the bundle id of the app}"
notarize=1
case "${1:-}" in
  --no-notarize) notarize=0 ;;
  '') ;;
  *) echo "usage: release-mac.sh [--no-notarize]" >&2; exit 1 ;;
esac
if [ $notarize = 1 ]; then
  key_id="${ASC_KEY_ID:?set ASC_KEY_ID to your App Store Connect API key id}"
  issuer="${ASC_ISSUER_ID:?set ASC_ISSUER_ID to your App Store Connect API issuer id}"
  key="${ASC_KEY_PATH:-$HOME/.appstoreconnect/private_keys/AuthKey_${key_id}.p8}"
  [ -f "$key" ] || { echo "missing App Store Connect key at $key" >&2; exit 1; }
fi

identity="$(security find-identity -v -p codesigning | sed -n "s/.*\"\(Developer ID Application: .* ($team)\)\"$/\1/p" | head -1)"
[ -n "$identity" ] || { echo "no Developer ID Application certificate of team $team in the keychain" >&2; exit 1; }
sign() { codesign --force --options runtime --timestamp --sign "$identity" "$@"; }

version="$(sed -n 's/^  "version": "\(.*\)",$/\1/p' "$here/../server/package.json")"
app="$here/build/WorkOffDesk.app"
final="$here/build/WorkOffDesk-$version$([ $notarize = 1 ] || echo -unnotarized).dmg"
rm -f "$final" "$final.sha256"

echo "==> build $WORKOFFDESK_MAC_BUNDLE_ID $version"
"$here/scripts/build-app.sh" --universal >/dev/null

echo "==> sign with $identity"
sign "$app"
codesign --verify --strict --deep "$app"

echo "==> disk image"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
mkdir "$work/image"
cp -R "$app" "$work/image/"
ln -s /Applications "$work/image/Applications"
dmg="$work/WorkOffDesk.dmg"
hdiutil create -volname WorkOffDesk -srcfolder "$work/image" -fs HFS+ -format UDZO -ov "$dmg" >/dev/null
sign "$dmg"

if [ $notarize = 1 ]; then
  echo "==> notarize (a few minutes)"
  auth=(--key "$key" --key-id "$key_id" --issuer "$issuer")
  out="$(xcrun notarytool submit "$dmg" "${auth[@]}" --wait --output-format json)" || true
  status="$(/usr/bin/plutil -extract status raw -o - - <<<"$out" 2>/dev/null || echo "no answer")"
  if [ "$status" != Accepted ]; then
    echo "notarization: $status" >&2
    id="$(/usr/bin/plutil -extract id raw -o - - <<<"$out" 2>/dev/null || true)"
    [ -z "$id" ] || xcrun notarytool log "$id" "${auth[@]}" >&2 || true
    exit 1
  fi
  xcrun stapler staple "$dmg" >/dev/null
  xcrun stapler validate "$dmg" >/dev/null
  spctl --assess --type open --context context:primary-signature "$dmg"
fi

mv "$dmg" "$final"
(cd "$(dirname "$final")" && shasum -a 256 "$(basename "$final")" > "$(basename "$final").sha256")
echo "$final"
