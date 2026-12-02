import type { MobileVersionConfig } from '../../config/configuration';
import type { MobilePlatform, MobileVersionDto } from './dto/version.dto';

export function resolveMobileVersion(config: MobileVersionConfig, platform?: MobilePlatform): MobileVersionDto {
  const platformMin =
    platform === 'android' ? config.minAndroidVersion : platform === 'ios' ? config.minIosVersion : '';
  const minVersion = platformMin || config.minVersion || '0.0.0';
  const storeUrl =
    platform === 'android'
      ? config.androidStoreUrl
      : platform === 'ios'
        ? config.iosStoreUrl
        : (config.androidStoreUrl ?? config.iosStoreUrl);
  return {
    min_version: minVersion,
    latest_version: config.latestVersion,
    store_url: storeUrl ?? null,
  };
}

export function parseSemver(version: string): [number, number, number] {
  const clean = version.trim().split('+')[0].split('-')[0];
  const parts = clean.split('.').map((part) => {
    const n = Number.parseInt(part, 10);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  });
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
}

export function compareSemver(a: string, b: string): number {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] !== pb[i]) return pa[i] < pb[i] ? -1 : 1;
  }
  return 0;
}

export function isVersionBelow(current: string, minimum: string): boolean {
  return compareSemver(current, minimum) < 0;
}
