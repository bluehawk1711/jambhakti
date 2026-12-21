import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  createAlbumShareUrl,
  createArtistShareUrl,
  createCategoryShareUrl,
  createPlaylistShareUrl,
  createSearchShareUrl,
  createSongShareUrl,
  parseIncomingDeepLink,
} from '../lib/deepLinks.ts';

const appConfig = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8')).expo;
const assetLinks = JSON.parse(
  readFileSync(new URL('../../web/public/.well-known/assetlinks.json', import.meta.url), 'utf8'),
);

test('Android app and website association use the expected identifiers and certificates', () => {
  assert.equal(appConfig.scheme, 'jambhbhakti');
  assert.equal(appConfig.android.package, 'com.jambhbhakti.app');

  const appLinkFilter = appConfig.android.intentFilters.find((filter) =>
    filter.data.some(
      (entry) => entry.scheme === 'https' && entry.host === 'music.jambhbhakti.com',
    ),
  );
  assert.ok(appLinkFilter);
  assert.equal(appLinkFilter.autoVerify, true);
  assert.ok(appLinkFilter.category.includes('BROWSABLE'));
  assert.ok(appLinkFilter.category.includes('DEFAULT'));
  assert.equal(appLinkFilter.data[0].pathPrefix, '/');

  const relation = assetLinks.find((entry) =>
    entry.relation.includes('delegate_permission/common.handle_all_urls'),
  );
  assert.ok(relation);
  assert.equal(relation.target.namespace, 'android_app');
  assert.equal(relation.target.package_name, 'com.jambhbhakti.app');

  const expectedFingerprints = [
    '19:28:D4:AE:7B:76:9B:06:C1:DC:AF:6E:8B:38:46:CB:C2:05:D8:19:7F:E6:71:95:5F:81:0A:BD:2C:71:D7:67',
    'D3:82:5F:5E:4D:AA:4B:81:B8:A4:B6:FC:52:0A:05:0A:BB:77:17:BF:0D:F2:5D:F5:47:AC:5E:6A:FF:4D:DA:1C',
    '1A:B3:20:DD:C0:B4:77:82:3A:DA:A0:2C:D5:16:C7:FB:66:BE:6C:70:FD:C4:A4:0B:D7:03:23:16:1C:04:80:E4',
    '56:4E:91:D3:F6:76:A2:C5:2D:DE:11:5E:87:8D:2E:D6:05:17:FF:C6:25:45:24:3D:83:E7:9B:A9:51:8E:D6:E1',
    'FA:C6:17:45:DC:09:03:78:6F:B9:ED:E6:2A:96:2B:39:9F:73:48:F0:BB:6F:89:9B:83:32:66:75:91:03:3B:9C',
  ];
  const fingerprints = relation.target.sha256_cert_fingerprints;
  assert.equal(new Set(fingerprints).size, fingerprints.length);
  for (const fingerprint of expectedFingerprints) {
    assert.ok(fingerprints.includes(fingerprint), `missing ${fingerprint}`);
  }
  assert.ok(fingerprints.every((fingerprint) => /^(?:[A-F0-9]{2}:){31}[A-F0-9]{2}$/.test(fingerprint)));
});

test('share URLs use the public website over HTTPS', () => {
  assert.equal(createSongShareUrl(123), 'https://music.jambhbhakti.com/open?path=%2Fsong%2F123');
  assert.equal(createAlbumShareUrl(4), 'https://music.jambhbhakti.com/open?path=%2Falbum%2F4');
  assert.equal(createArtistShareUrl(5), 'https://music.jambhbhakti.com/open?path=%2Fartist%2F5');
  assert.equal(createPlaylistShareUrl(6), 'https://music.jambhbhakti.com/open?path=%2Fplaylist%2F6');
  assert.equal(createPlaylistShareUrl('u-8'), 'https://music.jambhbhakti.com/open?path=%2Fplaylist%2Fu-8');
  assert.equal(
    createCategoryShareUrl(3),
    'https://music.jambhbhakti.com/open?path=%2Flibrary%3Fcategory%3D3',
  );
  assert.equal(
    createSearchShareUrl('ganesh bhajan'),
    'https://music.jambhbhakti.com/open?path=%2Fsearch%3Fq%3Dganesh%2Bbhajan',
  );
});

