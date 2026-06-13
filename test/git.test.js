const assert = require("node:assert/strict");
const test = require("node:test");
const Git = require("../src/utils/git");

class FakeRunner {
  constructor(handler) {
    this.calls = [];
    this.handler = handler;
  }

  run(args) {
    this.calls.push(args);
    return this.handler(args);
  }
}

test("Git parses local and remote branch refs", () => {
  const runner = new FakeRunner((args) => {
    if (args[0] !== "for-each-ref") return "";

    if (args[1] === "refs/heads") {
      return [
        createRefLine("refs/heads/feature/a", "feature/a", "1111111", "1700000000"),
        createRefLine("refs/heads/main", "main", "2222222", "1800000000"),
      ].join("\n");
    }

    return [
      createRefLine("refs/remotes/origin/HEAD", "origin", "3333333", "1800000000"),
      createRefLine("refs/remotes/origin/feature/a", "origin/feature/a", "4444444", "1600000000"),
      createRefLine("refs/remotes/upstream/main", "upstream/main", "5555555", "1500000000"),
    ].join("\n");
  });
  const git = new Git("repo", runner);

  assert.deepEqual(
    git.listBranchRefs({ local: true, remote: true }).map((branch) => ({
      scope: branch.scope,
      remote: branch.remote,
      shortName: branch.shortName,
      displayName: branch.displayName,
      hash: branch.commit.hash,
      timestamp: branch.commit.timestamp,
    })),
    [
      {
        scope: "local",
        remote: null,
        shortName: "feature/a",
        displayName: "feature/a",
        hash: "1111111",
        timestamp: 1700000000000,
      },
      {
        scope: "local",
        remote: null,
        shortName: "main",
        displayName: "main",
        hash: "2222222",
        timestamp: 1800000000000,
      },
      {
        scope: "remote",
        remote: "origin",
        shortName: "feature/a",
        displayName: "origin/feature/a",
        hash: "4444444",
        timestamp: 1600000000000,
      },
      {
        scope: "remote",
        remote: "upstream",
        shortName: "main",
        displayName: "upstream/main",
        hash: "5555555",
        timestamp: 1500000000000,
      },
    ]
  );
});

test("Git uses argument arrays for delete commands", () => {
  const runner = new FakeRunner(() => "");
  const git = new Git("repo", runner);

  git.deleteLocalBranches(["feature/a", "feature/b"], { force: true });
  git.deleteRemoteBranches("upstream", ["feature/a", "feature/b"]);

  assert.deepEqual(runner.calls, [
    ["branch", "-D", "feature/a", "feature/b"],
    ["push", "upstream", "--delete", "feature/a", "feature/b"],
  ]);
});

test("Git parses commit info with non-printing field separators", () => {
  const runner = new FakeRunner(() =>
    ["full-hash", "abc1234", "1700000000", "2023-11-14-22:13:20", "liaw", "feat: a | b"].join(
      "\x1f"
    )
  );
  const git = new Git("repo", runner);

  assert.deepEqual(git.getCommitInfo("feature/a"), {
    hash: "abc1234",
    fullHash: "full-hash",
    timestamp: 1700000000000,
    date: "2023-11-14-22:13:20",
    author: "liaw",
    message: "feat: a | b",
  });
});

function createRefLine(refName, refShortName, hash, timestamp) {
  return [
    refName,
    refShortName,
    `${hash}${hash}`,
    hash,
    timestamp,
    "2023-11-14-22:13:20",
    "liaw",
    "feat: test",
  ].join("\t");
}
