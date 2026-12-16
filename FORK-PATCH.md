# 本 fork 说明（非官方）

> **这是 [`Ebony-Vinyl/dsh-our-free-model`](https://github.com/Ebony-Vinyl/dsh-our-free-model)
> 的个人 fork，基于 `v2.5.3` 做三件事：**
>
> 1. **修好 `buddy`（腾讯 CodeBuddy）渠道的 `code 11128` 拦截**（本 fork 独有）
> 2. **修好 `codearts`（华为 CodeArts）渠道「发消息即报密钥无效」**（本 fork 独有）
> 3. **选择性同步上游与两者无关的修复**（已摘 11 个，见下方「上游同步记录」与
>    「第二轮上游同步」）
>
> 不是官方发布，不代表上游立场，不提供官方支持，也不会向上游提 PR。

## 我是谁 / 这个分支是什么

| 项 | 值 |
|---|---|
| 本仓库 | `https://github.com/REALOIYO/dsh-our-free-model` |
| 维护分支 | **`fix/codebuddy-11128`**（已设为仓库默认分支） |
| 基线 | tag **`v2.5.3`**（commit `e465d73`） |
| 提交总数 | **30 个**（buddy 补丁 2 + codearts 补丁 4 + trae 归因 3 + 早期 cherry-pick 3 + 上游同步 11 + 文档/构建 6 + DSH 0.3 兼容 1） |
| 改动规模 | **56 个文件 · +4290 / −603 行**（含重新生成的 `pack.js`） |
| 验证环境 | DSH **`0.3.0-rc.3`** 桌面版 · Windows 11 · OFM `2.6.1` |

`main` 分支只是上游镜像，**不包含任何本 fork 的修改**。

## 全部提交清单（相对 `v2.5.3`）

| # | commit | 内容 | 来源 |
|---|---|---|---|
| 1 | `834afe6` | buddy 11128 指纹清洗 | **本 fork 独有** |
| 2 | `32cadab` | 文档标注个人 fork | 本 fork |
| 3 | `8680afa` | powered by dsh 徽章 | 本 fork |
| 4 | `ebba3c2` | preserve forwarded Chat reasoning | cherry-pick 上游 #484 |
| 5 | `8782fa3` | Chat 历史回传 reasoning_content | cherry-pick 上游 #472 |
| 6 | `caf8b96` | updater rollback 重命名重试 | cherry-pick 上游 #503 |
| 7 | `a58b688` | 重建 `pack.js` 产物 | 本 fork |
| 8 | `4a30774` | 丢弃超出窗口的 free-lane usage 标记 | 上游同步 |
| 9 | `3ebc72d` | qoder 思考档位按强度序下发 | 上游同步 |
| 10 | `0c61097` | 禁用所有自动可用性探测请求 | 上游同步 |
| 11 | `77f85be` | 修正异常计数累积，限定 Kilo 路由 | 上游同步 |
| 12 | `577702b` | 新增视觉特效开关 | 上游同步 |
| 13 | `9c87bf0` | 鱼缸动画暂停（空缸 / 视口外） | 上游同步 |
| 14 | `da02dad` | 接入 FleetRelay 线上模型网关 | 上游同步 |
| 15 | `332dcc3` | 旧出口判定失效 + 迟到结果隔离 | 上游同步 |
| 16 | `f5ec78c` | 文档同步到真实状态 | 本 fork |
| 17 | `711fdeb` | 补第 3 条腾讯 11128 指纹（@ 路径说明段） | 本 fork |
| 18 | `793f934` | codearts：去掉会被网关拒绝的 user-agent | **本 fork 独有** |
| 19 | `bb0d4ef` | codearts：推理档位顺序修正 | **本 fork 独有** |
| 20 | `8171ddb` | 文档补上 codearts 渠道补丁 | 本 fork |
| 21 | `1db7894` | trae：缓存字段被丢弃（搬运） | **本 fork 独有** |
| 22 | `5288653` | trae：记录上游本机不返回值（文档） | 本 fork |
| 23 | `beb3b27` | trae：解码 metadata/timing_cost 归因 | **本 fork 独有** |
| 24 | `6b891f6` | 16 个 provider 补 modelsUrl | 上游同步（#538） |
| 25 | `df99b5e` | ChannelNetworkError 补 code | 上游同步（#650） |
| 26 | `9cc2e90` | trae：命中量从 inputTokens 扣除 | 上游同步（#675）+ 本 fork 合并 |
| 27 | 本次 | codearts 积分链路三处修复（签到门禁 / 余额口径 / 到期折算） | **本 fork 独有**，摘自 gitee 渠道包上游 |

## codearts 渠道补丁（本 fork 独有）

### 症状

在 DSH 里选 `codearts` 的模型（如 `deepseek-v4.1-flash`）发「你好」，
直接报**「API 密钥无效」**（错误码 `AUTH`）。

### 根因不是密钥

凭证完全有效。问题出在**宿主注入的 `user-agent`**：

| UA | 结果 |
|---|---|
| `deepseek-harness/<ver> (+https://github.com/deepseek-ai/deepseek-harness)` | ❌ 403 `TM.00000001`「网络繁忙」 |
| 不带 UA | ✅ 200 正常出流 |
| `codearts` 自己的 UA | ✅ 200 正常出流 |

该 UA 来自 DSH 内核的 `attributionHeaders()`
（`dsh-llm/lib/types/attribution.js`，只返回一个 `user-agent`）。
适配器若以 `new Headers(attributionHeaders())` 起手就会带上它，
华为云 APIG 网关不接受。

> 同仓库的 `buddy-adapter.ts` 早有同类注释（「必须用 set 覆盖
> `attributionHeaders()` 注入的框架 UA」），`codearts` 这条路径漏了。

### 修法

对齐参考实现 [`elegant01/dsh-codearts`](https://github.com/elegant01/dsh-codearts)
的 `upstream.ts`：

- 不再以 `attributionHeaders()` 起手，改为裸 `new Headers()`
- 用 `app-id: CodeAgent3.0` + `is_confidential: false` + `X-Language: zh-cn` 标识客户端
- 补 `Accept: text/event-stream`
- `Chat-Id` / `Session-Id` 保持在签名**之后**追加（签进 canonical 会被拒签）

### 附带修正：推理档位顺序

`resolveModel` 的 `efforts` 原为 `['on','off']`，DSH 选择器按数组顺序渲染，
导致滑块「左=开启、右=关闭」，与其他 provider（左弱右强）相反。

改为 `['off','on']`。`defaultEffort` 仍为 `'on'`，默认行为不变。

### 判据

`~/.dsh/channel-pack/token-ledger.json` 里：

- 修复前：`codearts|deepseek-v4.1-flash` → 4 请求 / 4 错 / 输入输出全 0
- 修复后：正常出流，输出 token 非 0

### 遗留现象（非本补丁范围）

- **首字延迟偏高**（实测平均 20+ 秒）：CodeArts 服务端排队，与 UA 无关
- **`TM.00001041 并发会话数已达上限(3个)`**：华为侧按账号限并发，
  多账号时插件会自动换号；若某账号长期占满，可在 Channel Pack 里把它拖到后面

## codearts 积分链路补丁（本 fork 独有，2026-11-29）

### 来源与边界

OFM 的 codearts 渠道来自 gitee
[`iJetLi/deepseek-harness-codearts`](https://gitee.com/iJetLi/deepseek-harness-codearts)
的 vendor 快照（`vendor/channel-pack/`，吸收提交 `345f0a07`，2026-10-06）。

⚠️ **它与插件市场的 [`elegant01/dsh-codearts`](https://github.com/elegant01/dsh-codearts)
不是同一份代码**：那份登录走 OAuth2 + PKCE + DPoP，这边走华为云
SDK-HMAC-SHA256 签名；凭据格式、面板、渠道集合全都不同，**不能互换安装**。
换过去会连带把现在能用的模型调用一起弄坏。

快照落后该上游 7 周（上游在 2026-11-28 仍在提交），`codearts-credits.ts`
从 655 行长到 914 行。本次按提交挑摘，修三处实质缺陷。

### 缺陷 1：签到对体验版账号是假阴性

原实现第一道门：

```ts
if (!info.isCreditPackage) {
  return { kind: 'inactive', message: 'Token 计费账户，不在积分活动范围' }
}
```

上游 2026-10-08 实测推翻了这条：体验版账号
（`spec_code=codearts.agent.trial`、`is_credit_package=false`、
`is_token_package=true`）的 `statistics/plugin` 里**没有任何积分 metric**，
但同一凭据下 `GET /v1/ops/delivery` 返回 `USER_LOGIN` 活动且 `claimable:true`，
`POST /v1/ops/claim` **HTTP 200 并真发 1000 积分**。

⇒ 修复前这类账号永远显示「不在积分活动范围」，**签到一次都领不到**。
现改为以活动列表为准，账户类型只用来修饰「不可领取」时的文案。

### 缺陷 2：余额口径三处错

- `usageTotalPackageCredit` 是**汇总行**，原实现把它和基础/按需/赠送三个分类
  一起 push 进 `packages`，求和翻倍（实测 25500 → 51000），三档分档全错；
- 不读顶层 `end_date`，基础积分包的到期时刻算不出来；
- 不读 `package_credit_expiring_amount`，「另有 2000 即将到期」和分档数字打架；
- 未区分「字段缺失」与「值为 0」，没有该口径的账户会凭空多一句「0 即将到期」。

### 缺陷 3：到期信息算出来却没人用

`codearts-credits.ts` 早就算好 `deductionEndTime` 写进包对象，但下游从不读它。
后果：面板显示到期日、轮换从不消耗它，两个账号的基础积分包恒 `used = 0`，
**别的渠道的临期积分被优先烧掉，这两份闲置过期**（上游 issue #187）。

本 fork 的轮换是「用户拖拽顺序优先」（`account-pool.ts` 的
`getAvailableAccount`），不做到期排序，故本次修的是**数据如实产出**：
基础包按套餐周期写 `deductionEndTime`，赠送包按临期额度写 `expiringRemaining`。

### 附带：服务端幂等码 40001

重复领取时服务端回 `{"code":40001,"message":"尚未到达权益刷新时间，暂时无法领取"}`。
原实现判 `failed`，用户重复点击会看到并不存在的故障。现判 `already-claimed`。

### 回归守卫

`scripts/codearts-fix-test.mjs` —— 7 组，全部用替身 fetch，不发真实请求、
不需要真实凭据。四个变异（恢复旧门禁、总包重新入列、丢弃 `expiringRemaining`、
把 40001 判成 failed）逐条验证过均能变红。

```bash
node scripts/codearts-fix-test.mjs
```

### 未做（如实登记）

- 未用真实 CodeArts 凭据跑线上验证：本次只有替身响应与上游实测记录作依据；
- 「bad fetch」未定位到根因：三处源码（`pack.js` / `client.js` / 宿主）均无此串，
  判断来自宿主 RPC 桥传输层（90 秒超时或 bridge 断连），需按日志复现。

## trae 缓存恒 0：根因是上游没分配缓存池（本 fork 独有）

### 现象

用户报障「trae 一直没有缓存命中」。账本里 `trae` 133 个请求 / 1310 万 input
token，`cacheReadTokens` 恒为 0；同一时段 `codearts`（97 万）、`qodercn`
（1968 万）、`workbuddy`（9653 万）都正常非 0 —— DSH 侧显示与上报链路没问题。

### 根因

**上游 `llm_utils_chat` 根本没给这些请求分配前缀缓存池。**

上游在 `metadata` 事件里用 `prompt_cache_pool_record` 声明这件事，本机实测
三个轮次**全部为 `null`**：

```
metadata: prompt_cache_pool_record=null | keys=model,session_id,
  prompt_completion_id,ab_versions,app_version,ide_version,
  ide_version_type,prompt_cache_pool_record
timing_cost: name=llm_raw_chat_v2 provider_model_name=glm-5.2
```

`null` 是**真实值**，语义是「没挂缓存池」；没有池，`cache_read_input_tokens`
只能是 0。所以 0% 命中率是**正确读数**。

### 取证

按 `dingminhua/dsh-connect-trae` 的 `docs/ISSUE10_DIAGNOSIS.md` 原样复刻其
复现脚本的请求形态（PREFIX 预热 → PREFIX+SUFFIX → 逐字节相同，`role:'user'`
单条消息、无 system），覆盖：

| 维度 | 取值 |
|---|---|
| 账号 | `9C00754B`、`8BD69571` |
| 模型 | `glm-5.2`、`deepseek-v4.1-flash`、`Doubao-Seed-2.1-Pro` |
| 通道 | `solo_agent`、`solo_work_lite` |

`prompt_tokens` **精确复现**了该文档的 `5258 / 9224 / 9224`，证明请求形态与
取证条件完全一致；但 `cache_read_input_tokens` 恒为 0，从未出现该文档记录的
`5248 / 9216`。

这与上游仓库自己的 **issue #67**（2026-10-28）结论一致：它用同一份脚本原样
重跑，同样得到 `0 / 0 / 0`，并归因为「上游不再为这些请求分配 prompt cache 池」。
该 issue 还实测证明：加速感来自**整请求精确复用**（同一条请求重发 TTFT
3097→1207ms），共享 25k 前缀的不同请求依旧冷启动 —— 前缀缓存实际上是关着的，
而整请求复用不产生任何 `cached_tokens`。

### 本 fork 的改动

1. **字段搬运**（必要）：`token_usage` 的 `cache_read_input_tokens` /
   `cache_creation_input_tokens` 搬到 `cacheReadTokens` / `cacheWriteTokens`
   （仅 > 0 时才带，不给从不报缓存的模型伪造字段）。上游哪天恢复分配池，
   数字会自动显示，无需再改代码。
2. **解码诊断事件**（对齐上游 #67）：`parseTraeSSELine` 原先 `switch` 里没有
   `metadata` / `timing_cost` 分支，两个事件被静默丢弃 —— 功能上无害，但把
   「上游没给池」这个唯一可观测事实一并丢了，于是「缓存恒 0」无法与「插件
   丢字段」区分。现解码为 `promptCachePoolRecord` / `pipeline` /
   `providerModelName`。
3. **区分 `null` 与 `undefined`**：前者是上游明确说「没给池」，后者是字段
   不存在。用 `=== undefined` 判断，绝不能用真值判断。
4. **上报**：流结束时打 `trae: upstream request diagnostics`，附带
   `cachePoolAttached`（直接给结论，省得看日志的人再推一遍）。
   诊断事件**不产生任何 chunk**，不参与 `gotAnyContent`，不改变流语义。
5. 新增回归测试 `scripts/trae-diagnostics-test.mjs`（7 项），锁死上面三点。

### 结论

- 「修完还是 0」**不是回归**，不要再翻适配器代码；
- 若哪天 `metadata.prompt_cache_pool_record` 非空，`cached_tokens` 会自动
  恢复显示，插件侧无需再改；
- 日志里出现 `upstream request diagnostics` 且 `cachePoolAttached: false`
  即可确认当时的真实情况。


## DSH 0.3 兼容补丁（本 fork 独有，2026-12-15，OFM 2.6.1）

DSH 升到 0.3.0 后，设置页 Our Free Model 报「无法连接插件后端 / admission unavailable」。
bundle 与行级状态都 active、没有版本不满足，插件没被跳过。根因在 `src/trust.js`：
`connection.admit()` 抛错时无条件转 503；0.3.0 的 `admit` 对浏览器 cookie 走
`authenticateBrowser` → `peers.admit`，与内核自建的 `ConnectionTrustRequest` 不同形，
而 web 服务器路由层已经先做了认证。于是每个请求都被自己的 503 挡死。

改动（`package.json` 2.6.0 → 2.6.1，`src/adapter.js`、`src/trust.js`）：

- **`src/trust.js`**：`admit()` / `requestRejection()` 抛错时不再直接回 503，而是先按固定字段
  记一条诊断（`reason` 为 `admission-error-structural`，不含请求头与异常文本），再降级回
  结构性围栏（loopback Host + 同源 / 桌面 relay Referer）。显式 401 / 403 原样返回。
  结构围栏只会收紧不会放宽：非 loopback Host、跨站请求仍回 403。
- **`src/adapter.js`**：新增 `imageRequestTarget()`，同时给出 0.2.2 的 `maxBytes` 与
  0.3 的 `maxImageBytes` / `imageTargetBytes` 两套词表；`listModels()` 过滤
  `kind === 'embedding'` 的条目；`prepareCall()` 对 embedding 模型抛 400。
- **`package.json`**：`@deepseek-ai/dsh-commands` / `dsh-credentials` / `dsh-llm` 三个 peer
  增加 `^0.2.1-rc.1 || ^0.2.2-rc.1 || ^0.3.0-rc.1`。
- 测试同步：`scripts/trust-test.mjs` 与 `scripts/picker-test.mjs` 的断言从「Host 服务抛错
  必须回 503」改为「降级到结构围栏」；其余 `standalone-lan` / `standalone-package` /
  `catalog` / `aggregate-wiring` 失败是基线已有的，与本次无关。

> 仅影响设置页 / 事件流的本地准入判定，不改变任何模型渠道的推理路径。
> 原件备份在 `_bak/20261215-025232-ofm-admission-fallback/before/`。

## 上游同步记录（第一轮，8 个）

这 8 个提交与 buddy **无任何交集**，摘入后不改变本 fork 的 buddy 行为：

| commit | 内容 | 摘取理由 |
|---|---|---|
| `0c61097` | 禁用所有自动可用性探测请求 | **降低 IP 被封风险**（上游 issue #581：自动探测会导致封禁） |
| `332dcc3` | 旧出口判定失效 + 迟到结果隔离 | 与上一条配套；防止旧出口的在途探测结果污染新出口 |
| `4a30774` | 丢弃超出窗口的 free-lane usage 标记 | 用量统计准确 |
| `77f85be` | 修正异常计数累积，限定 Kilo 路由 | 同上 |
| `3ebc72d` | qoder 思考档位按强度序下发 | 修正「越往右越弱」的档位 UI 错乱 |
| `577702b` | 新增视觉特效开关 | 界面可关闭动画 |
| `9c87bf0` | 鱼缸动画暂停（空缸 / 视口外） | 降低空闲占用 |
| `da02dad` | 接入 FleetRelay 线上模型网关 | 新增渠道 |

> 早期 cherry-pick 的 `ebba3c2` / `8782fa3` / `caf8b96` 三项，对应上游 #484 / #472 / #503，
> **patch-id 与上游完全一致**，属于原样搬入。

## 第二轮上游同步（3 个，2026-11-09）

上游此时已到 `2.9.0`，与本地 `v2.5.3` 基线相距 263 个提交。`src/` 层面本地比上游
少 14,445 行（magpie 工作台、扩展市场、订阅车道、o2a 移植层整块缺失），**不具备
整包合并的条件**，仍按挑摘处理。

| commit | 上游原件 | 原作者 | 内容 |
|---|---|---|---|
| `6b891f6` | `2dbaa3c`（#538） | popofthedead | 16 个 provider 补 `modelsUrl`，消除「无模型列表」误报 |
| `df99b5e` | `36757bd`（#650，Fixes #587） | 在虎 | `ChannelNetworkError` 补 `code`，瞬时网络失败可重试 |
| `9cc2e90` | `fe00e9d`（#675，#213） | Rahul | trae 命中量从 `inputTokens` 扣除，修正重复计价 |

三条的取舍说明：

- **modelsUrl**：缺该字段时 `modelsEndpoint()` 返回 null，`fetchProviderModels()`
  直接退出，`testProvider()` 报「declares no model listing, so its key cannot be
  verified」——把「无法验证密钥」误读成「密钥无效」。纯数据补全，改动最小。
- **网络错误重试**：`networkFailure()` 把 ECONNRESET / ETIMEDOUT 只拼进文案，
  没写到错误对象的 `code`，DSH 记为 `UNKNOWN`，而 `UNKNOWN` 不在重试白名单
  （`EMPTY_RESPONSE` / `RATE_LIMIT` / `SERVER` / `TIMEOUT` / `TRANSPORT`）里，
  一次瞬时抖动就终结整个轮次。
- **trae 计费**：上游修复与本地 `1db7894` 做的是同一件事，但**本地少了一步**。
  `prompt_tokens` 是含命中的总量，本地直接拿它当 `inputTokens`，命中量被当未命中
  输入再算一次钱。上游把命中量从 `inputTokens` 扣除、单列 `cacheReadTokens`。
  本 fork 已有的 `metadata/timing_cost` 解码与 `prompt_cache_pool_record` 归因
  上游没有，两条不重叠，是合并而非替换。

> 摘取时三项都补了 `Co-authored-by` 指向原作者。代码内容与上游对应提交逐条比对过，
> 除 trae 那条需与本地诊断共存外，其余为原样搬入。

## ⚠️ 与上游的策略分歧

上游自 **`v2.6.0`**（提交 `da48714`）起**移除了 `buddy`（CodeBuddy 国内版）与
`workbuddy`（国际版）两个渠道**（PR #555、#577）。

移除原因（上游自己的说明）：

- issue **#576「律师函」** —— 声称代表权利人，将 `tencent-fingerprint.ts` 与
  `buddy-adapter.ts` 列为「专用于避开技术措施」的装置
- issue **#624** 维护者回复：「反代现在有可能封号啊」「WorkBuddy 风控强度大，
  所有反代插件作者都在避风头」

**本 fork 主动保留这两个渠道**，不跟随上游的移除动作。
因此：

| 项 | 本 fork | 上游 |
|---|---|---|
| 渠道数 | **13** | 10 |
| buddy / workbuddy | ✅ 保留 | ❌ 已移除 |

**这是预期差异，不是 bug。** 若看到渠道数与上游不同，属正常。

## ⚠️ 版本号与安装

本仓库 `package.json` 现为 **`2.6.1`**（2026-12-15 起加入 DSH 0.3 兼容修复）。

早期版本固定 `2.5.3`（= 基线来源），刻意不跟随上游递增，理由是上游已到 `2.9.0`，
本地内容是 263 个提交的选摘，写 `2.5.4` 或 `2.9.0` 都会误导。

**2026-11-29 起改为按 fork 自己的节奏递增**：codearts 三处修复属于功能变更，
继续沿用基线号会让安装端分不清装的是哪一版（此前版本号完全不能用来区分版本）。
基线仍是 `v2.5.3`，与上游号段**不对应**，上游现在是 `2.9.x`。

→ 版本号只用来区分本 fork 自己的发布；与上游的对应关系仍以 commit 为准。

```
github:REALOIYO/dsh-our-free-model#fix/codebuddy-11128
```

**不要用 `main`** —— 那是纯上游镜像，不含任何本 fork 改动。

- **已在用的人**：若执行 `pnpm install` / `pnpm update`，插件会被 pnpm 按
  `dependencies` 里的 specifier 还原成上游原版，**buddy / codearts 补丁与全部修复
  会丢失**。届时需重新安装本分支。
- **锁定版本的可选做法**：把 specifier 写成具体 commit
  （`github:REALOIYO/dsh-our-free-model#<sha>`），避免分支后续推进时被动升级。

## 为什么要做这个 fork

在 DSH 里选 CodeBuddy（`buddy` 渠道）的任何模型，发任何内容都返回：

```
本轮运行失败
buddy: 请求被拦截，请重新发送
Illegal API invocation from an unapproved channel
INVALID_REQUEST
```

上游 `2.5.3` 有两个缺口：

1. 指纹规则表只有 `Main branch (you will usually use this for PRs)` 一条；
2. `rewriteTencentContentFingerprints()` **只被 `openai-gateway` 转换层调用**。
   DSH 直接选 `buddy` provider 时走 `BuddyAdapter.stream()`，完全不经过转换层，
   指纹原样发出。

## 改了什么

| 文件 | 改动 |
|---|---|
| `vendor/channel-pack/src/openai-gateway/tencent-fingerprint.ts` | 规则表新增 `DeepSeek Harness → DSH`；新增 `sanitizeTencentOutboundMessages()`；空白变体兜底 |
| `vendor/channel-pack/src/buddy-adapter.ts` | `stream()` 在序列化后、构造请求体前调用清洗（+5 行） |
| `vendor/channel-pack/pack.js` | 由 `node scripts/build-channel-pack.mjs` 重新生成 |

清洗的三条约束：

- **遍历整个 `messages` 数组**，不只 `messages[0]`（存量会话的 assistant 历史也会回传指纹）；
- **只动非 `user` / 非 `tool` 内容**，用户原话与工具结果逐字符不变；
- **未命中即原样返回同一字符串**，不给服务端 KV 前缀缓存制造无谓失效。

## 实测证据（本机，非推测）

用真实 11KB system prompt 对 `copilot.tencent.com` 二分：

| 测试 | 结果 |
|---|---|
| 完整 system（11061 字符） | **400 · 11128** |
| 截断到 9778 字符 | 200 |
| 截断到 9779 字符（结尾正好 `this GUI.`） | **400** |
| 重复 3 次（9778 / 9779） | 稳定 200 / 稳定 400 —— 非灰度波动 |
| 纯字母填充到 20000 字符 | 200 —— 排除长度阈值 |
| `DeepSeek Harness` 单独出现 | 200 |
| `this GUI.` 单独出现 | 200 |
| **完整 system，`DeepSeek Harness` → `DSH`** | **200 ✅** |
| 完整 system，`DeepSeek Harness` → `DeepSeek` | 200 ✅ |

**结论与上游 issue 不同。** #544 / #560 / #568 / #570 都定位到「DSH 身份句
`You are an AI agent powered by DeepSeek Harness.`」，但 DSH `0.2.1-rc.2` 实际生成的
是 `You are a coding agent powered by the <model> model.`，**不含那句**。真正的触发面
是 system 里 `DeepSeek Harness` 与其它文本的组合出现。

## 为什么基线锁 v2.5.3

上游 **`v2.6.0`**（提交 `da48714`）已通过 PR #577 把 `vendor/channel-pack/src/buddy-adapter.ts`、
`vendor/channel-pack/src/openai-gateway/tencent-fingerprint.ts` **整个删除**
（`#555` 退役渠道，`#577` 清理残留），而恢复渠道的 PR **#574 是 closed 未合并**。

补丁要改的文件在 `main` 上不存在，rebase 无处落。所以本分支从 `v2.5.3` 起。

**代价**：拿不到 `v2.6.0` 之后的上游改动。需要某个上游修复时，用 `cherry-pick`
单独挑，**不要 `merge upstream/main`**（会把渠道删除一起带进来）。截至 2026-11-09
上游已到 `2.9.0`，与本基线相距 263 个提交，差异集中在 magpie 工作台、扩展市场、
订阅车道、o2a 移植层，均与渠道无关，继续按需挑摘即可。

## 安装

```bash
github:REALOIYO/dsh-our-free-model#fix/codebuddy-11128
```

⚠️ 会替换整个插件。安装前请自行备份凭据与账号池
（`~/.dsh/our-free-model/`、`~/.dsh/channel-pack/`）。上游说明里这属于需要在停机状态
手动解析 profile 的操作。

只想临时用、不想改依赖源时，也可以只把 `vendor/channel-pack/pack.js` 覆盖到已安装的
`node_modules/dsh-our-free-model/vendor/channel-pack/` —— 但 `pnpm install` 后会失效。

## 与上游保持同步

```bash
git remote add upstream https://github.com/Ebony-Vinyl/dsh-our-free-model.git
git fetch upstream --tags

git log --oneline fix/codebuddy-11128..upstream/main   # 上游多了什么
git cherry-pick <sha>                                  # 按需挑，逐个提交
```

改完源码需重新构建：

```bash
node scripts/build-channel-pack.mjs    # 需要 esbuild，非本包 devDependency
```

## 本 fork 不做什么

- ❌ 不向上游提 PR、不代表上游意见
- ❌ 不提供插件市场、交流群、赞助、技术支持（那些都是上游的）
- ❌ 不保证与未来 DSH 版本兼容
- ❌ 不处理 `buddy` / `workbuddy` 以外的任何渠道问题
- ❌ 不修复上游 #574 涉及的其他内容（连坐冷却、渠道注册、签到等）

如果上游恢复了 `buddy` 渠道并合并了 #574，**请直接用上游**，本 fork 即可弃用。

## 相关

- 上游仓库：https://github.com/Ebony-Vinyl/dsh-our-free-model
- 相关 issue：#544 #560 #568 #570（指纹定位）、#571（2.5.8）、#574（恢复渠道，未合并）
- 许可证：与上游一致（MIT），见 `LICENSE`

---

[![](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)