test('handoff links resolve only to their validated content route', () => {
  assert.deepEqual(
    parseIncomingDeepLink('https://music.jambhbhakti.com/open?path=%2Fsong%2F42'),
    { type: 'song', pathname: '/song/[id]', params: { id: '42' } },
  );
  assert.deepEqual(
    parseIncomingDeepLink('jambhbhakti://open?path=%2Fplaylist%2Fu-7'),
    {
      type: 'playlist',
      pathname: '/(tabs)/(home)/playlists/[id]',
      params: { id: 'u-7' },
    },
  );
  assert.equal(
    parseIncomingDeepLink('https://music.jambhbhakti.com/open?path=%2F%2Fevil.test%2Fsong%2F42'),
    null,
  );
  assert.equal(
    parseIncomingDeepLink('https://music.jambhbhakti.com/open?path=%2F..%2Fsong%2F42'),
    null,
  );
});

test('website URLs map to the existing app screens', () => {
  assert.deepEqual(parseIncomingDeepLink('https://music.jambhbhakti.com/song/42'), {
    type: 'song',
    pathname: '/song/[id]',
    params: { id: '42' },
  });
  assert.deepEqual(parseIncomingDeepLink('https://music.jambhbhakti.com/album/12'), {
    type: 'album',
    pathname: '/album/[id]',
    params: { id: '12' },
  });
  assert.deepEqual(parseIncomingDeepLink('https://music.jambhbhakti.com/artist/7'), {
    type: 'artist',
    pathname: '/artist/[name]',
    params: { name: '7' },
  });
  assert.deepEqual(parseIncomingDeepLink('https://music.jambhbhakti.com/playlist/u-9'), {
    type: 'playlist',
    pathname: '/(tabs)/(home)/playlists/[id]',
    params: { id: 'u-9' },
  });
  assert.deepEqual(parseIncomingDeepLink('https://music.jambhbhakti.com/library?category=3'), {
    type: 'category',
    pathname: '/(tabs)/(home)',
    params: { category: '3' },
  });
  assert.deepEqual(parseIncomingDeepLink('https://music.jambhbhakti.com/library/songs'), {
    type: 'bhajans',
    pathname: '/(tabs)/(home)/bhajans',
  });
  assert.deepEqual(parseIncomingDeepLink('https://music.jambhbhakti.com/library/playlists'), {
    type: 'playlists',
    pathname: '/(tabs)/library',
    params: { tab: 'Playlists' },
  });
  assert.deepEqual(parseIncomingDeepLink('https://music.jambhbhakti.com/albums'), {
    type: 'albums',
    pathname: '/(tabs)/albums',
  });
  assert.deepEqual(parseIncomingDeepLink('https://music.jambhbhakti.com/artists'), {
    type: 'artists',
    pathname: '/(tabs)/(home)/artists',
  });
  assert.deepEqual(parseIncomingDeepLink('https://music.jambhbhakti.com/playlists'), {
    type: 'playlists',
    pathname: '/(tabs)/(home)/playlists',
  });
  assert.deepEqual(parseIncomingDeepLink('https://music.jambhbhakti.com/songs'), {
    type: 'bhajans',
    pathname: '/(tabs)/(home)/bhajans',
  });
  assert.deepEqual(parseIncomingDeepLink('https://music.jambhbhakti.com/popular'), {
    type: 'home',
    pathname: '/(tabs)/(home)',
  });
  assert.deepEqual(parseIncomingDeepLink('https://music.jambhbhakti.com/search?q=aarti'), {
    type: 'search',
    pathname: '/(tabs)/search',
    params: { q: 'aarti' },
  });
});

test('custom scheme links map to the same validated routes', () => {
  assert.deepEqual(parseIncomingDeepLink('jambhbhakti://song/42'), {
    type: 'song',
    pathname: '/song/[id]',
    params: { id: '42' },
  });
  assert.deepEqual(parseIncomingDeepLink('jambhbhakti:///album/3'), {
    type: 'album',
    pathname: '/album/[id]',
    params: { id: '3' },
  });
});

test('unsupported hosts, routes, schemes and ids are rejected', () => {
  for (const url of [
    'https://example.com/song/42',
    'http://music.jambhbhakti.com/song/42',
    'https://music.jambhbhakti.com/song/0',
    'https://music.jambhbhakti.com/song/abc',
    'https://music.jambhbhakti.com/song/42/extra',
    'https://music.jambhbhakti.com/artist/%2e%2e',
    'https://music.jambhbhakti.com/unknown',
    'jambhakti://song/42',
    'javascript:alert(1)',
    '',
  ]) {
    assert.equal(parseIncomingDeepLink(url), null, url);
  }
});
