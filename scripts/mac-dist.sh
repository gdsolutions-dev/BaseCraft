#!/bin/bash
# macOS installers in the CI. Where the repository has the signing secrets, the application is signed with the Developer ID
# certificate (hardened runtime and electron-builder's default entitlements) and notarized by Apple, then checked; elsewhere
# (a fork, a pull request, a repository without the secrets) the installers are unsigned, as before.
#   CSC_LINK                  the Developer ID Application certificate with its key (.p12), in base64
#   CSC_KEY_PASSWORD          the .p12's password
#   APPLE_ID, APPLE_APP_SPECIFIC_PASSWORD, APPLE_TEAM_ID   the account that notarizes (no APPLE_ID: signed, not notarized)
# Usage: mac-dist.sh <output folder> [electron-builder arguments]
set -eo pipefail   # no -u: "$@" without arguments is an error under it in macOS's bash 3.2
out=$1; shift
npm run templates   # the Summit Cycles sample (gitignored) that File > New offers, shipped in resources/templates (about 4 s)
build() { npx electron-builder "$@" --mac --arm64 --publish never; }

# An empty CSC_LINK is not « none » for electron-builder, which would try to import it; and it signs nothing in a pull
# request (GITHUB_BASE_REF), whatever it is given.
if [ -z "${CSC_LINK:-}" ] || [ -n "${GITHUB_BASE_REF:-}" ]; then
  unset CSC_LINK CSC_KEY_PASSWORD APPLE_ID APPLE_APP_SPECIFIC_PASSWORD APPLE_TEAM_ID
  build "$@"
  echo "macOS installers: unsigned"
  exit 0
fi

# The job turns the identity search off (CSC_IDENTITY_AUTO_DISCOVERY=false: nothing to find on Windows and Linux); with it
# off, electron-builder ignores the certificate it has just imported into its own keychain.
CSC_IDENTITY_AUTO_DISCOVERY=true build "$@"

# A build that skipped the signature or the notarization only warns: checked here, so that the job fails instead.
app=$(find "$out/mac-arm64" -maxdepth 1 -name '*.app')
codesign --verify --deep --strict --verbose=2 "$app"
signature=$(codesign --display --verbose=2 "$app" 2>&1)
grep -q 'Authority=Developer ID Application' <<< "$signature"   # not an ad-hoc signature
dmg=$(find "$out" -maxdepth 1 -name '*.dmg')
codesign --verify --strict --verbose=2 "$dmg"   # signed by electron-builder (dmg.sign in package.json)
if [ -n "${APPLE_ID:-}" ]; then
  xcrun stapler validate "$app"   # the notarization ticket, stapled by electron-builder
  # electron-builder notarizes the application only: the signed disk image is sent too, so that Gatekeeper accepts it as
  # well when it is opened, then given its ticket (its blockmap is left stale: no auto-update reads it).
  # notarytool exits 0 whatever the verdict, so the verdict is read from its output. A refused (Invalid) image used to fail
  # the job at the staple (« Record not found »: there is no ticket), and no installer was kept; now the reason is printed
  # (notarytool log) and the installers are kept: the image stays signed and holds the stapled, notarized application,
  # which is what Gatekeeper checks after the copy to Applications.
  result=$(xcrun notarytool submit "$dmg" --apple-id "$APPLE_ID" --password "$APPLE_APP_SPECIFIC_PASSWORD" --team-id "$APPLE_TEAM_ID" --wait 2>&1) || true
  echo "$result"
  id=$(awk '/^ *id:/ {print $2; exit}' <<< "$result")
  if grep -q 'status: Accepted' <<< "$result"; then
    stapled=
    for try in 1 2 3 4 5 6; do   # Apple's ticket record can lag behind the verdict
      if xcrun stapler staple "$dmg"; then stapled=1; break; fi
      sleep 20
    done
    [ -n "$stapled" ]
    spctl --assess --type open --context context:primary-signature --verbose=2 "$dmg"
    echo "macOS installers: signed and notarized"
  else
    xcrun notarytool log "$id" --apple-id "$APPLE_ID" --password "$APPLE_APP_SPECIFIC_PASSWORD" --team-id "$APPLE_TEAM_ID" || true
    echo "::warning::The disk image was not accepted by the notary service (see the log above); installers kept, the application inside is notarized"
    echo "macOS installers: signed, application notarized, disk image not notarized"
  fi
else
  echo "macOS installers: signed, not notarized (no APPLE_ID)"
fi
