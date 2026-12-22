import * as core from '@actions/core';
import * as github from '@actions/github';
import { run, VersionSpec } from './run';

function removePrefix(str: string, prefix: string): string {
  return str.startsWith(prefix) ? str.slice(prefix.length) : str;
}

async function main(): Promise<void> {
  const versionSpecInput = core.getInput('version-spec') || 'semver';
  const token = core.getInput('token') || process.env.GITHUB_TOKEN || '';
  if (!token) {
    core.setFailed('token input or GITHUB_TOKEN is required');
    return;
  }

  if (versionSpecInput !== 'pep440' && versionSpecInput !== 'semver') {
    core.setFailed("invalid version-spec, must be 'pep440' or 'semver'");
    return;
  }
  const versionSpec: VersionSpec = versionSpecInput;

  const currentTag = removePrefix(github.context.ref, 'refs/tags/');
  if (!currentTag) {
    core.setFailed('Could not determine current tag from GITHUB_REF');
    return;
  }

  const octokit = github.getOctokit(token);
  const { owner, repo } = github.context.repo;

  async function* listTagNames(): AsyncGenerator<string> {
    for await (const { data: tags } of octokit.paginate.iterator(octokit.rest.repos.listTags, {
      owner,
      repo,
      per_page: 100,
    })) {
      for (const tag of tags) {
        yield tag.name;
      }
    }
  }

  const { previousTag, preRelease } = await run({ versionSpec, currentTag, tags: listTagNames() });

  core.info(`previousTag=${previousTag}`);
  core.setOutput('previousTag', previousTag);
  core.exportVariable('previousTag', previousTag);

  if (preRelease) {
    core.exportVariable('preRelease', 'true');
    core.setOutput('preRelease', 'true');
  }
}

main().catch((err: Error) => {
  core.setFailed(err.message || String(err));
  process.exit(1);
});
