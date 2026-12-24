# The phone app

`apps/native` is an [Expo](https://expo.dev) app for iOS and Android. Its
[README](../apps/native/README.md) says how to run it, where things are and what it shares with
the website. This page is about releasing it.

## Releasing

Releases are made by hand, with the **Native Deploy** workflow on GitHub or with `eas` on your
computer. Nothing is sent to a store unless you tick `submit`.

1. Actions → Native Deploy → Run workflow. `preview` makes an app to install directly;
   `production` one for the stores.
2. Install it on a phone and check at least that a timetable gets arranged, that classes reach the
   phone's calendar, and that a deadline reminder and a transcript work. The tests cannot do this.
3. Run it again with `submit`: iOS goes to TestFlight, Android to Play's internal track. Promote it
   from there.

The version is the one in the root `package.json`, which release-please raises. EAS counts the
build numbers.

The workflow needs the repository secret `EXPO_TOKEN`, from an account that may build the `uoplan`
project. Signing files and store keys are kept by EAS: `eas credentials` changes them. The first
Android version has to be uploaded in Play Console by hand before EAS may do it.

## The engine

Phones run the Rust engine as native code. EAS builds it before the app
(`apps/native/scripts/eas-postinstall.mts`). On your own computer:

```bash
pnpm build:engine-native-ffi           # iOS, on a Mac
pnpm build:engine-native-ffi-android   # Android, with an NDK and cargo-ndk
```

Android release builds are shrunk. The rules in `app.json` keep `party.uoplan.engine`: Rust finds
that class by its name, so without them the app crashes when it arranges a timetable.

## Data

The app holds no data, so the first start needs a connection. `/latest/<school>.json` on the site
names the newest index file, and the app keeps what it downloads. Those two addresses must
therefore stay the same as long as an app is installed anywhere.

## Links

Links to uoplan.party open the app only when the site serves
`/.well-known/apple-app-site-association` and `/.well-known/assetlinks.json`. It does not yet: they
need the Apple team ID and the fingerprint of the Play signing key.
