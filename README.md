# AITracker：只看一手信源的 AI 动态追踪器

AI 行业的更新很密，二手资讯里混着大量活动和营销文案。AITracker 只抓官方更新日志、RSS 和论文社区，给每条更新打分、去重、打标签，再生成一份能快速读完的每日简报。它也是我在实习中持续跟踪 AI 行业、撰写跟踪报告时实际在用的工具。

独立开发 · Next.js 15 + TypeScript · 作者：[郭洋 Koma Kwok](https://komakwok.xyz)

## 它做什么

| 模块 | 说明 |
| --- | --- |
| 官方动态 | 覆盖 OpenAI、Anthropic、DeepSeek、MiniMax、豆包 / 火山方舟等 7 家机构的 11 个官方信源（changelog、release notes、产品公告） |
| 论文 | Hugging Face Daily Papers 热度 Top 10，arXiv `cs.AI` / `cs.LG` / `cs.CL` 最新论文，两路结果按论文 ID 与标题去重 |
| 信号评分 | 信源直接性 35% · 更新实质性 30% · 时效性 20% · 分析相关性 15%，四维加权排序（见 `lib/radar/scoring.ts`） |
| AI Brief | 接入 DeepSeek（或 OpenAI）根据近期真实信号生成首页简报；没有 API Key 时回退到本地事实摘要 |
| 价格核验 | 每次刷新并行核验 6 家厂商旗舰模型的官方价格页；解析失败时保留最近一次成功值并标注状态 |
| 金融专线 | 从 Hugging Face 论文和数据集 Hub 筛选金融评测基准与数据集，按发布时间、点赞和下载量设门槛，独立 `/finance` 视图 |

## 设计要点

- **每个站点一个适配器**：信源配置与抓取逻辑解耦，新增一家公司只需增加 source 配置和 adapter（`lib/radar/sources/`）。
- **先控噪声，再做摘要**：过滤规则优先保留模型、API、平台能力、定价、下线类更新，活动和品牌文案在入库前就被筛掉。
- **失败不覆盖成功**：某个信源本轮抓取为空或失败时，保留上一次成功结果并在页面上说明状态，不把失败标成最新。
- **双通道自动刷新**：定时任务每天抓取一次；页面访问时若距上次成功刷新超过 6 小时，在后台补一次刷新。每个信源保留 180 天滚动历史并持久化。
- **AI 调用有预算**：每次刷新的模型调用次数有上限（默认 8 次），避免意外开销。

## 项目结构

```
app/                 Next.js 页面与 API（/api/refresh、/api/cron/fetch）
components/          UI 组件
components/reader/   首页阅读器：信号流、简报、金融视图、偏好设置
lib/radar/           抓取编排、评分、去重、简报、历史保留
lib/radar/sources/   各站点适配器
lib/pricing/         官方价格抓取与校验
lib/ai/              摘要模型客户端、调用预算、无 Key 回退
scripts/             初始化、手动抓取、价格证据更新
tests/               单元测试（node:test）
docs/                方法说明、部署说明、版本记录
```

## 本地运行

```bash
npm install
cp .env.local.example .env.local   # 可选：填入 DEEPSEEK_API_KEY
npm run seed
npm run dev                         # http://localhost:3000
```

```bash
npm run fetch        # 手动抓取全部信源
npm test             # 运行测试
npm run typecheck    # 类型检查
```

环境变量、数据持久化，以及 Vercel / Render / Docker 部署方式见 [docs/deployment.md](docs/deployment.md)。评分方法见 [docs/method.md](docs/method.md)，历次改动见 [docs/changelog.md](docs/changelog.md)。

## 当前限制

- 这是一个轻量抓取器，不是通用爬虫平台。
- 部分官方站点是前端渲染页面，适配器主要依赖服务端渲染文本、页面锚点和静态结构，站点改版后需要更新对应适配器。
