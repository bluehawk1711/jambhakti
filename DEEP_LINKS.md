# Jambh Bhakti deep links

## Public URL contract

Shared URLs use `https://music.jambhbhakti.com`. Android App Links open the
same route in an installed, verified app; without the app, the website remains
the destination. The custom `jambhbhakti://` scheme remains registered for
direct app-to-app links and older links.

| Website URL | Mobile destination |
| --- | --- |
| `/` | Home |
| `/song/:id` | Song detail; playback starts only after the listener presses Play |
| `/album/:id` | Album detail |
| `/artist/:id` | Artist detail; the numeric ID is resolved by the API |
| `/playlist/:id` or `/playlist/u-:id` | Playlist detail; account-owned playlists still require sign-in |
| `/library?category=:id` | Home with that category selected |
| `/library/songs`, `/library/albums`, `/library/artists`, `/library/playlists`, `/library/favourites` | Matching catalogue or library screen |
| `/songs`, `/bhajans`, `/albums`, `/artists`, `/playlists`, `/popular` | Matching catalogue or home screen |
| `/search?q=...` | Search with the query prefilled |
| `/recent`, `/profile`, `/privacy`, `/terms` | Matching existing screen |

Incoming links are validated against the production website host, supported
routes, and route-specific identifiers. Links arriving before auth persistence
or onboarding is ready pass through the single deep-link gate. Signed-out
listeners finish onboarding/sign-in before the pending target is opened.
Navigation uses replace semantics so the gate does not remain in the stack.

## Android website association

The static file is `web/public/.well-known/assetlinks.json`. It associates
`music.jambhbhakti.com` with `com.jambhbhakti.app` and includes the three
SHA-256 fingerprints supplied for this setup, the documented upload-key SHA-256
from `SETUP.md`, and the standard Expo/React Native debug certificate SHA-256.
Keep every fingerprint that signs an APK users install. In Play Console, check
that the **App signing key certificate** SHA-256 is among these entries; the
upload certificate alone does not verify Play-delivered APKs when Play App
Signing uses a different key.

After deploying the web app, check the endpoint without following redirects:

```powershell
curl.exe -sS --max-redirs 0 -D - -o NUL `
  -w "status=%{http_code} content-type=%{content_type} redirects=%{num_redirects}`n" `
  https://music.jambhbhakti.com/.well-known/assetlinks.json
```

It must return HTTP 200, `Content-Type: application/json`, and no `Location`
header/redirect. The body must be the JSON array in the repository file. At
implementation time this live URL returned HTTP 404, so the website deployment
is still required before Android can verify the domain. The local Next.js
production build serves this file with HTTP 200, `application/json`, and no
redirect; deploying that web build publishes the association at the required URL.

## ADB verification

Install a development APK and connect a device with USB debugging enabled.

```powershell
# Custom scheme, cold start
adb shell am force-stop com.jambhbhakti.app
adb shell am start -W -a android.intent.action.VIEW `
  -d "jambhbhakti://song/123" com.jambhbhakti.app

# HTTPS App Link, cold start
adb shell am force-stop com.jambhbhakti.app
adb shell am start -W -a android.intent.action.VIEW `
  -c android.intent.category.BROWSABLE `
  -d "https://music.jambhbhakti.com/song/123"

# Domain verification (run after the website file is deployed)
adb shell pm verify-app-links --re-verify com.jambhbhakti.app
adb shell pm get-app-links com.jambhbhakti.app

# Background delivery: launch the app, background it, then open a link
adb shell monkey -p com.jambhbhakti.app 1
adb shell input keyevent KEYCODE_HOME
adb shell am start -W -a android.intent.action.VIEW `
  -d "https://music.jambhbhakti.com/album/12"

# Check the certificate on an APK before installation
apksigner verify --print-certs .\app.apk
```

For each link, check that it opens the intended content and does not add an
extra home screen to the stack. A song link should show its detail and wait for
an explicit Play press. Test a signed-out device as well: sign-in must return to
the linked destination. Test an invalid/deleted ID to confirm the app or site
shows an unavailable state.

The documented upload key and supplied signing fingerprints are also accepted
by the assetlinks file. For a Google Play internal-track build, install from Play and
confirm the Play App Signing certificate appears on the app's **App signing**
page in Play Console. The EAS/CI upload key is not a substitute if Play re-signs
the delivered APK.

Fingerprints currently configured in `assetlinks.json`:

- Supplied signing certificate: `19:28:D4:AE:7B:76:9B:06:C1:DC:AF:6E:8B:38:46:CB:C2:05:D8:19:7F:E6:71:95:5F:81:0A:BD:2C:71:D7:67`
- Supplied signing certificate: `D3:82:5F:5E:4D:AA:4B:81:B8:A4:B6:FC:52:0A:05:0A:BB:77:17:BF:0D:F2:5D:F5:47:AC:5E:6A:FF:4D:DA:1C`
- Supplied signing certificate: `1A:B3:20:DD:C0:B4:77:82:3A:DA:A0:2C:D5:16:C7:FB:66:BE:6C:70:FD:C4:A4:0B:D7:03:23:16:1C:04:80:E4`
- Upload certificate documented in `SETUP.md`: `56:4E:91:D3:F6:76:A2:C5:2D:DE:11:5E:87:8D:2E:D6:05:17:FF:C6:25:45:24:3D:83:E7:9B:A9:51:8E:D6:E1`
- Standard Android debug certificate: `FA:C6:17:45:DC:09:03:78:6F:B9:ED:E6:2A:96:2B:39:9F:73:48:F0:BB:6F:89:9B:83:32:66:75:91:03:3B:9C`

## Website actions and fallback

Content pages use HTTPS App Links for their **Open in app** action and link to
Google Play at:

`https://play.google.com/store/apps/details?id=com.jambhbhakti.app`

There is no forced redirect. With no installed app, the HTTPS URL stays on its
website content page and the separate Get the app action opens Play Store.
