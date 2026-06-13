const chalk = require("chalk");
const ora = require("ora");
const { formatBranchIdentity, toBranchChoice } = require("../features/branch-formatter");
const { BranchService } = require("../features/branch-service");
const { confirmAction, promptCheckbox } = require("../utils/interactive");
const Git = require("../utils/git");

module.exports = (program) => {
  program
    .command("branch")
    .description("批量删除分支")
    .option("-r, --remote", "包含远程分支")
    .option("-l, --local", "仅本地分支")
    .option("-f, --force", "强制删除未合并的本地分支")
    .argument("[repoPath]", "仓库路径", process.cwd())
    .action(async (repoPath, options) => {
      const git = new Git(repoPath);
      const branchService = new BranchService(git);
      const spinner = ora("正在获取分支信息...").start();

      try {
        // 验证是否为有效的 Git 仓库
        if (!git.isRepository()) {
          spinner.fail("错误：指定路径不是有效的 Git 仓库");
          return;
        }

        const branches = branchService.listBranches(options);
        spinner.stop();

        if (branches.length === 0) {
          console.log(chalk.yellow("没有找到可删除的分支"));
          return;
        }

        const branchChoices = branches.map(toBranchChoice);

        const selected = await promptCheckbox("请选择要删除的分支:", branchChoices);
        if (selected.length === 0) return;

        const confirm = await confirmAction(
          `即将删除以下分支：\n${selected.map((b) => `  • ${formatBranchIdentity(b)}`).join("\n")}`
        );

        if (confirm) {
          await deleteBranchesWithService(branchService, selected, {
            force: options.force,
          });
        }
      } catch (error) {
        spinner.fail("操作失败");
        console.error(chalk.red(`错误信息: ${error.message}`));
      }
    });
};

/**
 * 使用分支服务删除分支
 * @param {BranchService} branchService - 分支服务
 * @param {Array} branches - 要删除的分支列表
 * @param {Object} options - 删除选项
 */
async function deleteBranchesWithService(branchService, branches, options) {
  const deleteSpinner = ora("正在删除分支...").start();

  try {
    const results = branchService.deleteBranches(branches, {
      ...options,
      onCommand: ({ command }) => {
        deleteSpinner.stop();
        console.log(chalk.gray(`执行命令：${command}`));
        deleteSpinner.start(`正在执行：${command}`);
      },
    });

    if (results.failed.length > 0) {
      deleteSpinner.warn(
        `删除完成：成功 ${results.success.length} 个，失败 ${results.failed.length} 个`
      );
      console.log(chalk.yellow("删除失败的分支："));
      results.failed.forEach(({ branch, reason }) => {
        console.log(chalk.yellow(`  • ${formatBranchIdentity(branch)} - ${reason}`));
      });
    } else {
      deleteSpinner.succeed(`成功删除 ${results.success.length} 个分支`);
    }
  } catch (error) {
    deleteSpinner.fail("删除过程中发生错误");
    throw error;
  }
}
