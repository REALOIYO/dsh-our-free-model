/**
 * CodeArts 三个缺陷的回归守卫。
 *
 * 覆盖 2026-11-29 从 gitee 上游同步的三处修复，全部用替身 fetch，
 * 不发真实请求、不需要真实凭据：
 *
 * 1. 签到门禁（体验版账号不该被 `isCreditPackage=false` 判成 inactive）；
 * 2. 余额口径（总包重复计数、`end_date` 折算、临期额度拆到包上）；
 * 3. 到期信息（`codearts-credits.ts` 产出的 `deductionEndTime` 必须真实）。
 *
 * 直接以 TypeScript 源码运行（Node 22 的 type stripping / 自定义 loader），
 * 与 `channel-pack-test.mjs --source` 同一套机制，不依赖 `lib/` 构建产物。
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { registerHooks } from 'node:module'
import { fileURLToPath } from 'node:url'

const sourceRoot = new URL('../vendor/channel-pack/src/', import.meta.url).href
const ts = (await import('typescript')).default

const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (context.parentURL?.startsWith(sourceRoot) && specifier.endsWith('.js')) {
      const url = new URL(specifier.replace(/\.js$/, '.ts'), context.parentURL).href
      if (fs.existsSync(fileURLToPath(url))) return { url, shortCircuit: true }
    }
    return nextResolve(specifier, context)
  },
  load(url, context, nextLoad) {
    if (url.startsWith(sourceRoot) && url.endsWith('.ts')) {
      const source = fs.readFileSync(fileURLToPath(url), 'utf8')
      return {
        format: 'module',
        source: ts.transpileModule(source, {
          compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
          fileName: fileURLToPath(url),
        }).outputText,
        shortCircuit: true,
      }
    }
    return nextLoad(url, context)
  },
})

const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'ofm-codearts-fix-'))
process.env.DSH_HOME = scratch

const credits = await import(new URL('codearts-credits.ts', sourceRoot).href)

const CREDENTIAL = {
  access_key_id: 'AKFIXTURE',
  secret_access_key: 'SKFIXTURE',
  security_token: '',
}

/** 造一个按 URL 分流的替身 fetch，返回预设 JSON。 */
function stubFetch(routes) {
  const calls = []
  const fetcher = async (url, init) => {
    calls.push({ url: String(url), init })
    for (const [match, respond] of routes) {
      if (String(url).includes(match)) {
        const body = typeof respond === 'function' ? respond(url, init) : respond
        if (body instanceof Error) throw body
        return {
          ok: body.status === undefined || (body.status >= 200 && body.status < 300),
          status: body.status ?? 200,
          text: async () => typeof body.text === 'string' ? body.text : JSON.stringify(body.body ?? body),
        }
      }
    }
    throw new Error(`unexpected url: ${url}`)
  }
  return { fetcher, calls }
}

const STATISTICS_URL = '/snap-manager/v1/statistics/plugin'
const DELIVERY_URL = '/v1/ops/delivery'
const CLAIM_URL = '/v1/ops/claim'

/**
 * 构造一份 statistics/plugin 响应（metrics 可覆写）。
 *
 * `endDate` 用 `null` 表示「上游不下发该字段」——注意不能用 `undefined`，
 * 那会触发参数默认值，测的就不是「缺失」这条分支了。
 */
function statisticsBody({ isCredit = true, isToken = false, metrics, endDate = '2026-10-27' }) {
  return {
    body: {
      package: {
        package_name_cn: '个人体验版',
        package_name_en: 'Trial',
        spec_code: 'codearts.agent.trial',
        is_credit_package: isCredit,
        is_token_package: isToken,
        status: '0',
      },
      ...endDate === null ? {} : { end_date: endDate },
      ...metrics === undefined ? {} : { metrics },
    },
  }
}

/** 默认的活动列表：有可领取的每日签到。 */
const claimableDelivery = {
  body: {
    items: [{
      type: 'USER_LOGIN',
      status: 'AVAILABLE',
      claimable: true,
      campaignId: 1,
      totalAmount: 1000,
    }],
  },
}

let checks = 0
function ok(name) {
  checks++
  console.log(`ok  ${name}`)
}

