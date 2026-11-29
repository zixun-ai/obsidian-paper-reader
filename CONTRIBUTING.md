# Contributing to Paper Reader

Thanks for your interest. Bug reports, small fixes, and documentation improvements are welcome.

## Before you start

- For bugs, open an issue with steps to reproduce.
- For larger changes or new features, open an issue first so we can agree on the approach.
- Never commit API keys, personal documents, or copyrighted papers. Use synthetic fixtures.

## Development

Use Node.js 24 and npm.

```sh
npm ci
npx playwright install chromium
npm run dev      # watch build
npm run check    # unit tests, production build, and Chromium integration tests
```

To try your build, copy `main.js`, `manifest.json`, and `styles.css` into `<vault>/.obsidian/plugins/paper-reader/` and reload Obsidian.

## Pull requests

- Keep each pull request focused on one change.
- Add or update tests for behaviour you change.
- Make sure `npm run check` passes locally. GitHub Actions runs the checks on every pull request.
- Describe what changed and how you tested it.

## 中文

欢迎提交 Bug 反馈和小改动。较大的功能请先开 Issue 讨论。提交前请确保本地检查通过，并且不要提交 API Key 或真实个人资料。
