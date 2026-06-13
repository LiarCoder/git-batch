const DEFAULT_PROTECTED_BRANCHES = ["main", "master"];

class BranchService {
  constructor(git, options = {}) {
    this.git = git;
    this.protectedBranches = new Set(options.protectedBranches || DEFAULT_PROTECTED_BRANCHES);
  }

  listBranches(options = {}) {
    const includeRemote = Boolean(options.remote);
    const includeLocal = true;
    const currentBranch = this.git.getCurrentBranch();

    return this.git
      .listBranchRefs({ local: includeLocal, remote: includeRemote })
      .map((branch) => this._applyBranchState(branch, currentBranch))
      .sort(compareBranches);
  }

  deleteBranches(branches, options = {}) {
    const results = {
      success: [],
      failed: [],
      total: branches.length,
    };

    for (const branch of branches) {
      if (branch.disabled) {
        results.failed.push({
          branch,
          reason: branch.disabledReason || "分支不可删除",
        });
        continue;
      }

      try {
        if (branch.scope === "local") {
          this.git.deleteLocalBranch(branch.shortName, { force: Boolean(options.force) });
        } else {
          this.git.deleteRemoteBranch(branch.remote, branch.shortName);
        }

        results.success.push(branch);
      } catch (error) {
        results.failed.push({
          branch,
          reason: error.stderr || error.message,
        });
      }
    }

    return results;
  }

  _applyBranchState(branch, currentBranch) {
    const isCurrent = branch.scope === "local" && branch.shortName === currentBranch;
    const isProtected = this.protectedBranches.has(branch.shortName);
    const disabledReason = getDisabledReason({ isCurrent, isProtected });

    return {
      ...branch,
      isCurrent,
      isProtected,
      disabled: Boolean(disabledReason),
      disabledReason,
    };
  }
}

function getDisabledReason({ isCurrent, isProtected }) {
  if (isCurrent) {
    return "当前分支不可删除";
  }

  if (isProtected) {
    return "保护分支不可删除";
  }

  return null;
}

function compareBranches(left, right) {
  const scopeOrder = { local: 0, remote: 1 };
  const scopeDiff = scopeOrder[left.scope] - scopeOrder[right.scope];

  if (scopeDiff !== 0) {
    return scopeDiff;
  }

  if (left.scope === "remote" && left.remote !== right.remote) {
    return left.remote.localeCompare(right.remote);
  }

  const timeDiff = (right.commit?.timestamp || 0) - (left.commit?.timestamp || 0);

  if (timeDiff !== 0) {
    return timeDiff;
  }

  return left.displayName.localeCompare(right.displayName);
}

module.exports = {
  BranchService,
  compareBranches,
  DEFAULT_PROTECTED_BRANCHES,
};
