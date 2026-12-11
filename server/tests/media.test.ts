// Pure-path helpers only: mock the DB models so the pre-existing Product
// model type errors don't block this suite under ts-jest.
jest.mock('../src/models/Product', () => ({ Product: { find: jest.fn() } }));
jest.mock('../src/models/MediaAsset', () => ({ MediaAsset: {} }));

import {
  assetType, assetUrl, folderFromUrl, normalizeFolder, sanitizeFilename, skuFromFolder,
} from '../src/services/mediaService';

describe('media folder normalization', () => {
  it('normalizes slashes and the mentoos prefix', () => {
    expect(normalizeFolder('oversize/MTS22010')).toBe('oversize/MTS22010');
    expect(normalizeFolder('/oversize\\MTS22010/')).toBe('oversize/MTS22010');
    expect(normalizeFolder('mentoos/oversize/MTS22010')).toBe('oversize/MTS22010');
    expect(normalizeFolder('')).toBe('');
    expect(normalizeFolder(null)).toBe('');
  });

  it('rejects traversal and illegal segments', () => {
    expect(() => normalizeFolder('../evil')).toThrow(/Invalid folder segment/);
    expect(() => normalizeFolder('a/../b')).toThrow(/Invalid folder segment/);
    expect(() => normalizeFolder('a/b c')).toThrow(/Invalid folder segment/);
  });
});

describe('media filenames and urls', () => {
  it('sanitizes filenames to a safe basename', () => {
    expect(sanitizeFilename('1 (1).JPG')).toBe('1-1-.JPG');
    expect(sanitizeFilename('../../etc/passwd.jpg')).toBe('passwd.jpg');
    expect(() => sanitizeFilename('.hidden')).toThrow(/Invalid filename/);
  });

  it('classifies image vs video by extension', () => {
    expect(assetType('01.webp')).toBe('image');
    expect(assetType('photo.JPG')).toBe('image');
    expect(assetType('clip.mp4')).toBe('video');
    expect(() => assetType('notes.txt')).toThrow(/Unsupported media type/);
  });

  it('builds and parses public urls', () => {
    const url = assetUrl('t-shirts/printed/MTS22001', '01.webp');
    expect(url).toBe('/uploads/products/mentoos/t-shirts/printed/MTS22001/01.webp');
    expect(folderFromUrl(url)).toEqual({ folder: 't-shirts/printed/MTS22001', filename: '01.webp' });
    expect(folderFromUrl(assetUrl('', 'root.png'))).toEqual({ folder: '', filename: 'root.png' });
  });

  it('extracts SKU-like last folder segments', () => {
    expect(skuFromFolder('oversize/MTS22010')).toBe('MTS22010');
    expect(skuFromFolder('t-shirts/printed')).toBeUndefined();
    expect(skuFromFolder('')).toBeUndefined();
  });
});
