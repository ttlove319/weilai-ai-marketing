#!/bin/bash
set -Eeuo pipefail

RED=$'\033[0;31m'
GREEN=$'\033[0;32m'
YELLOW=$'\033[1;33m'
NC=$'\033[0m'

log() { printf "%s\n" "$*"; }
info() { log "${GREEN}[INFO]${NC} $*"; }
warn() { log "${YELLOW}[WARN]${NC} $*"; }
error() { log "${RED}[ERROR]${NC} $*"; }
die() { error "$*"; exit 1; }

usage() {
  cat <<'EOF'
Usage: ./sitectl.sh [--base-dir DIR] <command> [args]

Commands:
  sites                         列出所有站点
  port <siteId>                 查看站点绑定端口
  status [siteId]               查看状态（默认所有站点）
  start <siteId>                启动站点（pm2）
  restart <siteId>              重启站点（pm2，带 --update-env）
  stop <siteId>                 停止站点（pm2）
  logs <siteId> [--lines N]      查看站点日志（pm2）
  health <siteId>               健康检查（调用 /api/health）

Notes:
  - 站点进程名固定为: weilai2-<siteId>，namespace 固定为: weilai2
  - 端口绑定文件: <base-dir>/sites/.ports
EOF
}

BASE_DIR=""
LINES="200"

while [[ $# -gt 0 ]]; do
  case "$1" in
    -h|--help) usage; exit 0;;
    --base-dir) BASE_DIR="${2:-}"; shift 2;;
    --lines) LINES="${2:-}"; shift 2;;
    *) break;;
  esac
done

if [[ -z "${BASE_DIR}" ]]; then
  if [[ -d "/opt/weilai2" ]]; then
    BASE_DIR="/opt/weilai2"
  elif [[ -n "${HOME:-}" && -d "${HOME}/weilai2" ]]; then
    BASE_DIR="${HOME}/weilai2"
  else
    BASE_DIR="$(pwd)"
  fi
fi

PORTS_FILE="${BASE_DIR}/sites/.ports"
SITES_DIR="${BASE_DIR}/sites"
NAMESPACE="weilai2"

need_cmd() { command -v "$1" >/dev/null 2>&1 || die "缺少命令: $1"; }

list_sites() {
  if [[ -d "${SITES_DIR}" ]]; then
    find "${SITES_DIR}" -maxdepth 1 -mindepth 1 -type d -printf "%f\n" 2>/dev/null | sort
    return 0
  fi
  return 0
}

site_port() {
  local site_id="$1"
  [[ -f "${PORTS_FILE}" ]] || return 1
  awk -v s="${site_id}" '$1==s {print $2; exit 0}' "${PORTS_FILE}"
}

pm2_name() {
  local site_id="$1"
  printf "weilai2-%s" "${site_id}"
}

site_env_file() {
  local site_id="$1"
  printf "%s/%s/.env" "${SITES_DIR}" "${site_id}"
}

pm2_exec() {
  need_cmd pm2
  pm2 "$@"
}

cmd="${1:-}"
shift || true

case "${cmd}" in
  ""|-h|--help) usage; exit 0;;

  sites)
    list_sites
    ;;

  port)
    site_id="${1:-}"
    [[ -n "${site_id}" ]] || die "缺少 siteId"
    p="$(site_port "${site_id}" || true)"
    if [[ -z "${p}" ]]; then
      die "未找到端口绑定：${site_id}（${PORTS_FILE}）"
    fi
    echo "${p}"
    ;;

  status)
    target="${1:-}"
    if [[ -n "${target}" ]]; then
      pm2_exec describe "$(pm2_name "${target}")" >/dev/null 2>&1 && pm2_exec status "$(pm2_name "${target}")" || die "未发现站点进程：${target}"
    else
      pm2_exec status --namespace "${NAMESPACE}" || true
    fi
    ;;

  start|restart)
    site_id="${1:-}"
    [[ -n "${site_id}" ]] || die "缺少 siteId"
    app_dir="${SITES_DIR}/${site_id}"
    [[ -d "${app_dir}" ]] || die "站点目录不存在：${app_dir}"
    env_file="$(site_env_file "${site_id}")"
    [[ -f "${env_file}" ]] || warn "未找到 .env：${env_file}（将继续）"

    port="$(site_port "${site_id}" || true)"
    [[ -n "${port}" ]] || die "未找到端口绑定：${site_id}（${PORTS_FILE}）"

    name="$(pm2_name "${site_id}")"
    if pm2_exec describe "${name}" >/dev/null 2>&1; then
      PORT="${port}" SITE_ID="${site_id}" pm2_exec restart "${name}" --update-env
    else
      (cd "${app_dir}" && PORT="${port}" SITE_ID="${site_id}" pm2_exec start npm --name "${name}" --namespace "${NAMESPACE}" --time -- start)
    fi
    pm2_exec save || true
    ;;

  stop)
    site_id="${1:-}"
    [[ -n "${site_id}" ]] || die "缺少 siteId"
    name="$(pm2_name "${site_id}")"
    pm2_exec stop "${name}"
    pm2_exec save || true
    ;;

  logs)
    site_id="${1:-}"
    [[ -n "${site_id}" ]] || die "缺少 siteId"
    name="$(pm2_name "${site_id}")"
    pm2_exec logs "${name}" --lines "${LINES}"
    ;;

  health)
    need_cmd curl
    site_id="${1:-}"
    [[ -n "${site_id}" ]] || die "缺少 siteId"
    port="$(site_port "${site_id}" || true)"
    [[ -n "${port}" ]] || die "未找到端口绑定：${site_id}（${PORTS_FILE}）"
    curl -fsS "http://127.0.0.1:${port}/api/health"
    ;;

  *)
    die "未知命令: ${cmd}（使用 --help 查看）"
    ;;
esac

