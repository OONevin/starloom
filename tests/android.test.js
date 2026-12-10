import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const read = (rel) => readFileSync(join(root, rel), 'utf8');

describe('Capacitor Android project', () => {
  const config = JSON.parse(read('capacitor.config.json'));
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  const gradle = read('android/app/build.gradle');
  const pkg = JSON.parse(read('package.json'));

  it('points the native shell at the built site', () => {
    expect(config.appId).toBe('io.github.oonevin.starloom');
    expect(config.appName).toBe('Starloom');
    expect(config.webDir).toBe('_site');
    expect(config.server.androidScheme).toBe('https');
    expect(config.backgroundColor).toBe('#05071a');
  });

  it('keeps progress on the device and signs release builds from the environment', () => {
    expect(manifest).toContain('android:allowBackup="false"');
    expect(manifest).toContain('android:usesCleartextTraffic="false"');
    expect(gradle).toContain('applicationId "io.github.oonevin.starloom"');
    expect(gradle).toContain('versionName "0.1.0"');
    expect(gradle).toContain('STARLOOM_KEYSTORE');
    expect(gradle).toContain('STARLOOM_KEYSTORE_PASSWORD');
    expect(gradle).toContain('STARLOOM_KEY_ALIAS');
    expect(gradle).toContain('STARLOOM_KEY_PASSWORD');
    expect(read('android/app/src/main/res/values/strings.xml')).toContain('>Starloom<');
    expect(read('android/app/src/main/res/values/colors.xml')).toContain('#05071a');
  });

  it('exposes debug APK and release AAB scripts', () => {
    expect(pkg.scripts['android:apk']).toMatch(/debug/);
    expect(pkg.scripts['android:aab']).toMatch(/release/);
    expect(read('scripts/android-build.mjs')).toContain('ANDROID_HOME');
    expect(read('scripts/android-build.mjs')).toContain('assembleDebug');
    expect(read('scripts/android-build.mjs')).toContain('bundleRelease');
  });
});
