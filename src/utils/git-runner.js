const { execFileSync } = require("child_process");

class GitCommandError extends Error {
  constructor(message, details = {}) {
    super(message);
    this.name = "GitCommandError";
    this.args = details.args || [];
    this.cwd = details.cwd;
    this.status = details.status;
    this.stdout = details.stdout || "";
    this.stderr = details.stderr || "";
    this.cause = details.cause;
  }
}

class GitRunner {
  constructor({ cwd = process.cwd() } = {}) {
    this.cwd = cwd;
  }

  run(args, options = {}) {
    const cwd = options.cwd || this.cwd;

    try {
      return execFileSync("git", args, {
        cwd,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      }).trim();
    } catch (error) {
      const stderr = error.stderr ? error.stderr.toString().trim() : "";
      const stdout = error.stdout ? error.stdout.toString().trim() : "";
      const message = stderr || error.message;

      throw new GitCommandError(message, {
        args,
        cwd,
        status: error.status,
        stdout,
        stderr,
        cause: error,
      });
    }
  }
}

module.exports = {
  GitCommandError,
  GitRunner,
};
