#!/usr/bin/env bash
set -euo pipefail

if [ ! -f .env ]; then
  if [ -f initial-dataset/system/.env.example ]; then
    cp initial-dataset/system/.env.example .env
    echo ".env 已从 initial-dataset/system/.env.example 生成，请编辑后再继续使用。"
  else
    echo "缺少 .env 且找不到 initial-dataset/system/.env.example"
    exit 1
  fi
fi

npm ci
npx prisma generate
echo "安装完成"

