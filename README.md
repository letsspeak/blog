# letsspeak's Tech Blog

技術ブログサイト - React + TypeScript + Vite で構築され、AWS S3 + CloudFront で配信されています。

🌐 **ライブサイト**: https://blog.lsklab.com

## 🚀 開発・デプロイ

### ローカル開発

#### 基本の開発サーバー
```bash
npm install
npm run dev
```

#### 記事変更も自動反映する開発サーバー（推奨）
```bash
npm run dev:watch
```

**機能:**
- **Reactコンポーネントの変更**: 自動ホットリロード
- **記事（Markdown）ファイルの変更**: 自動再ビルド & 反映
- **記事ファイルの追加・削除**: 自動検出 & ビルド

**監視対象:**
- `articles/**/*.md` - すべての記事ファイル
- `src/**/*.{ts,tsx}` - Reactコンポーネント

**使用例:**
1. ターミナルで `npm run dev:watch` を実行
2. ブラウザで http://localhost:5173 を開く
3. 記事ファイルを編集・保存
4. 自動的にビルドされてブラウザに反映

**コンソール出力例:**
```
📖 記事ファイルの監視を開始しています...
📝 記事ファイルが変更されました: articles/2025-06/example.md
🔄 記事の変更を検出しました。再ビルド中...
✅ 記事のビルドが完了しました！
```

### ビルド
```bash
npm run build
```

### デプロイ
`main`ブランチへのpushで自動的にAWS S3にデプロイされます。

- HTML、記事一覧の JSON、画像は、ブラウザが毎回サーバーに確かめる指定（`max-age=0, s-maxage=3600`）で配ります。記事を足すと、開き直すだけで反映されます。JS と CSS はファイル名に版が入るので長く持たせます
- 記事ごとのカード用ページは拡張子のない HTML なので、ワークフローの中で `Content-Type: text/html` を指定して別に上げています
- `robots.txt` は `public/` に置き、`sitemap.xml` はビルドで記事一覧から書き出します

### デプロイ用アクセスキーの入れ替え
年に 1 回を目安に入れ替えます。鍵の値は画面に出ません。

```bash
scripts/rotate-deploy-key.sh status      # いまの鍵を見る
scripts/rotate-deploy-key.sh create      # 新しい鍵を作り、GitHub Secrets と .env.aws.deploy に入れる
# main に push してデプロイが通るのを確かめてから
scripts/rotate-deploy-key.sh delete-old  # 古い鍵を消す
```

### 開発時のトラブルシューティング

#### 記事が反映されない場合
```bash
# 手動で記事を再ビルド
npm run build:articles

# 開発サーバーを再起動
# Ctrl+C で停止後
npm run dev:watch
```

#### ポートが使用中の場合
```bash
# 別のポートで開発サーバーを起動
npm run dev -- --port 3000
```

#### 記事監視が動作しない場合
- `articles/` ディレクトリ内の `.md` ファイルのみが監視対象
- ファイル保存時に権限エラーが出る場合は、ファイルの書き込み権限を確認

## 📝 記事の書き方

### 記事ファイルの作成
```
articles/YYYY-MM/YYYY-MM-DD-article-title.md
```

### Front Matter
```yaml
---
title: "記事タイトル"
date: "2025-06-15"
tags: [tag1, tag2, tag3]
---
```

任意で `description`（カードと検索結果に出る説明文）と `image`（カードの画像。`/images/...` のパス）を書けます。書かなければ、説明は最初の段落、画像は本文の最初の画像になります。

### SNS のカード（OGP）
X や Slack に記事の URL を貼ったときのカードは、ビルドで作る記事ごとのページ（`dist/posts/YYYY-MM/<slug>`）から読まれます。公開の前に、このファイルの `og:title`、`og:description`、`og:image` を見て確かめてください。本文に画像のない記事は、ブログ共通の画像（`public/images/og-default.jpg`）のカードになります。

## 📸 画像をブログ記事に貼る方法

### 基本的な手順

1. **画像を配置**: `public/images/` フォルダに画像ファイルを配置
2. **Markdownで記述**: 記事内で以下のように記述

```markdown
![画像の説明文](/images/your-image.png)
```

### 使用例

#### 基本的な画像表示
```markdown
![スクリーンショット](/images/screenshot.png)
```

#### サイズ指定が必要な場合
```html
<img src="/images/large-image.jpg" alt="大きな画像" width="500" />
```

#### レスポンシブ画像
```html
<img src="/images/responsive.jpg" alt="レスポンシブ画像" style="max-width: 100%; height: auto;" />
```

### ファイル配置の推奨構造

