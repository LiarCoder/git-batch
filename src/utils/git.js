const { GitRunner } = require("./git-runner");

const LOG_FIELD_SEPARATOR = "\x1f";
const REF_FIELD_SEPARATOR = "\t";
const DATE_FORMAT = "%Y-%m-%d-%H:%M:%S";

/**
 * Git 操作工具类
 * 只封装项目中需要用到的 Git 原子操作，不包含业务策略。
 */
class Git {
  constructor(repoPath = process.cwd(), runner = new GitRunner({ cwd: repoPath })) {
    this.repoPath = repoPath;
    this.runner = runner;
  }

  _execGitCommand(args, options = {}) {
    try {
      return this.runner.run(args, { cwd: this.repoPath });
    } catch (error) {
      if (options.throwOnError !== false) {
        throw error;
      }
      return null;
    }
  }

  isRepository() {
    return this._execGitCommand(["rev-parse", "--git-dir"], { throwOnError: false }) !== null;
  }

  isValidRepository() {
    return this.isRepository();
  }

  getCurrentBranch() {
    return this._execGitCommand(["branch", "--show-current"], { throwOnError: false });
  }

  listLocalBranches() {
    return this._listBranchRefs(["refs/heads"]);
  }

  listRemoteBranches() {
    return this._listBranchRefs(["refs/remotes"]);
  }

  listBranchRefs({ local = true, remote = false } = {}) {
    const refs = [];

    if (local) {
      refs.push(...this.listLocalBranches());
    }

    if (remote) {
      refs.push(...this.listRemoteBranches());
    }

    return refs;
  }

  getCommitInfo(refName) {
    const format = ["%H", "%h", "%ct", `%cd`, "%an", "%s"].join("%x1f");
    const output = this._execGitCommand(
      ["log", refName, "-1", `--pretty=format:${format}`, `--date=format:${DATE_FORMAT}`],
      { throwOnError: false }
    );

    if (!output) return null;

    const [fullHash, hash, timestamp, date, author, ...messageParts] =
      output.split(LOG_FIELD_SEPARATOR);

    return {
      hash: hash || "",
      message: messageParts.join(LOG_FIELD_SEPARATOR),
      date: date || "",
      author: author || "",
      timestamp: Number(timestamp) * 1000 || 0,
      fullHash: fullHash || "",
    };
  }

  deleteLocalBranch(branchName, options = {}) {
    return this.deleteLocalBranches([branchName], options);
  }

  deleteLocalBranches(branchNames, { force = false } = {}) {
    const flag = force ? "-D" : "-d";
    return this._execGitCommand(["branch", flag, ...branchNames]);
  }

  deleteRemoteBranch(remote, branchName) {
    return this.deleteRemoteBranches(remote, [branchName]);
  }

  deleteRemoteBranches(remote, branchNames) {
    return this._execGitCommand(["push", remote, "--delete", ...branchNames]);
  }

  getStatus() {
    const status = this._execGitCommand(["status", "--porcelain"], { throwOnError: false }) || "";
    const currentBranch = this.getCurrentBranch();

    return {
      currentBranch,
      hasChanges: status.length > 0,
      changes: status.split("\n").filter((line) => line.trim()),
    };
  }

  _listBranchRefs(refPrefixes) {
    const format = [
      "%(refname)",
      "%(refname:short)",
      "%(objectname)",
      "%(objectname:short)",
      "%(committerdate:unix)",
      `%(committerdate:format:${DATE_FORMAT})`,
      "%(authorname)",
      "%(subject)",
    ].join("%09");

    const output = this._execGitCommand(["for-each-ref", ...refPrefixes, `--format=${format}`]);

    if (!output) {
      return [];
    }

    return output
      .split("\n")
      .map((line) => this._parseBranchRef(line))
      .filter(Boolean);
  }

  _parseBranchRef(line) {
    const [refName, refShortName, fullHash, hash, timestamp, date, author, ...messageParts] =
      line.split(REF_FIELD_SEPARATOR);

    if (refName.startsWith("refs/heads/")) {
      const shortName = refName.replace("refs/heads/", "");

      return {
        scope: "local",
        remote: null,
        shortName,
        displayName: shortName,
        refName,
        refShortName,
        commit: this._createCommitInfo({ fullHash, hash, timestamp, date, author, messageParts }),
      };
    }

    if (refName.startsWith("refs/remotes/")) {
      const remoteRef = refName.replace("refs/remotes/", "");
      const [remote, ...shortNameParts] = remoteRef.split("/");
      const shortName = shortNameParts.join("/");

      if (!remote || !shortName || shortName === "HEAD") {
        return null;
      }

      return {
        scope: "remote",
        remote,
        shortName,
        displayName: `${remote}/${shortName}`,
        refName,
        refShortName,
        commit: this._createCommitInfo({ fullHash, hash, timestamp, date, author, messageParts }),
      };
    }

    return null;
  }

  _createCommitInfo({ fullHash, hash, timestamp, date, author, messageParts }) {
    return {
      hash: hash || "",
      message: messageParts.join(REF_FIELD_SEPARATOR),
      date: date || "",
      author: author || "",
      timestamp: Number(timestamp) * 1000 || 0,
      fullHash: fullHash || "",
    };
  }
}

module.exports = Git;
