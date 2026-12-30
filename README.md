# KansoShip Launch Guard

[![launch guard: ready](badges/launch-ready.svg)](https://kansoship.com)

**Run [KansoShip](https://kansoship.com)'s free 16-point launch-readiness scan in your CI.** On every pull request it scans a public URL (preview deploy or production) or a public GitHub repo, writes a job summary, keeps one up-to-date PR comment, and fails the check when your launch bar isn't met.

KansoShip scores your site across security, billing, launch readiness, and Japanese requirements. Try the free scan at https://kansoship.com.

Checks cover four areas: **Security & Secrets**, **Billing & Auth Hygiene**, **Launch & SEO Readiness**, and **Japan Market / Legal**, including the **refund policy** check and the **Tokushoho (特定商取引法)** disclosure check. See the public dataset behind the checks on the [KansoShip proof page](https://kansoship.com/proof).

> **Current release: [v1.2.1](https://github.com/OnigiriMerchant/kansoship-launch-guard/releases/tag/v1.2.1).** It uses the score, grade, and category results returned by KansoShip. The `@v1` tag points to the latest v1 release. Pin `@v1.2.1` if you want an exact version.

---

## Quick start

Create `.github/workflows/kansoship-launch-guard.yml` (a full copy is in [`examples/`](examples/.github/workflows/kansoship-launch-guard.yml)):

```yaml
name: KansoShip Launch Guard
on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read
  pull-requests: write   # needed for the PR comment

jobs:
  launch-guard:
    runs-on: ubuntu-latest
    steps:
      - uses: OnigiriMerchant/kansoship-launch-guard@v1
        with:
          url: https://your-app.example.com   # preview or production URL
          min-score: "75"
          fail-on-critical: "true"
          comment-on-pr: "true"
          github-token: ${{ github.token }}
```


### README badge

Static badge (ship with this repo):

```md
[![launch guard: ready](https://raw.githubusercontent.com/OnigiriMerchant/kansoship-launch-guard/v1/badges/launch-ready.svg)](https://kansoship.com)
```

shields.io badge (static message, links to KansoShip):

```md
[![KansoShip Launch Guard](https://img.shields.io/badge/launch%20guard-checked-2ea44f)](https://kansoship.com)
```

**Live score badge (v1.1.0):** every scan returns a share token. Use the `badge-url` and `report-url` outputs to embed the live KansoShip SVG badge, linked to the dynamic scorecard:

```md
[![KansoShip Launch Readiness](https://kansoship.com/api/badge?r=<share>)](https://kansoship.com/r/<share>)
```

The badge re-renders from the signed report token, so it always shows that scan's score and grade. For a README badge that tracks your latest run, store the newest `share` output (for example in a committed file or a gist) and point the image at it.

## Inputs

| Input | Default | Description |
|---|---|---|
| `url` | `""` | Public URL to scan (preview deploy or production). A public GitHub repo URL also works. |
| `repo` | `${{ github.repository }}` | Used as the scan target only when `url` is empty. Accepts `owner/repo` or a GitHub URL. |
| `min-score` | `"75"` | Minimum passing score, 0–100. |
| `fail-on-critical` | `"true"` | Fail if any check has status `fail` (counted as critical). |
| `comment-on-pr` | `"true"` | Create or update one PR comment marked with `<!-- kansoship-launch-guard -->`. |
| `api-base` | `"https://kansoship.com"` | KansoShip API base URL. |
| `github-token` | `${{ github.token }}` | Token for PR comments (`pull-requests: write`). |
| `language` | `"en"` | `en` or `ja`. `ja` adds Japanese category and check labels. |
| `timeout-seconds` | `"60"` | Timeout per scan attempt. |
| `retries` | `"2"` | Extra attempts on HTTP 5xx/429, timeouts, and network errors. |

## Outputs

| Output | Description |
|---|---|
| `score` | Launch-readiness score, 0–100, as returned by KansoShip. |
| `grade` | Letter grade returned by KansoShip (A–F). |
| `passed` | `true` if the gate passed, otherwise `false`. |
| `critical-count` | Number of checks with status `fail`. |
| `report-url` | Shareable scorecard: `https://kansoship.com/r/<share>` (falls back to `https://kansoship.com` if the scan returns no share token). Links from v1.0 (`/?r=<share>`) still redirect here. |
| `summary-markdown` | The Markdown written to the job summary. |
| `share` | The KansoShip share token for this scan, or empty if none was returned. *(new in v1.1.0)* |
| `badge-url` | Live SVG badge: `https://kansoship.com/api/badge?r=<share>`, or the shields.io badge URL if there is no share token. Empty if the scan could not run. *(new in v1.1.0)* |

### Exit codes

| Code | Meaning |
|---|---|
| 0 | Gate passed. |
| 1 | Scan completed, but the score is below `min-score` and/or critical checks failed with `fail-on-critical: true`. |
| 2 | The scan could not run: bad input, API error (e.g. `invalid_url`, `blocked_target`), or KansoShip unreachable after retries. |

## What you get

**Job summary / PR comment** (example from a live scan of `https://example.com`):

```md
## 🛡️ KansoShip Launch Guard

[![KansoShip Launch Readiness](https://kansoship.com/api/badge?r=...)](https://kansoship.com/r/...)

**❌ Failed** · Score **42/100** (grade **F**) · Target: https://example.com/

Gate: min-score `75`, fail-on-critical `true` · ✅ 4 passed · ⚠️ 4 warnings · ❌ 8 critical

### Category breakdown
| Category | Score | ✅ | ⚠️ | ❌ |
|---|---:|---:|---:|---:|
| Security & Secrets | 47% | 2 | 0 | 3 |
| Billing & Auth Hygiene | 67% | 1 | 2 | 0 |
| Launch & SEO Readiness | 37% | 1 | 1 | 2 |
| Japan Market / Legal | 0% | 0 | 0 | 3 |

### Findings (8 critical, 4 warnings)
| | Check | Category | Evidence |
|---|---|---|---|
| ❌ | Privacy policy (critical) | Japan Market / Legal | No privacy policy link found on the scanned page. |
| ... | ... | ... | ... |

> 🇯🇵 **Japan check:** No Tokushoho (特定商取引法) disclosure was detected. ...

📄 [Open the full shareable report on KansoShip](https://kansoship.com/r/...)
```

Since **v1.1.0**, the PR comment and job summary show the **live KansoShip SVG score badge** (`/api/badge?r=<share>`), and clicking it opens the **dynamic scorecard** (`/r/<share>`). If KansoShip returns no share token, the summary falls back to the v1.0 shields.io badge.

The PR comment is **idempotent**: the action looks for its hidden marker and updates that comment on later runs, so a PR never collects duplicate comments.

## Changelog

### v1.2.1

- Uses the score, grade, and category breakdown returned by the KansoShip scan API instead of computing them in the Action.
- Inputs, outputs, exit codes, and the PR comment format are unchanged from v1.2.0. The `@v1` major tag moves to this release.

### v1.2.0

- Runs on the Node 24 action runtime (`runs.using: node24` in `action.yml`), replacing Node 20.
- The `@v1` major tag was moved to v1.2.0. Workflows pinned to `@v1` pick up Node 24 and no longer emit GitHub's Node 20 deprecation warning.
- Inputs, outputs, exit codes, and the PR comment format are unchanged from v1.1.0.

### v1.1.0

- PR comments and job summaries now embed the live KansoShip SVG score badge: `[![KansoShip Launch Readiness](<api-base>/api/badge?r=<share>)](<report-url>)`.
- `report-url` (and the "Open the full shareable report" link) now points to the dynamic scorecard `<api-base>/r/<share>` instead of `<api-base>/?r=<share>`.
- New outputs `share` and `badge-url`. Existing outputs keep their names and meaning.
- No share token: unchanged shields.io badge and `<api-base>` report link.

## 🇯🇵 Japan / Tokushoho check

If you sell to customers in Japan, the Act on Specified Commercial Transactions (特定商取引法) requires a disclosure page (seller name, address, contact, price, payment timing, cancellation rules), linked from your footer and checkout. Launch Guard flags a missing disclosure as a critical finding and adds a Japan callout to the summary. KansoShip's Automated Launch Pack includes a bilingual EN/JP Tokushoho kit (early access).

## How it calls KansoShip

Launch Guard sends the scan target to KansoShip and uses the score, grade, and category results the API returns. It does not compute a score of its own.

- `POST {api-base}/api/scan` with JSON body `{ "url": "<target>" }`, the same endpoint the kansoship.com web scanner uses.
- Only public targets can be scanned. Private, local, and metadata addresses are blocked.
- If the scan cannot run, the Action fails with a message from KansoShip (for example an invalid or blocked URL).
- Very large GitHub repositories can exceed the upstream time limit. Scan the deployed site URL instead.

No API key is required for the free public scan.

## CLI (local dry run)

```bash
node action/index.js --url=https://kansoship.com
node action/index.js --url=https://example.com --min-score=40 --fail-on-critical=false
```

## Development

```bash
npm ci
npm run build   # bundles src/ -> action/index.js (committed)
npm test        # build + node --test
```

```
action.yml                 Action metadata (runs: node24, main: action/index.js)
action/index.js            Bundled, dependency-free entrypoint (committed)
action/package.json        Marks the bundle as CommonJS
src/                       Source: api, evaluate, summary, github (PR comments), inputs, main
scripts/build.mjs          Reproducible esbuild bundle
test/                      node:test suites + live response fixtures
badges/launch-ready.svg    Static README badge
examples/                  Copy-paste workflow
```

## License

MIT

---

# KansoShip Launch Guard（日本語）

[![launch guard: ready](badges/launch-ready.svg)](https://kansoship.com/?lang=ja)

**[KansoShip](https://kansoship.com/?lang=ja) の無料 16 項目の公開準備スキャンを CI で実行します。** プルリクエストごとに、公開 URL（プレビュー環境や本番環境）または公開 GitHub リポジトリをスキャンし、ジョブサマリーを出力します。PR コメントは 1 件だけを更新し続け、基準を満たさない場合はチェックを失敗させます。

KansoShip はセキュリティ、決済、公開準備、日本向け表記をもとにスコアを算出します。詳しい結果は [無料スキャン](https://kansoship.com/?lang=ja) で確認できます。

チェック対象は **セキュリティと秘密情報**、**課金と認証の衛生**、**公開と SEO の準備**、**日本市場と法務** の 4 分野です。**返金ポリシー** と **特定商取引法に基づく表記** のチェックも含まれます。チェックの根拠となる公開データは [KansoShip の検証ページ](https://kansoship.com/proof?lang=ja) で確認できます。

> **最新版は [v1.2.1](https://github.com/OnigiriMerchant/kansoship-launch-guard/releases/tag/v1.2.1) です。** スコア・評価・カテゴリ内訳は KansoShip の API が返し、`@v1` タグもこのリリースを指します。

## クイックスタート

`.github/workflows/kansoship-launch-guard.yml` を作成します（全文は [`examples/`](examples/.github/workflows/kansoship-launch-guard.yml) にあります）。

```yaml
name: KansoShip Launch Guard
on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read
  pull-requests: write   # PR コメントに必要

jobs:
  launch-guard:
    runs-on: ubuntu-latest
    steps:
      - uses: OnigiriMerchant/kansoship-launch-guard@v1
        with:
          url: https://your-app.example.com
          min-score: "75"
          fail-on-critical: "true"
          comment-on-pr: "true"
          language: ja
          github-token: ${{ github.token }}
```

## 入力

| 入力 | デフォルト | 説明 |
|---|---|---|
| `url` | `""` | スキャンする公開 URL。公開 GitHub リポジトリの URL も指定できます。 |
| `repo` | `${{ github.repository }}` | `url` が空のときだけスキャン対象になります。 |
| `min-score` | `"75"` | 合格に必要な最低スコア（0〜100）。 |
| `fail-on-critical` | `"true"` | `fail`（重大）のチェックが 1 件でもあれば失敗にします。 |
| `comment-on-pr` | `"true"` | `<!-- kansoship-launch-guard -->` マーカー付きの PR コメントを 1 件だけ作成・更新します。 |
| `api-base` | `"https://kansoship.com"` | KansoShip API のベース URL。 |
| `github-token` | `${{ github.token }}` | PR コメント用トークン（`pull-requests: write`）。 |
| `language` | `"en"` | `ja` にするとカテゴリ名とチェック名に日本語を併記します。 |

## 出力

| 出力 | 説明 |
|---|---|
| `score` | 公開準備スコア（0〜100）。KansoShip が返した値です。 |
| `grade` | KansoShip が返した評価（A〜F）。
| `passed` | 合格なら `true`。 |
| `critical-count` | `fail` のチェック数。 |
| `report-url` | 共有用スコアカードの URL（`https://kansoship.com/r/<share>`）。 |
| `summary-markdown` | ジョブサマリーに出力した Markdown。 |
| `share` | このスキャンの共有トークン（返されなかった場合は空）。 |
| `badge-url` | ライブ SVG バッジの URL（`https://kansoship.com/api/badge?r=<share>`）。 |

v1.1.0 から、PR コメントとジョブサマリーには **ライブの KansoShip SVG スコアバッジ** が表示され、クリックすると **動的スコアカード**（`/r/<share>`）が開きます。

## 🇯🇵 特定商取引法チェック

日本のお客様に販売する場合、特定商取引法に基づく表記（販売業者名、住所、連絡先、価格、支払時期、返品・解約条件など）を掲載し、フッターやチェックアウトからリンクする必要があります。Launch Guard は表記が見つからない場合に重大な指摘として表示し、サマリーに日本向けの注意書きを追加します。

- 無料の16項目Webスキャン: [kansoship.com（日本語）](https://kansoship.com/?lang=ja)
- Launch Guard の導入・セキュリティヘッダー・Stripe Webhook・特商法まで網羅したガイド本（¥1,000・第1〜2章は無料公開）: [個人開発Webアプリ 本番公開前チェックリスト（Zenn）](https://zenn.dev/kansoship/books/kansoship-launch-checklist)
