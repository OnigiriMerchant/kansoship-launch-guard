// Display labels and check-to-category mapping for the job summary.
// Scoring is performed by the KansoShip API.
export const PILLARS = ["security", "billing", "launch", "japan"];

export const CHECKS = {
  https: { pillar: "security" },
  hsts: { pillar: "security" },
  csp: { pillar: "security" },
  browserHeaders: { pillar: "security" },
  secrets: { pillar: "security" },
  stripe: { pillar: "billing" },
  dataAccess: { pillar: "billing" },
  apiHygiene: { pillar: "billing" },
  titleMeta: { pillar: "launch" },
  openGraph: { pillar: "launch" },
  crawlFiles: { pillar: "launch" },
  faviconViewport: { pillar: "launch" },
  privacy: { pillar: "japan" },
  terms: { pillar: "japan" },
  refund: { pillar: "japan" },
  tokushoho: { pillar: "japan" },
};

export const TITLES = {
  en: {
    pillars: {
      security: "Security & Secrets",
      billing: "Billing & Auth Hygiene",
      launch: "Launch & SEO Readiness",
      japan: "Japan Market / Legal",
    },
    checks: {
      https: "HTTPS everywhere",
      hsts: "HSTS",
      csp: "Content Security Policy",
      browserHeaders: "Browser isolation headers",
      secrets: "Secrets stay off the client",
      stripe: "Billing webhook and checkout hygiene",
      dataAccess: "Data access controls",
      apiHygiene: "API auth and error hygiene",
      titleMeta: "Title and meta description",
      openGraph: "Open Graph tags",
      crawlFiles: "robots.txt and sitemap",
      faviconViewport: "Favicon and mobile viewport",
      privacy: "Privacy policy",
      terms: "Terms of service",
      refund: "Refund policy",
      tokushoho: "Tokushoho / 特定商取引法",
    },
  },
  ja: {
    pillars: {
      security: "セキュリティと秘密情報",
      billing: "課金と認証の衛生",
      launch: "公開と SEO の準備",
      japan: "日本市場と法務",
    },
    checks: {
      https: "HTTPS の徹底",
      hsts: "HSTS",
      csp: "Content Security Policy",
      browserHeaders: "ブラウザ分離ヘッダー",
      secrets: "秘密情報をクライアントに出さない",
      stripe: "課金 webhook とチェックアウト",
      dataAccess: "データアクセス制御",
      apiHygiene: "API の認証とエラー処理",
      titleMeta: "title と meta description",
      openGraph: "Open Graph タグ",
      crawlFiles: "robots.txt と sitemap",
      faviconViewport: "favicon と viewport",
      privacy: "プライバシーポリシー",
      terms: "利用規約",
      refund: "返金ポリシー",
      tokushoho: "特定商取引法に基づく表記",
    },
  },
};

// Error codes returned by POST /api/scan as {"error": "<code>"}.
export const API_ERRORS = {
  invalid_url: "Enter a public http(s) URL or a GitHub repository URL.",
  blocked_target:
    "That target is blocked. Private, local, and metadata addresses cannot be scanned.",
  fetch_failed:
    "The target could not be fetched. Check that it is public and try again.",
  github_not_found: "That GitHub repository was not found or is not public.",
  github_private:
    "Private repositories need Pro. KansoShip scans public repos only.",
  github_rate_limited:
    "GitHub rate-limited unauthenticated requests. Retry later.",
  payload_too_large: "The request is too large.",
  rate_limited:
    "Too many scans from this network. Wait a few minutes and try again.",
  bad_request: "The scan request was not valid.",
};
