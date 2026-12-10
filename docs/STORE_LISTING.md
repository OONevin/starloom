# Starloom — Google Play listing draft

Draft copy only. No Play Console account, no Apple Developer account, and no signing key were created for this.

The app is the same game as the website: an HTML5 canvas puzzle inside a Capacitor Android shell (`io.github.oonevin.starloom`). It does not include accounts, ads, analytics, or in-app purchases.

## Store listing

**App name:** Starloom

**Short description** (80 characters max):

Fling a shuttle of light through gravity and thread every star.

**Full description:**

Starloom is a slingshot puzzle in a small sky of stars.

Drag back and release. Gravity bends the throw. Every star you graze lights up and is stitched to the one before it. Thread them all before your launches run out.

- Twenty-four hand-built levels: giants, voids, then moons you can fly through and needles you must miss
- A Daily Loom: one new puzzle each day, the same puzzle for everyone on that local date
- Best scores and ratings saved on this device
- Sound you can mute, and it stays muted
- Plays offline after the first install
- No account, no ads, no leaderboard, no data sent anywhere

Pull back. Let go. Watch the curve.

## Feature bullets

- Drag anywhere to aim; the band shows power and a short preview of the path
- Stars pull, giants have a solid core, voids push you away
- Chain lighting scores more when one throw lights several stars
- Par for each level, and a one-to-three mark rating
- Levels unlock as you clear them, from the first throw to the Night Loom
- Daily Loom with a result you can copy
- Works on a phone in portrait, and rotates the sky to fill landscape
- Offline, on device, with progress kept in local storage

## Graphics the console will ask for

Not generated as store screenshots here. The in-repo phone captures under `docs/smoke/` and `docs/review/` show the game, but Play wants its own sizes:

- App icon: 512×512 PNG, 32-bit. `icons/icon-512.png` is the same art and is a usable start.
- Feature graphic: 1024×500 PNG or JPEG.
- Phone screenshots: at least two, JPEG or 24-bit PNG, 16:9 or 9:16, between 320px and 3840px on each side. Capture the title, a throw, and a result.
- A 7-inch and a 10-inch tablet screenshot if you target tablets. The game already lays out on those screens.

## Content rating notes

Answer the IARC questionnaire from these facts. This is not a submitted rating.

- Puzzle / arcade. No violence, blood, fear, or sexual content. No crude language.
- No user communication, no sharing of personal info, no user-generated content, no unrestricted web browsing.
- No gambling, no simulated gambling, no loot boxes.
- No ads. No digital purchases. No account.
- The only “interaction” is local play. The Daily Loom does not connect players to each other.
- Expected band if those answers are filed as written: ESRB Everyone, PEGI 3. Confirm in the console; do not copy a rating badge onto the listing until IARC returns one.

## Privacy note

**No data collected.**

Starloom does not have an account, analytics, advertising, or a server. It does not ask for contacts, location, photos, or the microphone. Scores, level unlocks and the mute setting are stored on the device in the WebView’s local storage and are not uploaded.

The Android app does not request dangerous permissions. The package sets `android:allowBackup="false"` so Play backup does not copy that local progress off the device. Turning backup on would be a product decision.

The installed website (the PWA) may re-download its own files when the phone is online, so the cached copy can update. That request contains no gameplay payload and no identifier the game adds.

**Data safety form (suggested answers):**

- Does your app collect or share any of the required user data types? **No.**
- Is all of the user data collected by your app encrypted in transit? Not applicable; nothing is collected.
- Do you provide a way for users to request that their data be deleted? Not applicable; the only data is on-device and is removed when the app is uninstalled or the site data is cleared.

Play sometimes still asks for a privacy-policy URL even when the form says no data is collected. If it does, host the privacy note above at a stable HTTPS URL and paste that URL. Do not invent a URL in the listing until the page exists.

## Checklist to publish

Do these as a person. This repository does not do them.

### Google Play

1. Pay the Play Console registration fee (USD 25, one time) and finish identity verification.
2. Create the app with package name `io.github.oonevin.starloom`. The id is already set in the Android project; changing it later means a new listing.
3. Create an upload key (see the README) and store the keystore somewhere that is not this git repo. Enroll in Play App Signing so Google holds the app signing key.
4. Build the release bundle: set `STARLOOM_KEYSTORE`, `STARLOOM_KEYSTORE_PASSWORD`, `STARLOOM_KEY_ALIAS` and `STARLOOM_KEY_PASSWORD`, then `npm run android:aab`.
5. Upload the AAB to an internal testing track before production.
6. Complete the store listing (text above, icon, feature graphic, screenshots).
7. Complete Data safety with “no data collected”, and add a privacy-policy URL if the console requires one.
8. Complete the content-rating questionnaire, ads declaration (no ads), and target audience / news / government forms.
9. Declare that the app does not use advertising ID. There is no ads SDK.
10. Review countries, pricing (free), and the content that ships in the bundle. Then roll out.

### Apple (optional)

Not set up. There is no Xcode project in this repo. Adding one is `npx cap add ios` on a Mac with Xcode, then an Apple Developer Program membership (USD 99 per year) and App Store Connect. The PWA path (Safari → Add to Home Screen) does not need that membership. The same “no data collected” note applies.

### Already done in the repo

- Web app manifest, icons (192, 512, maskable, apple-touch-icon), service worker, iOS standalone tags.
- Capacitor Android project and scripts for a debug APK and a release AAB.
- Offline caching of the game files, touch input, safe-area insets, pause while the app is in the background, mute and progress kept in local storage.
