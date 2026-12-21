import assert from 'node:assert/strict';
import test from 'node:test';
import {
  APP_PLAY_STORE_URL,
  MUSIC_WEB_URL,
  buildNativeShareContent,
  createBhajanShareContent,
  createEntityShareContent,
  createSongShareUrl,
} from '../lib/shareContent.ts';

const labels = { listenOnline: 'Find this bhajan online:', getApp: 'Get Jambh Bhakti on Google Play:' };

test('bhajan shares contain a public web search link and the correct Android app link', () => {
  const content = createBhajanShareContent({ title: 'जम्भ गुरु भजन & आरती #1', artist: 'गायक' }, labels);
  assert.ok(content.message.includes('जम्भ गुरु भजन & आरती #1 — गायक'));
  const urls = content.message.match(/https:\/\/\S+/g);
  assert.equal(urls.length, 2);
  const online = new URL(urls[0]);
  assert.equal(online.origin, new URL(MUSIC_WEB_URL).origin);
  assert.equal(online.pathname, '/open');
  const contentPath = new URLSearchParams(online.search).get('path');
  const contentUrl = new URL(contentPath, MUSIC_WEB_URL);
  assert.equal(contentUrl.pathname, '/search');
  assert.equal(contentUrl.searchParams.get('q'), 'जम्भ गुरु भजन & आरती #1');
  assert.equal(urls[1], APP_PLAY_STORE_URL);
  assert.equal(new URL(urls[1]).searchParams.get('id'), 'com.jambhbhakti.app');
});

test('songs with an id share an HTTPS website URL instead of a custom scheme', () => {
  const content = createBhajanShareContent(
    { title: 'Bhajan', artist: 'Singer', apiId: 42 },
    { ...labels, openInApp: 'Listen on Jambh Bhakti:' },
  );
  assert.ok(content.message.includes('Bhajan — Singer'));
  assert.ok(content.message.includes(`Listen on Jambh Bhakti:\n${createSongShareUrl(42)}`));
  assert.equal(createSongShareUrl(42), 'https://music.jambhbhakti.com/open?path=%2Fsong%2F42');
  assert.equal(content.message.includes('jambhbhakti://'), false);
  assert.equal(content.message.includes('/search'), false);
  assert.ok(content.message.includes(APP_PLAY_STORE_URL));
  for (const platform of ['ios', 'android']) {
    const shared = buildNativeShareContent(content, platform);
    assert.ok(shared.message.includes('https://music.jambhbhakti.com/open?path=%2Fsong%2F42'));
  }
});

test('localized share labels and missing track metadata use safe public links', () => {
  const content = createBhajanShareContent({ title: ' ', artist: ' ' }, {
    listenOnline: 'यह भजन ऑनलाइन सुनें:', getApp: 'ऐप डाउनलोड करें:',
  });
  assert.equal(content.title, 'Jambh Bhakti');
  assert.ok(content.message.includes(`यह भजन ऑनलाइन सुनें:\n${MUSIC_WEB_URL}`));
  assert.ok(content.message.includes(`ऐप डाउनलोड करें:\n${APP_PLAY_STORE_URL}`));
  assert.equal(content.message.includes('undefined'), false);
});

test('song sharing never includes signed audio URLs or local file paths', () => {
  const content = createBhajanShareContent({
    title: 'Bhajan', artist: 'Singer', uri: 'https://api.example.com/stream.php?token=secret',
    streamUrl: 'https://api.example.com/stream.php?token=another', localUri: 'file:///private/music.mp3',
  }, labels);
  assert.equal(/stream\.php|token=|file:\/\/|private/.test(content.message), false);
});

test('entity shares use the HTTPS website URL and Play Store fallback', () => {
  const content = createEntityShareContent(
    { title: 'Album', artist: 'Singer', url: 'https://music.jambhbhakti.com/album/7' },
    { listenOnline: 'Find online:', openInApp: 'Listen on Jambh Bhakti:', getApp: 'Get app:' },
  );
  assert.ok(content.message.includes('Listen on Jambh Bhakti:\nhttps://music.jambhbhakti.com/open?path=%2Falbum%2F7'));
  assert.ok(content.message.includes(APP_PLAY_STORE_URL));
  assert.equal(content.message.includes('jambhbhakti://'), false);
});

test('Android URL shares include the URL in the message once', () => {
  assert.deepEqual(buildNativeShareContent({ url: MUSIC_WEB_URL, title: 'Bhajan' }, 'android'), {
    message: MUSIC_WEB_URL, title: 'Bhajan',
  });
  const message = `Listen here: ${MUSIC_WEB_URL}`;
  assert.equal(buildNativeShareContent({ message, url: MUSIC_WEB_URL }, 'android').message, message);
});

test('iOS keeps its URL attachment while bhajan messages retain both links on either platform', () => {
  assert.deepEqual(buildNativeShareContent({ message: 'Bhajan', url: MUSIC_WEB_URL }, 'ios'), {
    message: 'Bhajan', url: MUSIC_WEB_URL,
  });
  const content = createBhajanShareContent({ title: 'Bhajan', artist: 'Singer' }, labels);
  for (const platform of ['ios', 'android']) {
    const shared = buildNativeShareContent(content, platform);
    assert.ok(shared.message.includes('https://music.jambhbhakti.com/open?path=%2Fsearch%3Fq%3DBhajan'));
    assert.ok(shared.message.includes(APP_PLAY_STORE_URL));
  }
});
