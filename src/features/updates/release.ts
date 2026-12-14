const repository = 'https://github.com/MrHassaanX/Drive-Sentry';
export const latestReleaseApi = 'https://api.github.com/repos/MrHassaanX/Drive-Sentry/releases/latest';
const stableTag = /^v(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/;

type Update = { version: string; downloadUrl: string };

function object(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null ? value as Record<string, unknown> : undefined;
}

export function updateForVersion(version: string, installedVersion: string): Update | undefined {
  const latest = stableTag.exec('v' + version);
  const current = stableTag.exec('v' + installedVersion);
  if (!latest || !current) return;
  const difference = latest.slice(1).map((part, i) => Number(part) - Number(current[i + 1])).find(delta => delta !== 0) ?? 0;
  if (difference <= 0) return;
  return { version, downloadUrl: repository + '/releases/download/v' + version + '/DriveSentry-' + version + '.apk' };
}

export function publishedAndroidVersion(payload: unknown): string | undefined {
  const release = object(payload);
  if (!release || release.draft !== false || release.prerelease !== false || typeof release.tag_name !== 'string') return;
  const latest = stableTag.exec(release.tag_name);
  if (!latest || !Array.isArray(release.assets)) return;
  const version = latest[0].slice(1);
  const name = 'DriveSentry-' + version + '.apk';
  const downloadUrl = repository + '/releases/download/' + latest[0] + '/' + name;
  if (release.assets.some((value: unknown) => {
    const asset = object(value);
    return asset?.name === name && asset.browser_download_url === downloadUrl && asset.state === 'uploaded' &&
      typeof asset.size === 'number' && asset.size > 0;
  })) return version;
}
