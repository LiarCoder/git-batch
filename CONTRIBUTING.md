# 贡献指南

欢迎为 git-batch 贡献代码！在提交贡献前请阅读本指南。

## 开发流程

1. Fork 主仓库
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交修改 (`git commit -m 'feat: 添加某个功能'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 发起 Pull Request

## 代码规范

- 使用 ESLint 和 Prettier 保持代码风格
- 源码和自建模块文件命名统一使用 kebab-case
- 提交信息遵循 Conventional Commits 规范，描述使用中文，例如 `refactor: 抽离 Git 命令执行工具`
- 新功能或关键重构需包含单元测试
- 文档与代码同步更新

本地提交前建议先执行：

```bash
npm run lint
npm run format:check
npm test
```

项目已接入 Husky、lint-staged 和 commitlint，提交时会自动检查暂存文件和提交信息。

## 问题反馈

请使用 Issues 模板提交问题，需包含：

- 问题描述
- 复现步骤
- 预期行为
- 实际行为
- 环境信息
