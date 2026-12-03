# 项目工程交接

状态核对：2026-11-27（日本时间）。本次只交接，不发布、不创建时段、不修改数据库。

## 项目边界

- 招募应用源码：`/Users/heisei/Library/CloudStorage/OneDrive-KyushuUniversity/eye_後/eye-study-recruitment`。这是眼动项目目录下的子项目，保留独立 Git 历史。重要源码有未提交修改和未跟踪文件，交接时保留整个目录，不要只克隆线上仓库或重置工作树。父仓库未纳入该子项目。
- 原眼动工具和演示仓库：`/Users/heisei/Library/CloudStorage/OneDrive-KyushuUniversity/eye_後`。另有用户改动；先读该仓库 AGENTS.md，别把招募代码、联系方式或数据库凭据混入原仓库。早前只读检查：演示 QA 浏览器 42/48 通过，6 失败（预载图片、章节进度、覆盖率图标、第四页两项和第六页布局）；静态检查与 build:check 当时通过，摄像头未实测。此项与招募独立，后续另立任务。

## 已定需求

- 面向在日本就读的学生。默认日文，支持中英切换；地点 7 号楼 2 楼 Media Studio，约 10 分钟，不用准备，可用中日英；页面日期时间统一 JST。
- 学生端只有一种流程：点月历上的开放日期，选具体时段，填邮箱及选填备注，提交后显示已确认。不再显示意向登记模式。研究者手动联系，首版不自动发邮件。
- 最新排期：每天 10:00–12:00、14:00–17:00 JST，每半小时一档。开始时间为 10:00、10:30、11:00、11:30，以及 14:00、14:30、15:00、15:30、16:00、16:30；12:00 和 17:00 不是开始时间。用户尚未指定开放到哪天、每档人数；建议每档 1 人，从今天仍未过期的档开始，确认开放日期范围后批量建立，不凭空开放无限日历。

## 实际状态与关键入口

| 层 | 当前状态 |
|---|---|
| 本地学生端 | `index.html`、`src/student.js`、`src/style.css`，已有单一预约表单、Flatpickr 月历和备注；最新版尚未发 GitHub Pages |
| GitHub Pages | [报名页](https://eye-study-recruitment.heisei.space/) / [研究者后台](https://eye-study-recruitment.heisei.space/researcher.html) / [公开静态产物仓库](https://github.com/Pcerony/eye-study-recruitment)。本次直接抓取线上 HTML 仍看见 `id="interest"`，旧版双模式仍在线 |
| Convex 生产 | `resolute-wolf-425.convex.cloud`；11 月 27 日已部署可选 `note` 后端，`recruitment:availability` 本次返回 `[]`（没有可预约名额） |
| Convex 开发 | `quiet-yak-901.convex.cloud`，只放虚构测试数据。旧私有 ChatGPT Sites 测试版不是正式入口，不要在那里发布正式版 |
| 后台与认证 | `researcher.html`、`src/researcher.js`；生产 OAuth 已配置，同一个 `Pcerony` 曾成功登录并加载后台；备注显示已写进本地前端，尚未随 Pages 更新 |

## 工程约定

- Convex 表：`slots`（startsAt、capacity、remaining、open），`bookings`（slotId、email、可选 note），另保留 `interests` 旧记录及 rateLimits。不要擅自删除或迁移既有意向。
- `convex/recruitment.ts`：公开 availability 只返回时段和余量；reserve 在同一事务检查并扣位，重复邮箱/时段不多占，取消释放名额。后台接口需校验身份；`convex/auth.ts`、`users.ts` 和 `auth.config.ts` 共同处理 GitHub 登录，按稳定 GitHub ID 130678515 限制账号。不要把 OAuth 密钥、环境文件、邮箱或备注提交到 GitHub，不把生产资料传到开发库。
- `src/schedule.js`：日本日期和时间解析；数据库时间戳用 UTC，界面按 JST。公开发布只上传 `dist/` 静态文件，勿把源码目录直接交给发布脚本。

## 接手顺序

1. 在上述独立源码目录运行 `git status --short`、`npm ci`、`npm test`。本次 7/7 通过（双抢、重试、取消、权限、备注、时区等）；上一轮手机浏览器使用模拟数据走通选第二天、选时段、填备注和显示确认，但还不是生产预约验收。
2. 根据排期补上批量开放能力，或先用正式研究者后台录入已确定的档。生产查询只读命令：`npx --no-install convex run --prod recruitment:availability '{}'`。批量录入需幂等：已有档不覆盖，跳过已过去的开始时间，保留已订名额。若以后开展常态招募，再支持批量停开和日期例外，不由自动化无限开放。
3. 构建生产前端：`VITE_CONVEX_URL=https://resolute-wolf-425.convex.cloud npm run build`（不要让本地 .env.local 的开发地址进入产物）。用 `node ~/.codex/skills/publish-github-pages/scripts/publish-page.mjs update dist eye-study-recruitment` 做预览，再按仓库规则获用户确认后追加 `--apply`。若改动后端，用 Convex CLI 明确确认目标是生产部署再部署。
4. 等 Pages 构建完成，从正式域名核对没有旧模式、备注可见、JST 月历只开放有余位日期、点击日期后能选到实际半小时档；不要仅检查本地或 GPT 预览。用经用户认可的试约完成正式端到端：预约确认、后台可见备注、另一个会话余量更新，最后取消试约并确认名额恢复。未完成这些不得宣称真实预约已验收。
5. 清理旧测试入口前先确认无保留需求。上线前由项目负责人确认学校认可的数据存储区域和联系方式处理、保留期限以及对外招募说明；不要把技术上线当作机构批准。

历史需求文档 `recruitment-design.md` 和 `development-setup.md` 部分内容已过时：双入口和独立 OIDC 客户端不再是当前方案，以本交接为准。
