module.exports = ({ config }) => {
  const profile = process.env.DRIVESENTRY_BUILD_PROFILE || 'release';
  if (!['release', 'academic-testing', 'beta'].includes(profile)) {
    throw Error('Unknown DriveSentry build profile: ' + profile);
  }
  const academic = profile === 'academic-testing';
  const beta = profile === 'beta';
  const ocrDevelopment = process.env.DRIVESENTRY_OCR_DEV === '1';
  if (beta && ocrDevelopment) throw Error('The beta must use the standalone package.');
  const requestedRevision = process.env.DRIVESENTRY_BUILD_REVISION;
  const revision = /^[a-f0-9]{7,40}$/.test(requestedRevision || '') ? requestedRevision : 'local';
  return {
    ...config,
    name: beta ? 'DriveSentry Beta' : ocrDevelopment ? 'DriveSentry OCR Dev' : academic ? 'DriveSentry V3' : config.name,
    scheme: beta ? 'drivesentry-beta' : ocrDevelopment ? 'drivesentry-ocr' : config.scheme,
    version: beta ? '0.1.0' : '3.0.0',
    android: {
      ...config.android,
      package: beta ? 'com.drivesentry.beta' : ocrDevelopment ? 'com.drivesentry.ocrdev' : academic ? 'com.drivesentry.testing' : 'com.drivesentry.app',
      versionCode: beta ? 1 : 3,
    },
    extra: { ...config.extra, buildProfile: profile, buildRevision: revision, androidBuild: beta ? 1 : 3, ...(beta ? { releaseChannel: 'Beta' } : {}) },
    plugins: config.plugins.map(plugin => plugin === 'expo-build-properties' && academic
      ? ['expo-build-properties', { android: {
        enableMinifyInReleaseBuilds: false,
        enableShrinkResourcesInReleaseBuilds: false,
      } }]
      : plugin),
  };
};