// ────────────────────────────────────────────────────────────────
// 缺陷 1：体验版账号被 `!isCreditPackage` 提前判成 inactive
// ────────────────────────────────────────────────────────────────
{
  // 真实报障场景：is_credit_package=false、is_token_package=true，
  // statistics 里没有任何积分 metric，但活动列表说可领取。
  const { fetcher } = stubFetch([
    [STATISTICS_URL, statisticsBody({ isCredit: false, isToken: true, metrics: [] })],
    [DELIVERY_URL, claimableDelivery],
    [CLAIM_URL, { body: { code: 0, data: { id: null, status: 'CLAIMED', benefitAmount: 1000 } } }],
  ])
  const outcome = await credits.claimCodeArtsDailyCheckin(CREDENTIAL, fetcher)
  assert.equal(
    outcome.kind, 'claimed',
    '体验版账号（is_credit_package=false）必须真的去领，而不是提前返回 inactive',
  )
  assert.equal(outcome.credit, 1000,
    `领取结果应带上服务端的 1000 积分，实际：${JSON.stringify(outcome)}`)
  ok('签到：is_credit_package=false 的体验版账号仍能领取（旧实现恒 inactive）')
}

{
  // 反向：活动列表里没有 USER_LOGIN 时，才用账户类型修饰文案。
  const { fetcher } = stubFetch([
    [STATISTICS_URL, statisticsBody({ isCredit: false, isToken: true, metrics: [] })],
    [DELIVERY_URL, { body: { items: [{ type: 'OTHER', status: 'AVAILABLE', claimable: true, campaignId: 2 }] } }],
  ])
  const outcome = await credits.claimCodeArtsDailyCheckin(CREDENTIAL, fetcher)
  assert.equal(outcome.kind, 'inactive')
  assert.match(outcome.message, /Token 计费账户/,
    '无活动时，账户类型应体现在文案里')
  ok('签到：没有活动时才用账户类型修饰 inactive 文案')
}

{
  // 服务端幂等业务码 40001 = 今天已领，不能报 failed。
  const { fetcher } = stubFetch([
    [STATISTICS_URL, statisticsBody({ metrics: undefined })],
    [DELIVERY_URL, claimableDelivery],
    [CLAIM_URL, { body: { code: 40001, message: '尚未到达权益刷新时间，暂时无法领取', data: null } }],
  ])
  const outcome = await credits.claimCodeArtsDailyCheckin(CREDENTIAL, fetcher)
  assert.equal(outcome.kind, 'already-claimed',
    '40001 是「今天已领过」，判成 failed 会让用户看到并不存在的故障')
  ok('签到：业务码 40001 判为 already-claimed')
}

// ────────────────────────────────────────────────────────────────
// 缺陷 2：余额重复计数 / end_date / 临期额度
// ────────────────────────────────────────────────────────────────
{
  // 2026-10-20 实测形态：总包 25500 + 基础 500 + 赠送 25000（含 2000 临期）。
  const metrics = [
    { name: 'usageTotalPackageCredit', package_credit_amount: 25500, package_credit_used: 0, package_credit_remain: 25500, package_credit_expiring_amount: 2000 },
    { name: 'usageBasicPackageCredit', package_credit_amount: 500, package_credit_used: 0, package_credit_remain: 500 },
    { name: 'usageBonusPackageCredit', package_credit_amount: 25000, package_credit_used: 0, package_credit_remain: 25000, package_credit_expiring_amount: 2000 },
  ]
  const { fetcher } = stubFetch([[STATISTICS_URL, statisticsBody({ metrics })]])
  const result = await credits.fetchCodeArtsAccountInfoDetailed(CREDENTIAL, fetcher)
  assert.equal(result.ok, true)
  const credit = result.info.credit
  assert.equal(credit.total, 25500, '总额取总包余额，不累加分类')

  const names = credit.packages.map((p) => p.name)
  assert.ok(!names.includes('总积分包'), '总包是汇总行，不能再列为资源包（否则求和翻倍）')
  const sum = credit.packages.reduce((acc, p) => acc + p.remaining, 0)
  assert.equal(sum, 25500, `packages 求和必须等于总额，实际 ${sum}`)

  // 基础包随套餐周期到期，赠送包没有确切时刻但有临期额度。
  const basic = credit.packages.find((p) => p.name === '基础积分包')
  const bonus = credit.packages.find((p) => p.name === '赠送积分包')
  assert.ok(basic.deductionEndTime > 0, '基础包应带 end_date 折算出的到期时刻')
  assert.equal(new Date(basic.deductionEndTime).toISOString().slice(0, 10), '2026-10-27',
    '基础包的到期时刻来自顶层 end_date')
  assert.equal(bonus.deductionEndTime, undefined,
    '赠送包的有效期是「发放日+30天」，不能套套餐周期')
  assert.equal(bonus.expiringRemaining, 2000,
    '赠送包的临期额度要拆到包上，否则分档与总数打架')
  assert.equal(credit.expiringTotal, 2000,
    'expiringTotal 只从总额 metric 取一次，累加会翻倍成 4000')
  ok('余额：总包不入 packages、end_date 折算、临期额度拆到包上')
}

