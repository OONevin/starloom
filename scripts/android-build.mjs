// Builds the Capacitor Android debug APK or the release AAB.
// Usage: node scripts/android-build.mjs debug|release
// Requires JDK 21 and an Android SDK in ANDROID_HOME or ANDROID_SDK_ROOT.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const mode = process.argv[2];
if (mode !== 'debug' && mode !== 'release') {
  console.error('Usage: node scripts/android-build.mjs debug|release');
  process.exit(1);
}

const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
if (!sdk || !existsSync(sdk)) {
  console.error('Android SDK not found. Install the command-line tools and a platform, then set ANDROID_HOME (or ANDROID_SDK_ROOT) to the SDK root.');
  console.error('The game itself does not need the SDK. This script is only for the native Android package.');
  process.exit(1);
}

const releaseEnv = ['STARLOOM_KEYSTORE', 'STARLOOM_KEYSTORE_PASSWORD', 'STARLOOM_KEY_ALIAS', 'STARLOOM_KEY_PASSWORD'];
if (mode === 'release') {
  const missing = releaseEnv.filter((name) => !process.env[name]);
  if (missing.length) {
    console.error(`Release signing needs ${missing.join(', ')} in the environment. The keystore is not in git. See the README and docs/STORE_LISTING.md.`);
    process.exit(1);
  }
  if (!existsSync(process.env.STARLOOM_KEYSTORE)) {
    console.error(`Keystore not found: ${process.env.STARLOOM_KEYSTORE}`);
    process.exit(1);
  }
}

function run(cmd, args, cwd) {
  const result = spawnSync(cmd, args, { cwd, stdio: 'inherit', env: process.env });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run('npm', ['run', 'build'], repo);
run('npx', ['cap', 'sync', 'android'], repo);

const gradle = process.platform === 'win32' ? 'gradlew.bat' : './gradlew';
const task = mode === 'debug' ? 'assembleDebug' : 'bundleRelease';
run(gradle, [task], join(repo, 'android'));

if (mode === 'debug') {
  console.log('Debug APK: android/app/build/outputs/apk/debug/app-debug.apk');
} else {
  console.log('Release AAB: android/app/build/outputs/bundle/release/app-release.aab');
}
