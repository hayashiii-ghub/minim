#!/usr/bin/env bash
# Rexの別のペインにいるAIへ頼みを送り、手が止まるまで待つ。jqが要る。
#   ask.sh send <block> ["<頼む文>"]   送って待つ。頼む文を省くと、標準入力から読む
#   ask.sh wait <block>                送らずに待つ（時間切れのあと、続けて待つとき）
#   ask.sh status <block>              今の状態と、それが変わった時刻
# 止まったときの状態を出す：done・idle（手が空いた）、blocked（許可か答えを待っている）、error。
# 送れる状態でない、届いたか確かめられない、時間切れのときは、0以外で終わる。
# 待つ長さはおよそASK_TIMEOUT秒（決めなければ1800）。
set -euo pipefail

usage() {
  sed -n '2,8s/^# \{0,1\}//p' "$0" >&2
  exit 2
}

# 相手は別のセッションにいることもあるので、どの操作も-sで相手のセッションを指す
status() {
  rex block call -s "$1" -b "$1" program_status |
    jq -r '[.records[] | select(.id == null)][0] | "\(.state) \(.updated_at)"'
}

# 一度止まってすぐ動き出すことがあるので、同じ状態が5回続いてから、止まったとみなす
settle() {
  local now='' last='' same=0 i
  for ((i = 0; i < $2; i++)); do
    now=$(status "$1") || return 1
    if [[ $now =~ ^(working|null)\  ]]; then
      same=0
    elif [[ $now == "$last" ]]; then
      same=$((same + 1))
    else
      same=1
    fi
    if ((same == 5)); then
      echo "${now%% *}"
      return
    fi
    last=$now
    sleep 1
  done
  echo "時間切れ（${now}）" >&2
  return 1
}

send() {
  local before now i
  settle "$1" 60 >/dev/null || true
  before=$(status "$1")
  if [[ ! $before =~ ^(idle|done|error)\  ]]; then
    echo "送っていない。相手の手が空いていない（${before}）" >&2
    return 1
  fi
  printf '%s' "$2" | rex send --submit -s "$1" -b "$1"
  # 前の回のdoneを今回の終わりと取り違えないよう、状態が新しくなるのを見てから待つ
  for ((i = 0; i < 30; i++)); do
    now=$(status "$1")
    if [[ $now != "$before" && ! $now =~ ^(idle|null)\  ]]; then
      settle "$1" "${ASK_TIMEOUT:-1800}"
      return
    fi
    sleep 1
  done
  echo "届いたか確かめられない（${now}）。送り直す前に、相手の画面を見る" >&2
  return 1
}

[[ -n ${2:-} ]] || usage
case $1 in
send)
  text=${3-$(cat)}
  [[ -n $text ]] || usage
  send "$2" "$text"
  ;;
wait) settle "$2" "${ASK_TIMEOUT:-1800}" ;;
status) status "$2" ;;
*) usage ;;
esac
