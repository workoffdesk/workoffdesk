# A menu bar app others can download

## Why

`build-app.sh` signs the app ad hoc, which runs only on the Mac that built it. To hand it to someone else it
has to be signed with a Developer ID, notarized by Apple and packed in something one opens and drags from:
a disk image.

## What must hold

A disk image the script says is done opens on another Mac, Intel or Apple silicon, macOS 13 or later, without
Gatekeeper's warning, offline too, and the app in it is the one built from this commit. When any step fails,
there is no image that looks done.

## Steps

`apps/mac/scripts/release-mac.sh`:

1. `build-app.sh --universal` builds the app for arm64 and x86_64, with `WORKOFFDESK_MAC_BUNDLE_ID` as its
   bundle id (ad hoc builds keep `local.workoffdesk.menubar`).
2. The app is signed again with the team's Developer ID Application identity, found in the keychain by the
   team id, with the hardened runtime and a secure timestamp, as notarization requires; then checked with
   `codesign --verify --strict --deep`.
3. The image holds the app and a link to `/Applications`, compressed (UDZO), and is signed the same way.
4. The image is sent to Apple's notary service with the App Store Connect API key the iPhone release uses,
   waiting for the verdict. A refusal prints Apple's log and stops.
5. The ticket is stapled to the image, so it opens offline, then `stapler validate` and `spctl --assess`
   check it as Gatekeeper will.
6. The image is built under a temporary name and moved to `apps/mac/build/WorkOffDesk-<version>.dmg` only
   after all of that, with its SHA-256 next to it.

`--no-notarize` stops after step 3, for trying the signing without a round trip to Apple; the image it leaves
is named `-unnotarized` so it is not taken for a release.

Publishing, putting the image where people download it, is left out of the script: it is a separate,
deliberate step (`gh release create`).
