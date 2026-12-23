# CNDevDaily

欢迎关注我们的社交媒体：

| X (formerly Twitter) | Mastodon | Telegram |
|----------------------|----------|----------|
| [![X (formerly Twitter) Follow](https://img.shields.io/twitter/follow/CNDevDaily?style=social)](https://twitter.com/CNDevDaily) |[![Mastodon Follow](https://img.shields.io/mastodon/follow/269985?style=social)](https://mastodon.social/@CNDevDaily) | [![Static Badge](https://img.shields.io/badge/Follow_%40CNDevDaily-Channel-blue?style=social&logo=telegram&link=https%3A%2F%2Ft.me%2FCNDevDaily)](https://t.me/CNDevDaily) |

每日中文开发者新闻推荐，由 AI 主编基于真实内容选文并撰写推荐语。

## 工作流程

1. **抓取文章** - 从 Lobste.rs 和 HackerNews 各获取 25 篇热门文章
2. **候选筛选** - ① 按社区热度每源保留 Top 5；② 从剩余冷门文章里凭主编 **Joyqi** 的个人品味挑几篇"遗珠"作为备选（不只看热度，专捞被埋没的好文）
3. **内容评估** - 抓取全部候选正文，逐篇基于**真实内容**打分（新颖度 / 实用性 / 深度 / 相关性 / AI 相关度），并行执行。AI 相关度会适度加权，让 AI 方向的内容更容易被选上
4. **主编终选** - 从内容打分 Top 3 中选出一篇今日推荐，并给出选中理由（价值相当时偏向 AI 方向）
5. **撰写推荐语** - 以主编 **Joyqi** 的声音写 120 字以内的推荐语，由独立的 AI 评审扮演目标读者把关文风（套话、AI 句式、论文腔、黑话、长度等），不合格自动重写
6. **发布** - 同一份推荐语同时发布到 Mastodon、Telegram 频道与 X（经 Buffer API，立即发布），三个渠道互不阻塞，任一成功即写入历史

> 相比"多角色讨论"，这套流程去掉了高成本低收益的 AI 角色辩论，把预算花在刀刃上：
> 用社区热度做粗筛（免费），用真实正文做精评（可靠），用"遗珠机制"弥补热度的盲区，把最好的 prompt 留给最终推荐语（决定观感）。

## AI 主编

主编 **Joyqi** 负责最终选文与推荐语撰写，风格真诚沉稳、不说空话套话。
推荐语用分享链接时的平实口吻：就事论事讲清楚"这是什么、它做了什么"，开头每篇各不相同，不喊口号、不写"值得一读"。
文风质量由独立的 AI 评审（flash 级模型）扮演零背景读者把关，所有规则（套话词、AI 句式、论文腔、黑话、长度、Markdown 等）都在评审 prompt 里判断，代码不做文本匹配。
内容打分对 AI 方向（AI 开发、LLM、Agent、AI 工具链等）做适度加权，选文与遗珠挑选都会稍微偏向 AI 内容。

## 使用方法

### 环境变量

```bash
cp .env.example .env
```

编辑 `.env` 填入：

- `OPENAI_API_KEY` - OpenAI API 密钥
- `OPENAI_API_BASE_URL` - API 地址（可选，用于自定义 endpoint）
- `OPENAI_API_MODEL` - 默认模型（打分/选文）
- `OPENAI_API_MODEL_WRITER` - 写作专用模型（推荐语质量优先，可选）
- `OPENAI_API_MODEL_JUDGE` - 评审专用模型（文风把关，可选）
- `MASTODON_INSTANCE` - Mastodon 实例地址
- `MASTODON_ACCESS_TOKEN` - Mastodon 访问令牌
- `TELEGRAM_BOT_TOKEN` - Telegram bot token，从 @BotFather 获取（可选，未配置则跳过 Telegram）
- `TELEGRAM_CHANNEL_ID` - Telegram 频道 `@username` 或 `-100...` 数字 ID，bot 需为频道管理员（可选）
- `BUFFER_API_KEY` - Buffer API key，在 [publish.buffer.com/settings/api](https://publish.buffer.com/settings/api) 创建，会过期（默认 30 天）（可选，未配置则跳过 X）
- `BUFFER_CHANNEL_ID` - X 账号在 Buffer 中的 channel id（可选）

### 本地运行

```bash
pnpm install
pnpm dev  # DRY_RUN 模式，不发布到 Mastodon、Telegram 和 X
```

### 构建

```bash
pnpm build
pnpm start
```

### 测试

```bash
pnpm test
```

### GitHub Actions

配置以下 Secrets：

- `OPENAI_API_KEY`
- `OPENAI_API_BASE_URL`（可选）
- `OPENAI_API_MODEL`（可选）
- `OPENAI_API_MODEL_WRITER`（可选）
- `OPENAI_API_MODEL_JUDGE`（可选）
- `MASTODON_INSTANCE`
- `MASTODON_ACCESS_TOKEN`
- `TELEGRAM_BOT_TOKEN`（可选）
- `TELEGRAM_CHANNEL_ID`（可选）
- `BUFFER_API_KEY`（可选）
- `BUFFER_CHANNEL_ID`（可选）

发布时刻见下一节。

## 发布时间

每天在 **UTC 05:00（北京时间 13:00）** 发布，任何一天只发一条。

- **定时触发**：Cloudflare Worker `cndevdaily-dispatch`（代码在 `worker/`）的 Cron Trigger（`0 5 * * *`）每天 UTC 05:00 调用 GitHub API，触发 workflow 的 `workflow_dispatch`。不使用 GitHub Actions 自带的 `schedule` cron，因为它在高峰时段会延迟数小时。
- **手动运行**：在仓库 Actions 页面选择 **Daily DevNews**，点 **Run workflow**，可用于漏发时补发。
- **每日去重**：启动时如果 `data/history.json` 里已有当天（UTC 日期）的记录，打印"今天已发布，跳过"并正常退出。`DRY_RUN` 时不做这个判断，本地可以重复跑。
- **串行执行**：workflow 的 `concurrency` 保证同一时刻只有一个 run，排队的 run 会看到前一个 run 提交的 history，从而被去重跳过。

> Cloudflare 的 Cron Trigger 通常在一分钟左右内触发，但不是严格的实时保证。如果某天漏发，按上面的方式手动补发；当天已经发过的话，多余的运行会被每日去重跳过。

重新部署 Worker：

```bash
cd worker && pnpm install && cf deploy
```

Worker 需要名为 `GITHUB_TOKEN` 的 secret：一个只授权本仓库、权限为 Actions: read and write 的 fine-grained PAT。首次部署时 Worker 尚不存在，必须用 `cf deploy --secrets-file <文件>` 一并上传（文件内容为 `GITHUB_TOKEN=...`，放在仓库外，用完删除）；之后重新部署会沿用已有的 secret。

## 目录结构

```
cndevdaily/
├── src/                    # 源代码
│   ├── agents/             # AI 主编：editor（打分/终选/遗珠）、writer（推荐语写作+评审）、personas（主编人设）
│   ├── graph/              # LangGraph 工作流
│   │   └── nodes/          # fetch → selectCandidates → evaluate → write → publish
│   ├── services/           # 外部服务（HN / Lobsters / 抓取 / Mastodon / Telegram / Buffer）
│   ├── types/              # 类型定义
│   └── utils/              # 工具函数（历史、LLM、排序、重试、运行记录）
├── scripts/                # 写作模型对比工具
├── tests/                  # 单元测试（vitest）
├── worker/                 # Cloudflare Worker：定时触发每日发布
├── data/                   # 历史记录
├── discussions/            # 每日运行记录存档
└── .github/workflows/      # GitHub Actions
```

## 技术栈

- Node.js + TypeScript
- LangGraph + LangChain
- OpenAI Compatible API
