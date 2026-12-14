const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const readmePath = path.join(__dirname, '..', 'README.md');
const startMarker = '<!-- SDK_COMPATIBILITY_MATRIX_START -->';
const endMarker = '<!-- SDK_COMPATIBILITY_MATRIX_END -->';
const iosPodspecPaths = [
  'ReactNativeSdkPaymentModule.podspec',
  'SdkPaymentModule.podspec',
  'react-native-sdk-payment-module.podspec',
];
const minimumVersion = [4, 0, 0];

function isAtLeastMinimumVersion(tag) {
  const version = tag.match(/^v(\d+)\.(\d+)\.(\d+)$/);
  if (!version) {
    return false;
  }

  const parts = version.slice(1).map(Number);
  for (let index = 0; index < minimumVersion.length; index += 1) {
    if (parts[index] !== minimumVersion[index]) {
      return parts[index] > minimumVersion[index];
    }
  }
  return true;
}

function showFile(tag, filePath) {
  try {
    return execFileSync('git', ['show', `${tag}:${filePath}`], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch (error) {
    if (error.status === 128) {
      return '';
    }
    throw error;
  }
}

function nativeVersions(tag) {
  const gradle = showFile(tag, 'android/build.gradle');
  const androidVersion = gradle.match(/com\.lyra:sdk:([^'"]+)/)?.[1];

  const helper = showFile(tag, 'ios/lyra_payment_sdk.rb');
  const spmVersion = helper.match(/\bVERSION\s*=\s*['"]([^'"]+)['"]/)?.[1];
  const podspecs = iosPodspecPaths
    .map((filePath) => showFile(tag, filePath))
    .join('\n');
  const podVersion = podspecs.match(
    /s\.dependency\s+['"]LyraPaymentSDK['"]\s*,\s*['"]([^'"]+)['"]/
  )?.[1];
  const hasPodDependency = /s\.dependency\s+['"]LyraPaymentSDK['"]/.test(
    podspecs
  );

  return {
    android: androidVersion ?? 'Unspecified',
    ios:
      spmVersion ??
      podVersion ??
      (hasPodDependency ? 'Unspecified' : 'Not found'),
  };
}

function buildMatrix() {
  const tags = execFileSync(
    'git',
    ['tag', '--list', 'v*', '--sort=version:refname'],
    { encoding: 'utf8' }
  )
    .trim()
    .split('\n')
    .filter((tag) => tag && isAtLeastMinimumVersion(tag));

  if (tags.length === 0) {
    throw new Error(
      'No v* version tags at or above v4.0.0 found in this repository.'
    );
  }

  const rows = tags.map((tag) => {
    const { android, ios } = nativeVersions(tag);
    return `| ${tag} | ${android} | ${ios} |`;
  });

  return [
    startMarker,
    '## SDK Compatibility Matrix',
    '',
    'Native SDK versions declared by each React Native SDK tag from v4.0.0 onward:',
    '',
    '| React Native SDK | Android SDK | iOS SDK |',
    '|------------------|-------------|---------|',
    ...rows,
    '',
    '> Android and iOS SDKs are versioned independently, so their versions may differ for a given React Native SDK release.',
    endMarker,
  ].join('\n');
}

const readme = fs.readFileSync(readmePath, 'utf8');
const sectionPattern = new RegExp(`${startMarker}[\\s\\S]*?${endMarker}`);

if (!sectionPattern.test(readme)) {
  throw new Error('Could not find the marked SDK matrix section in README.md.');
}

const updatedReadme = readme.replace(sectionPattern, buildMatrix());
fs.writeFileSync(readmePath, updatedReadme);
console.log('Updated SDK compatibility matrix in README.md.');
