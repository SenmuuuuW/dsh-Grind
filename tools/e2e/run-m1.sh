#!/bin/bash
# sh tools/e2e/run-m1.sh [--mock|--real] [--persona novice|halfway|overclaimer|all ...] [--blueprint-fallback]
if [ -z "${BASH_VERSION:-}" ] || shopt -qo posix; then exec /bin/bash "$0" "$@"; fi
set +x
set -eu
umask 077
export -n DEEPSEEK_API_KEY 2>/dev/null || :
die() { echo "$*" >&2; exit 2; }
mode=mock
case "${1:-}" in --mock|--real) mode=${1#--}; shift ;; esac
blueprint=repair
for arg in "$@"; do
  if [ "$arg" = --blueprint-fallback ]; then
    [ "$mode" = mock ] || die '--blueprint-fallback 仅限 --mock'
    blueprint=fallback
  fi
done
repo=$(cd "$(dirname "$0")/../.." && pwd -P)
e2e="$repo/tools/e2e"
root_arg=${DTUTOR_E2E_ROOT:-/tmp/dtutor-m1}
app=${DTUTOR_E2E_APP:-/Applications/DeepSeek Harness.app}
node=${DTUTOR_E2E_NODE:-"$app/Contents/Resources/runtime/primary-runtime/dependencies/node/bin/node"}
if [ ! -x "$node" ]; then
  node=$(command -v node || true)
  if [ -x "$node" ]; then node=$("$node" -p 'process.execPath' 2>/dev/null || printf '%s' "$node"); fi
fi
[ -x "$node" ] || die "找不到可用的 node：$node"
[ -n "${DTUTOR_E2E_SOURCE:-}" ] || [ -f "$app/Contents/Resources/app.asar" ] || die "找不到宿主应用：$app（在 Linux/WSL 上可设 DTUTOR_E2E_SOURCE 指向已编译的 DSH 源码目录）"
port=${DTUTOR_E2E_PORT:-18742}
mock_port=${DTUTOR_MOCK_PORT:-18749}
model=${DTUTOR_MODEL:-deepseek-flash}

case "$root_arg" in /tmp/*|/private/tmp/*) ;; *) die '隔离目录须位于 /tmp 下' ;; esac
# 先解析已有的父目录，防止 .. 或符号链接把隔离目录指回用户目录。
parent=$(cd "$(dirname "$root_arg")" && pwd -P)
case "$parent/" in "$(cd /tmp && pwd -P)/"*) ;; *) die '隔离目录的实际路径须位于 /tmp 下' ;; esac
name=$(basename "$root_arg")
[[ "$name" =~ ^[a-zA-Z0-9_-]+$ ]] || die '隔离目录名只接受字母、数字、下划线和短横线'
root="$parent/$name"
[[ "$port" =~ ^[0-9]+$ && "$mock_port" =~ ^[0-9]+$ ]] || die '端口必须是数字'
[[ "$model" =~ ^[a-zA-Z0-9._-]+$ ]] || die '模型名无效'
mkdir "$root" || die "需要全新的隔离目录，请检查 $root 或另设 DTUTOR_E2E_ROOT"
mkdir -p "$root"/{bin,tmp,home,workspace,documents,dsh-home,agents-home}
host_pid= mock_pid= sim_pid=
cleanup() {
  local status=$? p scan
  trap - EXIT
  trap '' TERM INT HUP
  for p in "$sim_pid" "$host_pid" "$mock_pid"; do
    if [ -n "$p" ]; then kill "$p" 2>/dev/null || :; wait "$p" 2>/dev/null || :; fi
  done
  if [ -d "$root" ]; then : > "$root/stopped" 2>/dev/null || :; fi
  if [ "$mode" = real ] && [ -n "${DEEPSEEK_API_KEY:-}" ]; then
    local targets=("$root")
    [ ! -d "$e2e/m1-runs" ] || targets+=("$e2e/m1-runs")
    echo '正在检查隔离目录与运行记录中的 key…' >&2
    # grep -f - 从管道读固定字符串，ps 只能看到选项和目录。
    set +e
    builtin printf '%s\n' "$DEEPSEEK_API_KEY" | LC_ALL=C grep -rlF -f - -- "${targets[@]}"
    scan=${PIPESTATUS[1]}
    case "$scan" in
      0) echo '错误：以上文件含 API key！' >&2; status=1 ;;
      1) echo 'key 自查通过。' >&2 ;;
      *) echo '错误：key 自查未能完成！' >&2; status=1 ;;
    esac
  fi
  exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
trap 'exit 129' HUP

if [ "$mode" = real ]; then
  if [ -z "${DEEPSEEK_API_KEY:-}" ]; then
    {
      builtin printf 'DeepSeek API key（隐藏输入）：' >/dev/tty &&
      IFS= read -rs DEEPSEEK_API_KEY </dev/tty &&
      builtin printf '\n' >/dev/tty
    } || die '无法从终端读取 key，请在交互终端运行或通过环境变量 DEEPSEEK_API_KEY 传入'
  fi
  [[ -n "$DEEPSEEK_API_KEY" && "$DEEPSEEK_API_KEY" != *$'\n'* && "$DEEPSEEK_API_KEY" != *$'\r'* ]] || die 'key 必须为非空单行'
fi

# DTUTOR_E2E_SOURCE：编译好的 DSH 源码目录。新版只有源码、还没有安装包时用它
if [ -n "${DTUTOR_E2E_SOURCE:-}" ]; then
  bin="$DTUTOR_E2E_SOURCE/apps/cli/lib/bin.js"
  [ -f "$bin" ] || die "还没编译：$bin"
else
  extract="$root/dsh-rc5"
  "$node" "$e2e/asar-extract.mjs" "$app/Contents/Resources/app.asar" "$extract"
  bin="$extract/dsh/node_modules/@deepseek-ai/dsh/lib/bin.js"
fi
ln -s "$node" "$root/bin/node"
bundled_pnpm="$app/Contents/Resources/runtime/primary-runtime/dependencies/pnpm/bin/pnpm.mjs"
if [ -f "$bundled_pnpm" ]; then
  cat > "$root/bin/pnpm" <<WRAPPER
#!/bin/sh
exec "$node" --expose-internals "$bundled_pnpm" "\$@"
WRAPPER
else
  sys_pnpm=${DTUTOR_E2E_PNPM:-$(command -v pnpm || true)}
  [ -x "$sys_pnpm" ] || die '找不到可用的 pnpm（未在宿主包内且 PATH 中无 pnpm）'
  "$node" "$e2e/lib/resolve-pnpm.mjs" "$node" "$sys_pnpm" > "$root/bin/pnpm"
fi
chmod +x "$root/bin/pnpm"
if [ "${DTUTOR_E2E_SKIP_BUILD:-}" = 1 ]; then
  [ -f "$repo/lib/client.js" ] || die '还没打包过，先去掉 DTUTOR_E2E_SKIP_BUILD'
elif command -v pnpm >/dev/null 2>&1; then
  (cd "$repo" && pnpm build)
else
  (cd "$repo" && "$root/bin/pnpm" build)
fi

clean_env=(env -i PATH="$root/bin:/usr/bin:/bin:/usr/sbin:/sbin" USER=m1 LANG=zh_CN.UTF-8
  HOME="$root/home" TMPDIR="$root/tmp" DSH_HOME="$root/dsh-home" DSH_AGENTS_HOME="$root/agents-home"
  DSH_PERMISSION_MODE=read-only PNPM_HOME="$root/pnpm-home" npm_config_offline=true
  npm_config_store_dir="$root/pnpm-store" npm_config_cache_dir="$root/pnpm-cache")

cd "$root/workspace"
profile=dtutor-m1
"${clean_env[@]}" "$node" "$bin" --profile "$profile" --from-default-profile web --dump-config > "$root/dump-config.txt"
patch="$root/dsh-home/profiles/$profile/cordis.patch.yml"
# rc.5 web profile 的固定条目。在装有其他版本的机器上，缺条目时要先停下。
for id in workspace-controller session-persistence-jsonl agent-default-model llm-deepseek llm-pi-ai; do
  grep -Eq "(^|[[:space:]])id: $id[[:space:]]*$" "$root/dump-config.txt" || die "宿主缺少 profile 条目 $id"
done
cat > "$patch" <<YAML
- id: workspace-controller
  config:
    documentsDirectory: "$root/documents"
- id: session-persistence-jsonl
  config:
    root: "$root/dsh-home/sessions"
    compression: none
YAML
if [ "$mode" = mock ]; then
  cat >> "$patch" <<YAML
- id: llm-pi-ai
  config:
    providers:
      ${DTUTOR_MOCK_PROVIDER:-mock-local}:
        displayName: Mock Tutor
        apiKeyEnv: DTUTOR_MOCK_TOKEN
        api: openai-completions
        baseURL: http://127.0.0.1:$mock_port/v1
        models:
          - id: mock-tutor
            name: Mock Tutor
            reasoningEfforts: ${DTUTOR_MOCK_EFFORTS:-false}
${DTUTOR_MOCK_SEES:+            input: [text, image]}
- id: agent-default-model
  config:
    provider: ${DTUTOR_MOCK_PROVIDER:-mock-local}
    model: mock-tutor
YAML
  if [ "${DTUTOR_MOCK_SEARCH:-}" = 1 ]; then
    cat >> "$patch" <<YAML
- id: web
  config:
    searchProvider: deepseek-search-api
- id: web-deepseek-api
  config:
    searchBaseURL: http://127.0.0.1:$mock_port/v1/tools
    searchApiKeyEnv: DTUTOR_MOCK_TOKEN
YAML
  fi
else
  cat >> "$patch" <<YAML
- id: llm-deepseek
  config:
    apiKeyEnv: DEEPSEEK_API_KEY
- id: agent-default-model
  config:
    provider: deepseek-official
    model: "$model"
YAML
fi
"${clean_env[@]}" "$node" "$bin" plugin --profile "$profile" add "link:$repo"
# 语音输入：DTUTOR_E2E_SPEECH 指向下载好的本机模型目录（…/speech-to-text）。拷一份进来，不动原来的。
if [ -n "${DTUTOR_E2E_SPEECH:-}" ]; then
  [ -f "$DTUTOR_E2E_SPEECH/sensevoice/models/sensevoice-onnx/model.int8.onnx" ] || die "找不到本机的语音模型：$DTUTOR_E2E_SPEECH"
  cp -Rc "$DTUTOR_E2E_SPEECH" "$root/dsh-home/speech-to-text" 2>/dev/null || cp -R "$DTUTOR_E2E_SPEECH" "$root/dsh-home/speech-to-text"
  "$node" -e 'const fs = require("node:fs"); const file = process.argv[1]; const json = JSON.parse(fs.readFileSync(file, "utf8")); json.dsh.profile.bundles.push("@deepseek-ai/dsh-experimental-voice-input-bundle"); fs.writeFileSync(file, JSON.stringify(json, null, 2))' "$root/dsh-home/profiles/$profile/package.json"
fi

# DTUTOR_E2E_NO_EYES=1：装作不是 Mac，没有系统自带的认字
eyes=(env)
if [ -n "${DTUTOR_E2E_NO_EYES:-}" ]; then
  printf "%s\n" "import fs from 'node:fs'" "import { syncBuiltinESMExports } from 'node:module'" "const own = fs.existsSync" "fs.existsSync = (path) => path !== '/usr/bin/osascript' && own(path)" "syncBuiltinESMExports()" > "$root/no-eyes.mjs"
  eyes=(env "NODE_OPTIONS=--import=file://$root/no-eyes.mjs")
fi
# DTUTOR_E2E_PRELOAD：随宿主先加载的一个文件，比如 lib/fake-web.mjs，把外面的网站换成假的
if [ -n "${DTUTOR_E2E_PRELOAD:-}" ]; then
  [ -f "$DTUTOR_E2E_PRELOAD" ] || die "找不到 $DTUTOR_E2E_PRELOAD"
  eyes=(env "NODE_OPTIONS=--import=file://$DTUTOR_E2E_PRELOAD")
fi
host=("$node" "$bin" --profile "$profile" --no-open --port "$port")
if [ "$mode" = mock ]; then
  mock_args=(--port "$mock_port")
  if [ "${DTUTOR_MOCK_HOST_QUESTION:-}" = "1" ]; then
    mock_args+=(--host-question)
  fi
  "${clean_env[@]}" DTUTOR_MOCK_BLUEPRINT="$blueprint" DTUTOR_MOCK_STALL="${DTUTOR_MOCK_STALL:-}" "$node" "$e2e/mock-model.mjs" "${mock_args[@]}" > "$root/mock-model.log" 2>&1 &
  mock_pid=$!
  for ((i=0;i<100;i++)); do
    kill -0 "$mock_pid" 2>/dev/null || die "假模型未能启动，见 $root/mock-model.log"
    if grep -q 'listening on' "$root/mock-model.log"; then break; fi
    sleep 0.1
  done
  grep -q 'listening on' "$root/mock-model.log" || die '等待假模型启动超时'
  "${clean_env[@]}" "${eyes[@]}" DTUTOR_MOCK_TOKEN=local-mock-placeholder "${host[@]}" > "$root/host.log" 2>&1 &
else
  dotenv=$(find "$root" -name .env -print -quit)
  [ -z "$dotenv" ] && [ ! -e "$root/dsh-home/.credentials.yaml" ] || die '隔离目录里已有 .env 或凭据文件'
  "${clean_env[@]}" /bin/bash -c '
    IFS= read -r DEEPSEEK_API_KEY <&3 || exit 2
    exec 3<&-
    export DEEPSEEK_API_KEY
    exec "$@"
  ' m1-host "${host[@]}" 3< <(builtin printf '%s\n' "$DEEPSEEK_API_KEY") > "$root/host.log" 2>&1 &
fi
host_pid=$!
# 选择了章节还没排课时，关闭并重开同一个隔离宿主。仅教材假模型走查设置此开关。
if [ "$mode" = mock ] && [ "${DTUTOR_MOCK_REOPEN:-}" = 1 ]; then
  echo '宿主已启动。运行第一次教材走查，等待重开。'
  while [ ! -f "$root/reopen" ]; do kill -0 "$host_pid" 2>/dev/null || die '隔离宿主已关闭'; sleep 0.5; done
  kill "$host_pid"
  wait "$host_pid" || :
  "${clean_env[@]}" "${eyes[@]}" DTUTOR_MOCK_TOKEN=local-mock-placeholder "${host[@]}" > "$root/host.log" 2>&1 &
  host_pid=$!
  echo '已重启隔离宿主。'
fi
printf '%s\n%s\n%s\n%s\n' "$mode" "$model" "$port" "$host_pid" > "$root/m1-mode"
echo "宿主日志 $root/host.log"
if [ "$#" -gt 0 ]; then
  if [ "$mode" = real ]; then
    DEEPSEEK_API_KEY="$DEEPSEEK_API_KEY" DTUTOR_E2E_ROOT="$root" "$node" "$e2e/learner-sim.mjs" "--$mode" "$@" &
  else
    DTUTOR_E2E_ROOT="$root" "$node" "$e2e/learner-sim.mjs" "--$mode" "$@" &
  fi
  sim_pid=$!
  wait "$sim_pid"
  sim_pid=
else
  echo '另开终端运行 learner-sim.mjs，或按 Ctrl+C 收尾。'
  wait "$host_pid"
  host_pid=
fi
