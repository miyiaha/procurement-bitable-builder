#!/usr/bin/env bash
# ci-local.sh — 本地等价跑一遍 .github/workflows/skill-ci.yml
# 用途：没有远端 runner 或不想等排队时，验证「干净检出 + Node 20 + bash scripts/test.sh」这条链路是否成立。
# 与 CI 的差别只有两点：用本机 Node（需 ≥20）代替 setup-node；用临时目录复制代替 actions/checkout。
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
if [ "$NODE_MAJOR" -lt 20 ]; then
  echo "✗ 本机 Node 主版本为 $NODE_MAJOR，CI 使用 20，请升级后重跑" >&2
  exit 1
fi
echo "==> 等价环境：Node $(node -v)（CI 为 20.x）"

# 模拟 actions/checkout：只复制会被提交的内容，不带任何本地未跟踪文件
mkdir -p "$WORK/repo"
( cd "$ROOT" && tar --exclude=.git --exclude=node_modules -cf - . ) | ( cd "$WORK/repo" && tar -xf - )
echo "==> 干净检出：$WORK/repo（$(find "$WORK/repo" -type f | wc -l) 个文件）"

cd "$WORK/repo"
bash scripts/test.sh
echo "==> ci-local 通过：与 .github/workflows/skill-ci.yml 同一命令、同一目录结构"
