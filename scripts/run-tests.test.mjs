import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { collectTests, discoverTests } from './run-tests.mjs';

test('server-side discovery includes release verification tests in scripts', async () => {
  const { serverTests } = await discoverTests();
  assert.ok(serverTests.includes(path.join('scripts', 'release', 'verify-db-rollback-compatibility.test.ts')));
});

test('discovery selects nested ESM tests without running helpers or built copies', async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), 'chatmux-test-discovery-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const suite = path.join(root, 'suite');
  const build = path.join(suite, 'dist');
  await mkdir(build, { recursive: true });
  const testFile = path.join(suite, 'runtime.test.mjs');
  const specFile = path.join(suite, 'runtime.spec.mjs');
  for (const file of [testFile, specFile, path.join(suite, 'helper.mjs'), path.join(build, 'runtime.test.mjs')]) {
    await writeFile(file, '');
  }

  assert.deepEqual(await collectTests(root), [specFile, testFile]);
});
