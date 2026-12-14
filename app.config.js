module.exports = ({ config }) => {
  const profile = process.env.DRIVESENTRY_BUILD_PROFILE || 'release';
  if (!['release', 'academic-testing', 'beta', 'stable'].includes(profile)) {
    throw Error('Unknown DriveSentry build profile: ' + profile);
  }
  const academic = profile === 'academic-testing';
  const beta = profile === 'beta';
  const stable = profile === 'stable';
  const publicUpgrade = beta || stable;
  const versionCode = stable ? 6 : 3;
  const ocrDevelopment = process.env.DRIVESENTRY_OCR_DEV === '1';
  if (publicUpgrade && ocrDevelopment) throw Error('Public distribution requires the standalone package.');
  const requestedRevision = process.env.DRIVESENTRY_BUILD_REVISION;
  const revision = /^[a-f0-9]{7,40}$/.test(requestedRevision || '') ? requestedRevision : 'local';
  return {
    ...config,
    name: beta ? 'DriveSentry Beta' : ocrDevelopment ? 'DriveSentry OCR Dev' : academic ? 'DriveSentry V3' : config.name,
    scheme: publicUpgrade ? 'drivesentry-beta' : ocrDevelopment ? 'drivesentry-ocr' : config.scheme,
    version: stable ? '1.0.2' : beta ? '0.2.0' : '3.0.0',
    android: {
      ...config.android,
      package: publicUpgrade ? 'com.drivesentry.beta' : ocrDevelopment ? 'com.drivesentry.ocrdev' : academic ? 'com.drivesentry.testing' : 'com.drivesentry.app',
      versionCode,
    },
    extra: { ...config.extra, buildProfile: profile, buildRevision: revision, androidBuild: versionCode, ...(beta ? { releaseChannel: 'Beta' } : {}) },
    plugins: config.plugins.map(plugin => plugin === 'expo-build-properties' && academic
      ? ['expo-build-properties', { android: {
        enableMinifyInReleaseBuilds: false,
        enableShrinkResourcesInReleaseBuilds: false,
      } }]
      : plugin),
  };
};
