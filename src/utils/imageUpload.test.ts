import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeScaledDimensions,
  isValidImageSource,
  MAX_PRODUCT_IMAGES,
  MAX_RAW_IMAGE_BYTES,
  sanitizeImageUrl,
  sanitizeProductImages,
  validateImageFileMeta,
} from './imageUpload.ts';

test('validateImageFileMeta accepts valid image files and rejects invalid or oversized files', () => {
  assert.equal(validateImageFileMeta({ type: 'image/jpeg', size: 1024 * 500, name: 'shoe.jpg' }), null);
  assert.equal(validateImageFileMeta({ type: 'image/png', size: 1024 * 200, name: 'watch.png' }), null);
  assert.equal(validateImageFileMeta({ type: '', size: 1024 * 50, name: 'photo.webp' }), null);

  assert.ok(validateImageFileMeta({ type: 'application/pdf', size: 5000, name: 'manual.pdf' }));
  assert.ok(validateImageFileMeta({ type: 'image/jpeg', size: 0, name: 'empty.jpg' }));
  assert.ok(
    validateImageFileMeta({ type: 'image/jpeg', size: MAX_RAW_IMAGE_BYTES + 1, name: 'huge.jpg' })
  );
});

test('isValidImageSource and sanitizeImageUrl preserve uploaded data URLs and HTTPS links while rejecting unsafe schemes', () => {
  const sampleDataUrl = 'data:image/jpeg;base64,' + 'A'.repeat(2000);
  assert.equal(isValidImageSource(sampleDataUrl), true);
  assert.equal(sanitizeImageUrl(sampleDataUrl), sampleDataUrl);

  assert.equal(isValidImageSource('https://cdn.example.com/product.jpg'), true);
  assert.equal(isValidImageSource('/src/assets/images/sample.jpg'), true);
  assert.equal(isValidImageSource('javascript:alert(1)'), false);
  assert.equal(sanitizeImageUrl('javascript:alert(1)'), '');
});

test('sanitizeProductImages deduplicates and caps product gallery at MAX_PRODUCT_IMAGES', () => {
  const list = sanitizeProductImages(
    [
      'https://cdn.example.com/1.jpg',
      'https://cdn.example.com/2.jpg',
      'https://cdn.example.com/1.jpg',
      'https://cdn.example.com/3.jpg',
      'https://cdn.example.com/4.jpg',
      'https://cdn.example.com/5.jpg',
    ],
    'https://cdn.example.com/fallback.jpg'
  );
  assert.equal(list.length, MAX_PRODUCT_IMAGES);
  assert.deepEqual(list, [
    'https://cdn.example.com/1.jpg',
    'https://cdn.example.com/2.jpg',
    'https://cdn.example.com/3.jpg',
    'https://cdn.example.com/4.jpg',
  ]);
});

test('computeScaledDimensions preserves aspect ratio within maxDimension', () => {
  assert.deepEqual(computeScaledDimensions(1800, 1200, 900), { width: 900, height: 600 });
  assert.deepEqual(computeScaledDimensions(600, 1800, 900), { width: 300, height: 900 });
  assert.deepEqual(computeScaledDimensions(640, 480, 900), { width: 640, height: 480 });
});
