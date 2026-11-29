import { promises as fs } from "fs";
import path from "path";
import matter from "gray-matter";
import { marked } from "marked";
import katex from "katex";

const SRC = "articles";
const DST = "dist/articles";          // プロダクション用
const DEV_DST = "public/articles";    // 開発用
const INDEX = "dist/posts-index.json"; // プロダクション用メタ情報
const DEV_INDEX = "public/posts-index.json"; // 開発用メタ情報

type PostMeta = {
  title: string;
  date: string;
  slug: string;
  path: string;
  tags?: string[];
  type?: "dialogue";
  source?: string;
  model?: string;
  dialogueDate?: string;
  raw?: string; // 元ログ（Markdown）のパス
};

// 対話記事の発言者。front-matter の speakers で上書きできる
const DEFAULT_SPEAKERS: Record<string, { name: string; avatar: string }> = {
  user: { name: "letsspeak", avatar: "/images/characters/letsspeak.png" },
  assistant: { name: "チャッピー", avatar: "/images/characters/chappy.svg" },
};

const walk = async (dir: string): Promise<string[]> => {
  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    const files = await Promise.all(entries.map(e => {
      const res = path.resolve(dir, e.name);
      return e.isDirectory() ? walk(res) : res;
    }));
    return files.flat();
  } catch (error) {
    console.error(`Error walking directory ${dir}:`, error);
    return [];
  }
};

/**
 * CommonMark の強調は「**…」**み」のように閉じ記号の直前が約物で直後に文字が続くと
 * 認識されない（日本語で頻発）。コード以外の部分で **…** を <strong> に直接変換して補う。
 */
