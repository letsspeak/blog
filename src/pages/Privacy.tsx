import { useEffect } from "react";
import Layout from "../components/Layout";

export default function Privacy() {
  useEffect(() => {
    document.title = "アクセス解析について | letsspeak's Tech Blog";
    return () => {
      document.title = "letsspeak's Tech Blog";
    };
  }, []);

  return (
    <Layout>
      <div className="max-w-3xl mx-auto">
        <article className="prose prose-neutral max-w-none">
          <h1>アクセス解析について</h1>
          <p>
            このブログは、どの記事がどのくらい読まれているかを知るために、Google
            アナリティクス（Google LLC のアクセス解析サービス）を使っています。
          </p>

          <h2>送られる情報</h2>
          <p>ページを開くと、読んでいる方のブラウザから Google に次の情報が送られます。</p>
          <ul>
            <li>開いたページの URL とタイトル、どのページから来たか</li>
            <li>ブラウザと OS の種類、画面の大きさ、言語の設定</li>
            <li>IP アドレスをもとにした、おおよその地域（国や都道府県の単位）</li>
            <li>ページを下まで読んだか、外部サイトへのリンクを押したか</li>
          </ul>
          <p>
            同じブラウザからのアクセスを見分けるために、Google アナリティクスは Cookie
            を使います。名前やメールアドレスなど、個人を特定する情報をこちらから送ることはありません。このブログにログインやコメントの機能はなく、集めた情報を特定の個人と結び付けることもしません。
          </p>

          <h2>使いみち</h2>
          <p>
            記事ごとの閲覧数や流入元を見て、ブログの内容を良くするためだけに使います。広告の配信には使っていません。
          </p>

          <h2>計測を止めたいとき</h2>
          <ul>
            <li>
              Google が配っている
              <a href="https://tools.google.com/dlpage/gaoptout?hl=ja" target="_blank" rel="noopener noreferrer">
                Google アナリティクス オプトアウト アドオン
              </a>
              をブラウザに入れると、このブログを含むすべてのサイトで計測されなくなります。
            </li>
            <li>ブラウザの設定で Cookie を無効にする、広告や計測をブロックする機能を使う、という方法でも止められます。</li>
          </ul>
          <p>
            Google がデータをどう扱うかは、
            <a href="https://policies.google.com/technologies/partner-sites?hl=ja" target="_blank" rel="noopener noreferrer">
              Google のサービスを使用するサイトやアプリから収集した情報の Google による使用
            </a>
            と
            <a href="https://policies.google.com/privacy?hl=ja" target="_blank" rel="noopener noreferrer">
              Google のプライバシー ポリシー
            </a>
            に書かれています。
          </p>

          <h2>問い合わせ</h2>
          <p>
            このページの内容について聞きたいことがあれば、ページ下のリンクから連絡してください。
          </p>
          <p className="text-sm text-neutral-500">制定: 2026 年 11 月 29 日</p>
        </article>
      </div>
    </Layout>
  );
}
