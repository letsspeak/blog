// アクセスの計測（Google アナリティクス 4）。
// 本番のホスト（blog.lsklab.com）で開かれたときだけ読み込む。手元の開発やプレビューでは何も送らない。
// 送るのは GA が自動で集めるもの（ページの表示、スクロール、外部リンクのクリックなど）だけで、
// こちらから名前を付けて送る出来事はない。
// 読者向けの説明は /privacy（src/pages/Privacy.tsx）。計測の内容を変えたら、そちらも直す。

// GA の管理画面（lsklab アカウント、プロパティ「letsspeak's Tech Blog」）が出す貼り付け用タグの ID
const GOOGLE_TAG_ID = "GTM-57HFT5PR";
// データストリーム blog.lsklab.com の測定 ID
export const GA_MEASUREMENT_ID = "G-EF9WNS88ZT";

const PRODUCTION_HOST = "blog.lsklab.com";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export function analyticsEnabled(): boolean {
  return window.location.hostname === PRODUCTION_HOST;
}

export function initAnalytics(): void {
  if (!analyticsEnabled() || window.gtag) return;
  window.dataLayer = window.dataLayer || [];
  // gtag は arguments をそのまま積む決まりなので、アロー関数にしない
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  window.gtag("js", new Date());
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(GOOGLE_TAG_ID)}`;
  document.head.appendChild(script);
}
