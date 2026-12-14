import test from 'node:test';
import assert from 'node:assert/strict';
import { createScrollLock } from './scrollLock';

function fakeTarget(initial = '') {
  return { style: { overflow: initial } };
}

test('scroll lock hides overflow and restores the previous value', () => {
  const target = fakeTarget('');
  const lock = createScrollLock(() => target);
  const release = lock.acquire();
  assert.equal(target.style.overflow, 'hidden');
  assert.equal(lock.count, 1);
  release();
  assert.equal(target.style.overflow, '');
  assert.equal(lock.count, 0);
});

test('nested locks restore only after the last release, in any order', () => {
  const target = fakeTarget('auto');
  const lock = createScrollLock(() => target);
  const releaseA = lock.acquire();
  const releaseB = lock.acquire();
  assert.equal(target.style.overflow, 'hidden');
  // Release the first holder first (the order that used to restore a stale
  // 'hidden' captured by the second dialog).
  releaseA();
  assert.equal(target.style.overflow, 'hidden');
  releaseB();
  assert.equal(target.style.overflow, 'auto');
});

test('release is idempotent and cannot drive the count negative', () => {
  const target = fakeTarget('');
  const lock = createScrollLock(() => target);
  const release = lock.acquire();
  release();
  release();
  release();
  assert.equal(lock.count, 0);
  assert.equal(target.style.overflow, '');
  // A later acquire still works after double-release.
  const release2 = lock.acquire();
  assert.equal(target.style.overflow, 'hidden');
  release2();
  assert.equal(target.style.overflow, '');
});

test('re-acquire after full release captures the then-current value', () => {
  const target = fakeTarget('');
  const lock = createScrollLock(() => target);
  lock.acquire()();
  target.style.overflow = 'scroll';
  const release = lock.acquire();
  assert.equal(target.style.overflow, 'hidden');
  release();
  assert.equal(target.style.overflow, 'scroll');
});
