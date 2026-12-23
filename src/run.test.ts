import { describe, expect, it } from 'vitest';
import { run } from './run';

describe('run', () => {
  it('returns the previous semver tag for a final tag', async () => {
    const result = await run({
      versionSpec: 'semver',
      currentTag: 'v2.0.0',
      tags: ['v2.0.0', 'v2.0.0-rc.1', 'v1.9.0'],
    });

    expect(result).toEqual({ previousTag: 'v1.9.0', preRelease: false });
  });

  it('returns the previous semver prerelease for a prerelease tag', async () => {
    const result = await run({
      versionSpec: 'semver',
      currentTag: 'v2.0.0-rc.2',
      tags: ['v2.0.0', 'v2.0.0-rc.2', 'v2.0.0-rc.1', 'v1.9.0'],
    });

    expect(result).toEqual({ previousTag: 'v2.0.0-rc.1', preRelease: true });
  });

  it('detects a pep440 prerelease tag', async () => {
    const result = await run({
      versionSpec: 'pep440',
      currentTag: 'v8.0.0a6',
      tags: ['v8.0.0a6', 'v8.0.0a5', 'v7.9.0'],
    });

    expect(result).toEqual({ previousTag: 'v8.0.0a5', preRelease: true });
  });

  it('skips pep440 prereleases when the current tag is final', async () => {
    const result = await run({
      versionSpec: 'pep440',
      currentTag: 'v8.0.0',
      tags: ['v8.0.0a6', 'v8.0.0a5', 'v7.9.0'],
    });

    expect(result).toEqual({ previousTag: 'v7.9.0', preRelease: false });
  });

  it('stops reading tags at the first match', async () => {
    let consumed = 0;
    async function* tags(): AsyncGenerator<string> {
      for (const tag of ['v2.0.0', 'v1.9.0', 'v1.0.0']) {
        consumed++;
        yield tag;
      }
    }

    const result = await run({ versionSpec: 'semver', currentTag: 'v2.0.0', tags: tags() });

    expect(result.previousTag).toBe('v1.9.0');
    expect(consumed).toBe(2);
  });

  it('rejects when no previous tag exists', async () => {
    await expect(
      run({ versionSpec: 'semver', currentTag: 'v1.0.0', tags: ['v1.0.0'] }),
    ).rejects.toThrow('No previous tag found');
  });

  it('rejects an invalid current tag', async () => {
    await expect(
      run({ versionSpec: 'semver', currentTag: 'not-a-version', tags: [] }),
    ).rejects.toThrow('Invalid semver tag: not-a-version');
    await expect(
      run({ versionSpec: 'pep440', currentTag: 'not-a-version', tags: [] }),
    ).rejects.toThrow('Invalid pep440 version: not-a-version');
  });
});