```
public/
├── images/
│   ├── screenshots/
│   │   └── dashboard-view.png
│   ├── diagrams/
│   │   └── system-architecture.svg
│   └── photos/
│       └── team-photo.jpg
```

### 対応画像形式

- **PNG** - スクリーンショット、透過画像に最適
- **JPEG** - 写真に最適  
- **SVG** - ベクター画像、アイコンに最適
- **WebP** - 高圧縮・高画質（モダンブラウザ対応）

### ファイル名の注意点

- **小文字** + **ハイフン区切り** を推奨
  - ❌ `MyScreenShot.PNG`
  - ✅ `my-screenshot.png`
- **日本語ファイル名は避ける** - URLで問題が起こる可能性
- **スペースは使わない** - アンダースコアかハイフンを使用

## 🛠 技術構成

- **フロントエンド**: React 18 + TypeScript + Vite
- **スタイリング**: Tailwind CSS + Tailwind Typography
- **ルーティング**: React Router v6
- **ビルド**: カスタムMarkdown処理 + Vite
- **デプロイ**: GitHub Actions → AWS S3 + CloudFront
- **ドメイン**: Route 53 + ACM SSL証明書

## 📁 プロジェクト構造

```
├── articles/           # Markdown記事ファイル
├── src/
│   ├── components/     # Reactコンポーネント
│   ├── pages/         # ページコンポーネント
│   └── main.tsx       # エントリーポイント
├── scripts/           # ビルド・開発用スクリプト
│   ├── build-articles.ts  # Markdown→HTML変換
│   └── watch-articles.js  # ファイル監視
├── public/
│   └── images/        # 画像ファイル
├── docs/
│   ├── aws/           # AWS設定ファイル
│   └── specifications/ # プロジェクト仕様
└── dist/              # ビルド出力（S3にデプロイ）
```

## 💬 AI との対話記事

ChatGPT の共有リンクから対話を取り込んで記事にできます。発言は編集せず、表示用の記号の除去だけを行います。

```bash
npx tsx scripts/import-chatgpt-share.ts \
  --url https://chatgpt.com/share/<id> \
  --date 2026-08-09 --slug my-dialogue --title "記事タイトル" --tags ai-dialogue,chatgpt
```

生成された `articles/YYYY-MM/YYYY-MM-DD-<slug>.md` の冒頭コメントを短い序文と注記に置き換えれば完成です。
本文は `::: user` / `::: assistant` ブロックで、ビルド時に発言者アイコン付きの吹き出しになります。
元ログの Markdown は `/articles/YYYY-MM/<slug>.md` でも配信されます。

- 長い脱線を省く場合は、その位置に `::: omitted` 〜 `:::` ブロックを置き、省略した範囲と理由を書きます（発言の書き換えはしない）
- 取り込みは fetch で中身が取れないとき curl に切り替えます。ブラウザで保存した HTML を `--html saved.html` で渡すこともできます
- ChatGPT の UI ウィジェット（出典マーカー、リンク、グラフなど）は素の Markdown に戻します。グラフは数値の表になります
- `\[ ... \]` / `\( ... \)` の LaTeX は KaTeX で描画されます
- 記事冒頭に元ツイートを見せたいときは `<figure class="tweet-card">` を使います（例: `articles/2026-11/2026-11-19-f-vs-x-contrast.md`）

## 📊 アクセス解析

Google アナリティクス 4 を使っています（GA のアカウント `lsklab`、プロパティ `letsspeak's Tech Blog`）。

- `src/analytics.ts` が、本番のホスト（blog.lsklab.com）で開かれたときだけタグを読み込みます。手元の開発やプレビューでは何も送りません
- 送るのは GA が自動で集めるものだけです（ページの表示、スクロール、外部リンクのクリックなど）
- 読者向けの説明は `/privacy`（`src/pages/Privacy.tsx`）にあり、フッターから案内しています。計測の内容を変えたら、このページも直します

### pulse への定義

利用状況をまとめて見るしくみ（pulse、別のリポジトリ）に渡す定義を `pulse/blog.yml` に置いています。正本はこのリポジトリで、pulse の側が取り込みます。

- 数えているのは、GA の共通の項目と、記事ごとの開かれた回数（`article_views`）です。ブログのコードは関わりません
- 何を数えるかは本人が決めます。ファイルを変えたら pulse の担当に伝えます。項目の名前は変えず、使い回しません

## 🎨 デザインシステム

- **フォント**: Inter（本文）+ JetBrains Mono（コード）
- **配色**: 目に優しいニュートラルカラーパレット
- **タイポグラフィ**: 技術ブログに最適化された可読性
- **レスポンシブ**: モバイル・タブレット・デスクトップ対応
