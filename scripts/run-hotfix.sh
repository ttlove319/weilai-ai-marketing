#!/bin/bash
# 后台运行 /hot 内容修复脚本（翻译 + 摘要），日志写 /tmp/hotfix3.log
# 注意：不要用管道读取长输出，用 nohup + 日志文件，避免 SSH 连接被 SIGTERM
set -u
APP=/www/wwwroot/www.weilai.wang
LOG=/tmp/hotfix3.log
cd "$APP" || exit 1

rm -f "$LOG"
setsid nohup npx tsx scripts/fix-hot-content.ts --concurrency=3 > "$LOG" 2>&1 < /dev/null &
disown 2>/dev/null || true

sleep 6
echo "=== 进程 ==="
ps -eo pid,etime,cmd | grep '[f]ix-hot-content' | head -5
echo "=== 日志开头 ==="
head -20 "$LOG" 2>/dev/null || echo "(日志尚未生成)"
