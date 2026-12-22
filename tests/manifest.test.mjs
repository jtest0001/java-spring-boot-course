import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('the manifest launch URL and icons resolve inside the Pages project', async () => {
  const file = new URL('../public/manifest.webmanifest', import.meta.url);
  const manifest = JSON.parse(await readFile(file, 'utf8'));
  const base = new URL('https://jtest0001.github.io/java-spring-boot-course/');
  const publishedManifest = new URL('manifest.webmanifest', base);

  assert.equal(new URL(manifest.start_url, publishedManifest).href, base.href);
  for (const icon of manifest.icons) {
    const url = new URL(icon.src, publishedManifest);
    assert.equal(url.href, new URL(url.pathname.split('/').at(-1), base).href);
    assert.ok((await readFile(new URL(icon.src, file))).length > 0);
  }
});
