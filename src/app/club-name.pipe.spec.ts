import { describe, expect, it } from 'vitest';
import { ClubNamePipe } from './club-name.pipe';

describe('ClubNamePipe', () => {
  const pipe = new ClubNamePipe();

  it('returns an empty label for missing and whitespace-only names', () => {
    expect(pipe.transform()).toBe('');
    expect(pipe.transform(null)).toBe('');
    expect(pipe.transform('  \t ')).toBe('');
  });

  it('normalizes Unicode accents and repeated whitespace', () => {
    expect(pipe.transform('  E\u0301lan   de Tournai ')).toBe('Élan de Tournai');
  });

  it('title-cases uppercase names while preserving known club initials', () => {
    expect(pipe.transform('RC PÉRUWELZ')).toBe('RC Péruwelz');
    expect(pipe.transform('ACRHO TOURNAI')).toBe('ACRHO Tournai');
  });

  it('preserves mixed-case names and standalone acronyms', () => {
    expect(pipe.transform('Team RunX')).toBe('Team RunX');
    expect(pipe.transform('JCP')).toBe('JCP');
  });
});
