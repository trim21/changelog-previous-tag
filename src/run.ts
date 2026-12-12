import * as semver from 'semver';
import * as pep440 from '@renovatebot/pep440';

export type VersionSpec = 'semver' | 'pep440';

export interface RunOptions {
  versionSpec: VersionSpec;
  currentTag: string;
  tags: Iterable<string> | AsyncIterable<string>;
}

export interface RunOutputs {
  previousTag: string;
  preRelease: boolean;
}

function isPrerelease(tag: string, versionSpec: VersionSpec): boolean {
  if (versionSpec === 'pep440') {
    return pep440.explain(tag)?.is_prerelease ?? false;
  }

  return (semver.parse(tag.replace(/^v/, ''))?.prerelease.length ?? 0) > 0;
}

function isValidTag(tag: string, versionSpec: VersionSpec): boolean {
  if (versionSpec === 'pep440') {
    return pep440.valid(tag) !== null;
  }

  return semver.parse(tag.replace(/^v/, '')) !== null;
}

export async function run({ versionSpec, currentTag, tags }: RunOptions): Promise<RunOutputs> {
  if (!isValidTag(currentTag, versionSpec)) {
    throw new Error(
      versionSpec === 'pep440'
        ? `Invalid pep440 version: ${currentTag}`
        : `Invalid semver tag: ${currentTag}`,
    );
  }

  const preRelease = isPrerelease(currentTag, versionSpec);
  const currentSemver =
    versionSpec === 'pep440' ? null : semver.parse(currentTag.replace(/^v/, ''));

  for await (const name of tags) {
    if (versionSpec === 'pep440') {
      if (!pep440.valid(name)) continue;
      if (pep440.gte(name, currentTag)) continue;
      if (!preRelease && (pep440.explain(name)?.is_prerelease ?? false)) continue;
    } else {
      const tagVersion = semver.parse(name.replace(/^v/, ''));
      if (!tagVersion) continue;
      if (semver.gte(tagVersion, currentSemver!)) continue;
      if (!preRelease && tagVersion.prerelease.length > 0) continue;
    }

    return { previousTag: name, preRelease };
  }

  throw new Error('No previous tag found');
}
