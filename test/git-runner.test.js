const assert = require("node:assert/strict");
const test = require("node:test");
const { GitCommandError, GitRunner } = require("../src/utils/git-runner");

test("GitRunner wraps git command failures with command context", () => {
  const runner = new GitRunner({ cwd: process.cwd() });

  assert.throws(
    () => runner.run(["not-a-real-git-command"]),
    (error) =>
      error instanceof GitCommandError &&
      error.cwd === process.cwd() &&
      error.args.join(" ") === "not-a-real-git-command" &&
      Boolean(error.message)
  );
});
