import { describe, expect, it } from 'vitest';
import { cveDe } from '../../api/cve';

describe('CVE del PDF firmado', () => {
  it('lo saca de los metadatos y no lo confunde con la referencia', () => {
    const meta = '/Subject(BOE-J-2026-0123456789abcdef0123456789abcdef01234567)/Author(Tribunales) referencia BOE-J-2026-900001';
    expect(cveDe(meta)).toBe('BOE-J-2026-0123456789abcdef0123456789abcdef01234567');
    expect(cveDe('Solo la referencia BOE-J-2026-900001')).toBeNull();
  });
});