{
  // 「字段缺失」与「值为 0」必须区分。
  const metrics = [
    { name: 'usageTotalPackageCredit', package_credit_amount: 300, package_credit_used: 0, package_credit_remain: 300 },
    { name: 'usageBonusPackageCredit', package_credit_amount: 300, package_credit_used: 0, package_credit_remain: 300, package_credit_expiring_amount: 0 },
  ]
  const { fetcher } = stubFetch([[STATISTICS_URL, statisticsBody({ metrics })]])
  const result = await credits.fetchCodeArtsAccountInfoDetailed(CREDENTIAL, fetcher)
  const credit = result.info.credit
  const bonus = credit.packages.find((p) => p.name === '赠送积分包')
  assert.equal(bonus.expiringRemaining, undefined,
    'expiring_amount=0 表示「没有临期额度」，不该产出 0')
  assert.equal(credit.expiringTotal, undefined,
    '没有该口径时如实缺省，否则面板会凭空多一句「0 即将到期」')
  ok('余额：缺失字段与 0 严格区分')
}

{
  // 没有 end_date 时不得臆造到期时间。
  const metrics = [
    { name: 'usageTotalPackageCredit', package_credit_amount: 500, package_credit_used: 0, package_credit_remain: 500 },
    { name: 'usageBasicPackageCredit', package_credit_amount: 500, package_credit_used: 0, package_credit_remain: 500 },
  ]
  const { fetcher } = stubFetch([[STATISTICS_URL, statisticsBody({ metrics, endDate: null })]])
  const result = await credits.fetchCodeArtsAccountInfoDetailed(CREDENTIAL, fetcher)
  const basic = result.info.credit.packages.find((p) => p.name === '基础积分包')
  assert.equal(basic.deductionEndTime, undefined,
    '没有 end_date 就如实留空，绝不拿 Date.now() 兜底')
  assert.equal(basic.expiredTime, '', '无到期时刻时 expiredTime 保持空串')
  ok('余额：缺 end_date 时不臆造到期时刻')
}

{
  // 防回退：总包若被重新 push 进 packages，求和会翻倍。
  const metrics = [
    { name: 'usageTotalPackageCredit', package_credit_amount: 100, package_credit_used: 0, package_credit_remain: 100 },
    { name: 'usageOnDemandPackageCredit', package_credit_amount: 100, package_credit_used: 0, package_credit_remain: 100 },
  ]
  const { fetcher } = stubFetch([[STATISTICS_URL, statisticsBody({ metrics })]])
  const result = await credits.fetchCodeArtsAccountInfoDetailed(CREDENTIAL, fetcher)
  assert.equal(result.info.credit.total, 100)
  assert.equal(result.info.credit.packages.length, 1,
    '只剩按需包一条明细，总包不重复出现')
  ok('余额：总包重复计入的回归守卫')
}

hooks.deregister?.()
try {
  fs.rmSync(scratch, { recursive: true, force: true })
} catch {
  // 临时目录清理失败不影响结论。
}
console.log(`\n${checks} 组检查通过（codearts 三处修复）`)
