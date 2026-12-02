import { mobileVersionConfig } from '../../config/configuration';
import { compareSemver, isVersionBelow, resolveMobileVersion } from './mobile-version.logic';

describe('mobile-version logic', () => {
  it('resolves platform override when configured and falls back to default minVersion', () => {
    const cfg = {
      ...mobileVersionConfig(),
      minVersion: '1.0.0',
      minAndroidVersion: '1.2.0',
      minIosVersion: '',
      latestVersion: '1.3.0',
      androidStoreUrl: 'https://play.google.com/store/apps/details?id=com.sms.app',
      iosStoreUrl: 'https://apps.apple.com/app/id123',
    };

    expect(resolveMobileVersion(cfg, 'android')).toEqual({
      min_version: '1.2.0',
      latest_version: '1.3.0',
      store_url: 'https://play.google.com/store/apps/details?id=com.sms.app',
    });

    expect(resolveMobileVersion(cfg, 'ios')).toEqual({
      min_version: '1.0.0',
      latest_version: '1.3.0',
      store_url: 'https://apps.apple.com/app/id123',
    });

    expect(resolveMobileVersion(cfg, undefined)).toEqual({
      min_version: '1.0.0',
      latest_version: '1.3.0',
      store_url: 'https://play.google.com/store/apps/details?id=com.sms.app',
    });
  });

  it('compares semantic versions ignoring build suffixes', () => {
    expect(compareSemver('1.0.0+1', '1.0.0')).toBe(0);
    expect(compareSemver('1.2.0+4', '1.10.0')).toBe(-1);
    expect(compareSemver('2.0.0', '1.9.9')).toBe(1);
    expect(isVersionBelow('1.0.5+12', '1.1.0')).toBe(true);
    expect(isVersionBelow('1.1.0+1', '1.1.0')).toBe(false);
    expect(isVersionBelow('1.2.0', '0.0.0')).toBe(false);
  });
});
