const chalk = require("chalk");

function toBranchChoice(branch, index) {
  return {
    name: `${formatBranchDisplayText(branch, index)}  ${formatCommitInfo(branch.commit)}`,
    value: branch,
    disabled: branch.disabled ? branch.disabledReason : false,
  };
}

function formatBranchDisplayText(branch, index) {
  const branchIndex = (index + 1).toString().padStart(3, "0");
  const branchName = branch.isCurrent
    ? `${chalk.green("*")}${branch.displayName}`
    : ` ${branch.displayName}`;

  if (branch.isCurrent) {
    return `${chalk.green(`l ${branchIndex}`)} ${branchName}`;
  }

  if (branch.scope === "remote") {
    return `${chalk.red(`r ${branchIndex}`)} ${branchName}`;
  }

  return `l ${branchIndex} ${branchName}`;
}

function formatCommitInfo(commitInfo) {
  if (!commitInfo) {
    return chalk.gray("[无提交信息]");
  }

  const { hash, message, date, author } = commitInfo;
  return chalk.gray(`[${hash} - ${message} (${date}) <${author}>]`);
}

function formatBranchIdentity(branch) {
  const scope = branch.scope === "remote" ? "remote" : "local";
  return `${scope} ${branch.displayName}`;
}

module.exports = {
  formatBranchIdentity,
  formatBranchDisplayText,
  formatCommitInfo,
  toBranchChoice,
};
