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

    const deleteGroups = createDeleteGroups();

    for (const branch of branches) {
      if (branch.disabled) {
        results.failed.push({
          branch,
          reason: branch.disabledReason || "分支不可删除",
        });
        continue;
      }

      if (branch.scope === "local") {
        deleteGroups.local.push(branch);
      } else {
        if (!deleteGroups.remote.has(branch.remote)) {
          deleteGroups.remote.set(branch.remote, []);
        }
        deleteGroups.remote.get(branch.remote).push(branch);
      }
    }

    this._deleteLocalBranches(deleteGroups.local, options, results);
    this._deleteRemoteBranches(deleteGroups.remote, options, results);

    return results;
  }

  _deleteLocalBranches(branches, options, results) {
    if (branches.length === 0) return;

    const branchNames = branches.map((branch) => branch.shortName);
    const force = Boolean(options.force);

    try {
      notifyCommand(options, ["git", "branch", force ? "-D" : "-d", ...branchNames], branches);
      this.git.deleteLocalBranches(branchNames, { force });
      results.success.push(...branches);
    } catch (error) {
      addFailedBranches(results, branches, getErrorReason(error));
    }
  }

  _deleteRemoteBranches(branchesByRemote, options, results) {
    for (const [remote, branches] of branchesByRemote) {
      const branchNames = branches.map((branch) => branch.shortName);

      try {
        notifyCommand(options, ["git", "push", remote, "--delete", ...branchNames], branches);
        this.git.deleteRemoteBranches(remote, branchNames);
        results.success.push(...branches);
      } catch (error) {
        addFailedBranches(results, branches, getErrorReason(error));
      }
    }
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

function createDeleteGroups() {
  return {
    local: [],
    remote: new Map(),
  };
}

function notifyCommand(options, args, branches) {
  if (typeof options.onCommand !== "function") {
    return;
  }

  options.onCommand({
    args,
    command: formatGitCommand(args),
    branches,
  });
}

function formatGitCommand(args) {
  return args.map(formatCommandArg).join(" ");
}

function formatCommandArg(arg) {
  const value = String(arg);

  if (/^[\w./:@%+=,-]+$/.test(value)) {
    return value;
  }

  return `"${value.replace(/(["\\$`])/g, "\\$1")}"`;
}

function addFailedBranches(results, branches, reason) {
  branches.forEach((branch) => {
    results.failed.push({
      branch,
      reason,
    });
  });
}

function getErrorReason(error) {
  return error.stderr || error.message;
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
