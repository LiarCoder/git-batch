const assert = require("node:assert/strict");
const test = require("node:test");
const { BranchService } = require("../src/features/branch-service");

test("BranchService marks current and protected branches as disabled and sorts groups", () => {
  const service = new BranchService({
    getCurrentBranch: () => "feature/current",
    listBranchRefs: () => [
      createBranch("local", "old", 1000),
      createBranch("remote", "main", 3000, "origin"),
      createBranch("local", "main", 2000),
      createBranch("remote", "feature/upstream", 4000, "upstream"),
      createBranch("local", "feature/current", 5000),
      createBranch("remote", "feature/origin", 6000, "origin"),
    ],
  });

  assert.deepEqual(
    service.listBranches({ remote: true }).map((branch) => ({
      displayName: branch.displayName,
      disabled: branch.disabled,
      reason: branch.disabledReason,
    })),
    [
      {
        displayName: "feature/current",
        disabled: true,
        reason: "当前分支不可删除",
      },
      {
        displayName: "main",
        disabled: true,
        reason: "保护分支不可删除",
      },
      {
        displayName: "old",
        disabled: false,
        reason: null,
      },
      {
        displayName: "origin/feature/origin",
        disabled: false,
        reason: null,
      },
      {
        displayName: "origin/main",
        disabled: true,
        reason: "保护分支不可删除",
      },
      {
        displayName: "upstream/feature/upstream",
        disabled: false,
        reason: null,
      },
    ]
  );
});

test("BranchService deletes local and remote branches and reports failures", () => {
  const calls = [];
  const commands = [];
  const service = new BranchService({
    deleteLocalBranches: (branchNames, options) => calls.push(["local", branchNames, options]),
    deleteRemoteBranches: (remote, branchNames) => calls.push(["remote", remote, branchNames]),
  });
  const disabledBranch = {
    ...createBranch("local", "main", 1000),
    disabled: true,
    disabledReason: "保护分支不可删除",
  };

  const results = service.deleteBranches(
    [
      createBranch("local", "feature/a", 1000),
      createBranch("local", "feature/c", 1000),
      createBranch("remote", "feature/b", 1000),
      createBranch("remote", "feature/d", 1000),
      createBranch("remote", "feature/e", 1000, "upstream"),
      disabledBranch,
    ],
    {
      force: true,
      onCommand: ({ command }) => commands.push(command),
    }
  );

  assert.deepEqual(calls, [
    ["local", ["feature/a", "feature/c"], { force: true }],
    ["remote", "origin", ["feature/b", "feature/d"]],
    ["remote", "upstream", ["feature/e"]],
  ]);
  assert.deepEqual(commands, [
    "git branch -D feature/a feature/c",
    "git push origin --delete feature/b feature/d",
    "git push upstream --delete feature/e",
  ]);
  assert.equal(results.success.length, 5);
  assert.deepEqual(results.failed, [
    {
      branch: disabledBranch,
      reason: "保护分支不可删除",
    },
  ]);
});

function createBranch(scope, shortName, timestamp, remote = scope === "remote" ? "origin" : null) {
  return {
    scope,
    remote,
    shortName,
    displayName: remote ? `${remote}/${shortName}` : shortName,
    refName: remote ? `refs/remotes/${remote}/${shortName}` : `refs/heads/${shortName}`,
    commit: {
      hash: "abc1234",
      message: "feat: test",
      date: "2023-11-14-22:13:20",
      author: "liaw",
      timestamp,
      fullHash: "abc1234abc1234",
    },
  };
}