function fixCjkStrong(src: string): string {
  // フェンスコードブロックとインラインコードは触らない
  return src
    .split(/(```[\s\S]*?```|~~~[\s\S]*?~~~)/)
    .map((seg, i) => {
      if (i % 2 === 1) return seg;
      return seg
        .split(/(`[^`\n]*`)/)
        .map((part, j) => (j % 2 === 1 ? part : part.replace(/\*\*(?=\S)([^*\n]+?)(?<=\S)\*\*/g, "<strong>$1</strong>")))
        .join("");
    })
    .join("");
}

/** `\[...\]`（別行）と `\(...\)`（行内）の LaTeX を KaTeX で HTML にする。コードブロック内は触らない */
function renderMath(src: string): string {
  const tex = (expr: string, displayMode: boolean) =>
    katex.renderToString(expr.trim(), { displayMode, throwOnError: false, output: "html" });
  return src.split(/(```[\s\S]*?```|~~~[\s\S]*?~~~|`[^`\n]*`)/).map((seg, i) => {
    if (i % 2 === 1) return seg;
    return seg
      .replace(/\\\[([\s\S]+?)\\\]/g, (_m, e: string) => tex(e, true))
      .replace(/\\\(([\s\S]+?)\\\)/g, (_m, e: string) => tex(e, false));
  }).join("");
}

const md = (s: string) => marked.parse(renderMath(fixCjkStrong(s)), { async: false }) as string;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

/**
 * `::: user` / `::: assistant` 〜 `:::` のブロックを発言者付きの HTML に変換する。
 * `::: omitted` 〜 `:::` は「ここは省略した」という注記（省略した範囲と理由を書く）。
 * ブロック外は通常の Markdown として扱う。
 */
function renderDialogue(content: string, speakers: Record<string, { name: string; avatar: string }>): string {
  const lines = content.split("\n");
  const out: string[] = [];
  let buf: string[] = [];
  let role: string | null = null;
  const flush = () => {
    const text = buf.join("\n").trim();
    buf = [];
    if (!text) return;
    if (role === "omitted") {
      out.push(`<aside class="dialogue-omitted">${md(text)}</aside>`);
    } else if (role) {
      const sp = speakers[role] ?? { name: role, avatar: "" };
      out.push(
        `<section class="dialogue-turn dialogue-turn--${role}">` +
          `<div class="dialogue-turn__speaker">` +
            (sp.avatar ? `<img class="dialogue-turn__avatar" src="${esc(sp.avatar)}" alt="" width="40" height="40">` : "") +
            `<span class="dialogue-turn__name">${esc(sp.name)}</span>` +
          `</div>` +
          `<div class="dialogue-turn__body">${md(text)}</div>` +
        `</section>`
      );
    } else {
      out.push(md(text));
    }
  };
  for (const line of lines) {
    const open = line.match(/^:::\s*(user|assistant|omitted)\s*$/);
    if (open) { flush(); role = open[1]; continue; }
    if (/^:::\s*$/.test(line) && role) { flush(); role = null; continue; }
    buf.push(line);
  }
  flush();
  return out.join("\n");
}

// ---- SNS のカード（OGP）用の、記事ごとのページ ----
// X などのクローラーは JavaScript を動かさないので、記事の URL に置く HTML そのものに
// タイトル、説明、画像を書いておく必要がある。dist/index.html の head の一部を記事の内容に
// 差し替えたものを、記事の URL と同じパス（拡張子なし）に書き出す。中身は同じ SPA なので、
// 人が開いたときの動きは変わらない。拡張子がないので、S3 へはデプロイ時に text/html を指定して上げる。
const SITE_URL = "https://blog.lsklab.com";
const SITE_NAME = "letsspeak's Tech Blog";
const SHELL = "dist/index.html";
const SHARE_DST = "dist/posts";
const FALLBACK_IMAGE = "/images/characters/letsspeak.png";

type ShareInfo = { rel: string; slug: string; title: string; date: string; description: string; image: string | null };

function escapeAttr(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// 記事の冒頭の文章から説明文を作る（ツイート風カードと、対話の発言より前だけを見る）
function describe(html: string): string {
  const lead = html.replace(/<figure[\s\S]*?<\/figure>/g, "").split('<div class="dialogue-turn')[0];
  const firstPara = lead.match(/<p>([\s\S]*?)<\/p>/g) ?? [];
  const text = firstPara
    .map(p => p.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim())
    .filter(t => t.length >= 20)[0] ?? "";
  return text.length > 110 ? `${text.slice(0, 109)}…` : text;
}

// 記事の中の最初の画像（発言者のアイコンと SVG は除く）
function firstImage(html: string): string | null {
  for (const m of html.matchAll(/<img[^>]+src="([^"]+)"/g)) {
    const src = m[1];
    if (src.startsWith("/images/characters/") || /\.svg(\?|$)/.test(src)) continue;
    return src;
  }
  return null;
}

async function writeSharePages(infos: ShareInfo[]): Promise<void> {
  let shell: string;
  try {
    shell = await fs.readFile(SHELL, "utf8");
  } catch {
    return; // vite build の前（npm run dev など）は書き出さない
  }
  const block = /<!-- head:start[\s\S]*?<!-- head:end -->/;
  if (!block.test(shell)) throw new Error(`${SHELL} に head:start / head:end の目印がありません`);
  for (const info of infos) {
    const url = `${SITE_URL}/posts/${info.rel}/${info.slug}`;
    const image = info.image ?? FALLBACK_IMAGE;
    const absImage = image.startsWith("http") ? image : `${SITE_URL}${image}`;
    const description = info.description || `${SITE_NAME} の記事`;
    const head = [
      `<title>${escapeAttr(info.title)} | ${SITE_NAME}</title>`,
      `<meta name="description" content="${escapeAttr(description)}" />`,
      `<link rel="canonical" href="${url}" />`,
      `<meta property="og:type" content="article" />`,
      `<meta property="og:site_name" content="${escapeAttr(SITE_NAME)}" />`,
      `<meta property="og:title" content="${escapeAttr(info.title)}" />`,
      `<meta property="og:description" content="${escapeAttr(description)}" />`,
      `<meta property="og:url" content="${url}" />`,
      `<meta property="og:image" content="${escapeAttr(absImage)}" />`,
      `<meta property="og:locale" content="ja_JP" />`,
      `<meta name="twitter:card" content="${info.image ? "summary_large_image" : "summary"}" />`,
    ].join("\n    ");
    const outDir = path.join(SHARE_DST, info.rel);
    await fs.mkdir(outDir, { recursive: true });
    await fs.writeFile(path.join(outDir, info.slug), shell.replace(block, () => head));
  }
}

// 検索エンジン向けの sitemap.xml（トップ、記事、アクセス解析についてのページ）。
// public/robots.txt から参照している
async function writeSitemap(infos: ShareInfo[]): Promise<void> {
  try {
    await fs.access(SHELL);
  } catch {
    return; // vite build の前は書き出さない
  }
  const posts = [...infos].sort((a, b) => b.date.localeCompare(a.date));
  const latest = posts[0]?.date;
  const entry = (loc: string, lastmod?: string) =>
    `  <url><loc>${escapeAttr(loc)}</loc>${lastmod ? `<lastmod>${escapeAttr(lastmod)}</lastmod>` : ""}</url>`;
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    entry(`${SITE_URL}/`, latest),
    ...posts.map(p => entry(`${SITE_URL}/posts/${p.rel}/${p.slug}`, /^\d{4}-\d{2}-\d{2}$/.test(p.date) ? p.date : undefined)),
    entry(`${SITE_URL}/privacy`),
    "</urlset>",
    "",
  ].join("\n");
  await fs.writeFile("dist/sitemap.xml", xml);
}

(async () => {
  try {
    const mdFiles = (await walk(SRC)).filter(f => f.endsWith(".md"));
    const index: PostMeta[] = [];
    const shareInfos: ShareInfo[] = [];

    await fs.mkdir(DST, { recursive: true });
    await fs.mkdir(DEV_DST, { recursive: true });

    for (const file of mdFiles) {
      try {
        const raw = await fs.readFile(file, "utf8");
        const { data, content } = matter(raw);
        const isDialogue = data.type === "dialogue";
        const speakers = { ...DEFAULT_SPEAKERS, ...(data.speakers ?? {}) };
        const html = isDialogue ? renderDialogue(content, speakers) : md(content);
        const slug = path.basename(file, ".md");
        const rel = path.relative(SRC, path.dirname(file));
        const outDir = path.join(DST, rel);
        const devOutDir = path.join(DEV_DST, rel);

        await fs.mkdir(outDir, { recursive: true });
        await fs.mkdir(devOutDir, { recursive: true });
        await fs.writeFile(path.join(outDir, `${slug}.html`), html);
        await fs.writeFile(path.join(devOutDir, `${slug}.html`), html);

        const meta: PostMeta = {
          title: data.title ?? slug,
          date: data.date ?? slug.slice(0, 10),
          slug,
          path: `${rel}/${slug}.html`,
          ...(Array.isArray(data.tags) && data.tags.length > 0 ? { tags: data.tags.map(String) } : {}),
        };

        if (isDialogue) {
          // 元ログを Markdown のまま配信する（人にも機械にも読める形で残す）
          await fs.writeFile(path.join(outDir, `${slug}.md`), raw);
          await fs.writeFile(path.join(devOutDir, `${slug}.md`), raw);
          Object.assign(meta, {
            type: "dialogue",
            ...(data.source ? { source: String(data.source) } : {}),
            ...(data.model ? { model: String(data.model) } : {}),
            ...(data.dialogue_date ? { dialogueDate: String(data.dialogue_date) } : {}),
            raw: `${rel}/${slug}.md`,
          });
        }
        index.push(meta);
        shareInfos.push({
          rel,
          slug,
          title: meta.title,
          date: meta.date,
          description: data.description ? String(data.description) : describe(html),
          image: data.image ? String(data.image) : firstImage(html),
        });
      } catch (error) {
        console.error(`Error processing file ${file}:`, error);
      }
    }

    await fs.writeFile(INDEX, JSON.stringify(index, null, 2));
    await fs.writeFile(DEV_INDEX, JSON.stringify(index, null, 2));
    await writeSharePages(shareInfos);
    await writeSitemap(shareInfos);
    console.log(`Successfully processed ${mdFiles.length} markdown files`);
  } catch (error) {
    console.error("Fatal error:", error);
    process.exit(1);
  }
})();
