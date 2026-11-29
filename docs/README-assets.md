# README 素材与验收

素材来自 macOS 上的真实 Obsidian 1.13.7 和当前工作区构建。包含主界面截图，以及划词高亮、AI 解释、笔记导出回跳三个 GIF。

- 论文由录制脚本生成，为原创合成文档，不含私人论文或真实实验结果。
- AI 解释使用本地 SSE 模拟服务，仅展示界面。没有调用真实服务商，也没有使用真实 API Key。
- 回跳点击经过真实 Obsidian 协议分发器和插件已注册的处理器。脚本把 URI 分发限制在隔离测试库内，避免系统将链接交给用户的日常库；本次录制不验证 macOS 默认协议应用的选择。
- 首次提示按钮、提示持久化、未配置 AI 的翻译与解释、高亮保存、笔记导出与回跳均有脚本断言。细项见 [capture.json](assets/capture.json)。
- README 使用相对图片路径。已核对 Obsidian 1.13.7 商店渲染代码：它会将这些路径转换为仓库 `HEAD` 的 raw 文件地址。素材和 README 推送后才能出现在公开商店。

## 重新录制

要求：macOS 已安装 Obsidian 1.13.7 应用包，Node.js 24，项目依赖已安装，`ffmpeg` 可执行。

```sh
npm run build
node scripts/capture-readme.mjs
```

脚本创建临时 profile 和测试库，只安装当前插件。它不读取个人库或账号设置。录制后关闭它启动的 Obsidian 实例；截图和 GIF 写入 `docs/assets/`。临时文件保留供诊断，可在录制成功后删除脚本创建的 `paper-reader-demo-*` 目录。

发布前应重新录制并核对截图；这些文件只证明对应构建与 macOS 上的演示流程。
