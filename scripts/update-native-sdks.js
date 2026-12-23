import fs from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

const ANDROID_FILE = 'android/build.gradle';
const IOS_FILE = 'ios/lyra_payment_sdk.rb';

const IOS_REPO = 'https://github.com/lyra/ios-sdk.git';

// À adapter à l'URL Maven réellement utilisée par le projet.
const ANDROID_MAVEN_METADATA_URL =
  'https://repo.maven.apache.org/maven2/com/lyra/sdk/maven-metadata.xml';

function compareVersions(a, b) {
  const left = a.split('.').map(Number);
  const right = b.split('.').map(Number);

  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const diff = (left[i] ?? 0) - (right[i] ?? 0);
    if (diff !== 0) return diff;
  }

  return 0;
}

async function getLatestAndroidVersion() {
  const response = await fetch(ANDROID_MAVEN_METADATA_URL);

  if (!response.ok) {
    throw new Error(`Maven metadata request failed: ${response.status}`);
  }

  const xml = await response.text();

  const versions = [...xml.matchAll(/<version>(\d+\.\d+\.\d+)<\/version>/g)]
    .map((match) => match[1])
    .sort(compareVersions);

  if (!versions.length) {
    throw new Error('No stable Android SDK version found');
  }

  return versions.at(-1);
}

function getLatestIosVersion() {
  const output = execFileSync(
    'git',
    ['ls-remote', '--tags', '--refs', IOS_REPO],
    { encoding: 'utf8' }
  );

  const versions = output
    .split('\n')
    .map((line) => line.match(/refs\/tags\/v?(\d+\.\d+\.\d+)$/)?.[1])
    .filter(Boolean)
    .sort(compareVersions);

  if (!versions.length) {
    throw new Error('No stable iOS SDK version found');
  }

  return versions.at(-1);
}

async function updateAndroid() {
  const content = await fs.readFile(ANDROID_FILE, 'utf8');

  const regex = /implementation ['"]com\.lyra:sdk:(\d+\.\d+\.\d+)['"]/;
  const match = content.match(regex);

  if (!match) {
    throw new Error('Android SDK dependency not found');
  }

  const current = match[1];
  const latest = await getLatestAndroidVersion();

  console.log(`Android: ${current} -> ${latest}`);

  if (compareVersions(latest, current) > 0) {
    await fs.writeFile(
      ANDROID_FILE,
      content.replace(regex, `implementation 'com.lyra:sdk:${latest}'`)
    );
  }
}

async function updateIos() {
  const content = await fs.readFile(IOS_FILE, 'utf8');

  const regex = /VERSION = ['"](\d+\.\d+\.\d+)['"]\.freeze/;
  const match = content.match(regex);

  if (!match) {
    throw new Error('iOS SDK version not found');
  }

  const current = match[1];
  const latest = getLatestIosVersion();

  console.log(`iOS: ${current} -> ${latest}`);

  if (compareVersions(latest, current) > 0) {
    await fs.writeFile(
      IOS_FILE,
      content.replace(regex, `VERSION = '${latest}'.freeze`)
    );
  }
}

await updateAndroid();
await updateIos();

console.log('Native SDK versions checked successfully.');
