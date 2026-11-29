#!/usr/bin/env bash
# デプロイ用 IAM ユーザー（blog-deploy-user）のアクセスキーを入れ替える。
#
#   scripts/rotate-deploy-key.sh status      いまの鍵の本数と作成日を見る
#   scripts/rotate-deploy-key.sh create      新しい鍵を作り、GitHub Secrets と .env.aws.deploy に入れる
#   scripts/rotate-deploy-key.sh delete-old  新しい鍵でのデプロイを確かめたあと、古い鍵を消す
#
# 鍵の値は画面に出さない（出すのは鍵 ID の末尾 4 桁だけ）。
# 構築用ユーザーの認証情報 .env.aws.setup を使う。このユーザーには鍵の無効化の権限がないので、
# 古い鍵は「無効化して様子を見る」ではなく、デプロイの成功を確かめてから消す。
set -euo pipefail

USER_NAME="blog-deploy-user"
REPO="letsspeak/blog"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SETUP_ENV="$ROOT/.env.aws.setup"
DEPLOY_ENV="$ROOT/.env.aws.deploy"

die() { echo "中止: $*" >&2; exit 1; }
tail4() { printf '…%s' "${1: -4}"; }

[ -f "$SETUP_ENV" ] || die ".env.aws.setup がありません"
set -a
# shellcheck disable=SC1090
. "$SETUP_ENV"
set +a

list_keys() {
  aws iam list-access-keys --user-name "$USER_NAME" \
    --query 'AccessKeyMetadata[].[AccessKeyId,Status,CreateDate]' --output text
}

show_status() {
  list_keys | while IFS=$'\t' read -r id status created; do
    echo "  $(tail4 "$id")  $status  $created"
  done
}

current_deploy_id() {
  [ -f "$DEPLOY_ENV" ] || return 0
  sed -n 's/^AWS_ACCESS_KEY_ID=//p' "$DEPLOY_ENV" | head -1
}

case "${1:-}" in
  status)
    echo "$USER_NAME の鍵:"
    show_status
    ;;

  create)
    count="$(list_keys | grep -c . || true)"
    [ "$count" = "1" ] || die "鍵が $count 本あります（1 本のときだけ作れます）。status で確かめてください"

    out="$(aws iam create-access-key --user-name "$USER_NAME" \
      --query 'AccessKey.[AccessKeyId,SecretAccessKey]' --output text)"
    new_id="${out%%$'\t'*}"
    new_secret="${out#*$'\t'}"
    [ -n "$new_id" ] && [ -n "$new_secret" ] && [ "$new_id" != "$new_secret" ] || die "鍵の取得に失敗しました"

    # 先に手元へ残す（このあとの登録が失敗しても、鍵を失わないように）
    region="$(sed -n 's/^AWS_DEFAULT_REGION=//p' "$DEPLOY_ENV" 2>/dev/null | head -1)"
    umask 077
    tmp="$(mktemp "$ROOT/.env.aws.deploy.XXXXXX")"
    {
      echo "# デプロイ用ユーザー（${USER_NAME}）の認証情報。$(date +%Y-%m-%d) に入れ替え"
      echo "AWS_ACCESS_KEY_ID=$new_id"
      echo "AWS_SECRET_ACCESS_KEY=$new_secret"
      echo "AWS_DEFAULT_REGION=${region:-ap-northeast-1}"
    } > "$tmp"
    mv -f "$tmp" "$DEPLOY_ENV"

    printf '%s' "$new_id" | gh secret set AWS_ACCESS_KEY_ID -R "$REPO"
    printf '%s' "$new_secret" | gh secret set AWS_SECRET_ACCESS_KEY -R "$REPO"

    echo "新しい鍵 $(tail4 "$new_id") を作り、GitHub Secrets と .env.aws.deploy に入れました。"
    echo "古い鍵はまだ有効です。デプロイを 1 回通してから delete-old を実行してください。"
    show_status
    ;;

  delete-old)
    keep="$(current_deploy_id)"
    [ -n "$keep" ] || die ".env.aws.deploy から、残す鍵の ID を読めません"
    ids="$(list_keys | cut -f1)"
    count="$(printf '%s\n' "$ids" | grep -c . || true)"
    [ "$count" = "2" ] || die "鍵が $count 本です（2 本のときだけ消せます）。status で確かめてください"
    printf '%s\n' "$ids" | grep -qx "$keep" || die "残す鍵 $(tail4 "$keep") が IAM に見つかりません"

    old="$(printf '%s\n' "$ids" | grep -vx "$keep")"
    aws iam delete-access-key --user-name "$USER_NAME" --access-key-id "$old"
    echo "古い鍵 $(tail4 "$old") を消しました。残っている鍵:"
    show_status
    ;;

  *)
    echo "使い方: $0 status | create | delete-old" >&2
    exit 2
    ;;
esac
