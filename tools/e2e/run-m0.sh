#!/bin/sh
# M0 验收启动脚本：在 /tmp/dtutor-m0 隔离环境里启动本机假模型 + DSH 0.2.2-rc.5 Web 界面。
#
# 安全与隔离：
#   - 运行数据与存储根通过 DSH_HOME=$ROOT/dsh-home、DSH_AGENTS_HOME=$ROOT/agents-home、HOME=$ROOT/home 隔离，不碰 ~/.dsh。
#   - 默认工作区通过隔离 profile 的 cordis.patch.yml 把 workspace-controller 的 documentsDirectory 指到 $ROOT/documents
#     （macOS 上宿主默认通过 osascript 读取系统 Documents 目录，不看 HOME，仅换 HOME 拦不住）。
#   - 沙箱权限策略通过 DSH_PERMISSION_MODE=read-only 限制为只读。
#   - 宿主进程用 `env -i` 白名单变量启动，保证任何 *_API_KEY 都进不去；离线解包 app.asar；
#     假模型只监听 127.0.0.1 并用固定占位 DTUTOR_MOCK_TOKEN。
#
# 用法（先在仓库根目录跑 pnpm build）：
#   sh tools/e2e/run-m0.sh
# 另开终端跑检查：
#   node tools/e2e/check-m0.mjs --from-log /tmp/dtutor-m0/host.log --mock http://127.0.0.1:18739
# 收尾：
#   rm -rf /tmp/dtutor-m0
set -eu

REPO_ROOT=$(cd "$(dirname "$0")/../.." && pwd)
E2E_DIR="$REPO_ROOT/tools/e2e"
APP=${DTUTOR_E2E_APP:-"/Applications/DeepSeek Harness.app"}
ASAR="$APP/Contents/Resources/app.asar"
ROOT=${DTUTOR_E2E_ROOT:-/tmp/dtutor-m0}
PORT=${DTUTOR_E2E_PORT:-18732}
MOCK_PORT=${DTUTOR_MOCK_PORT:-18739}
PROFILE=dtutor-m0

case "$ROOT" in
  /tmp/*|/private/tmp/*) ;;
  *) echo "DTUTOR_E2E_ROOT 必须在 /tmp 下，现在是：$ROOT" >&2; exit 2 ;;
esac

if [ ! -f "$REPO_ROOT/lib/host/index.js" ] || [ ! -f "$REPO_ROOT/lib/client.js" ]; then
  echo "请先在仓库根目录执行 pnpm build，再启动 M0 验收。" >&2
  exit 2
fi

EXTRACT="$ROOT/dsh-rc5"
ISO_HOME="$ROOT/home"
ISO_DSH_HOME="$ROOT/dsh-home"
ISO_AGENTS_HOME="$ROOT/agents-home"
ISO_DOCUMENTS="$ROOT/documents"
WORKSPACE="$ROOT/workspace"
TOOLBIN="$ROOT/bin"
LOG="$ROOT/host.log"
MOCK_LOG="$ROOT/mock-records.json"

NODE=${DTUTOR_E2E_NODE:-"$APP/Contents/Resources/runtime/primary-runtime/dependencies/node/bin/node"}
if [ ! -x "$NODE" ]; then
  NODE=$(command -v node)
  NODE=$("$NODE" -p 'process.execPath' 2>/dev/null || printf '%s' "$NODE")
fi
PNPM_MJS="$APP/Contents/Resources/runtime/primary-runtime/dependencies/pnpm/bin/pnpm.mjs"

mkdir -p "$ROOT" "$ISO_HOME" "$ISO_AGENTS_HOME" "$ISO_DOCUMENTS" "$WORKSPACE" "$TOOLBIN"

echo "== node: $NODE ($("$NODE" --version))"

# 1. 宿主入口：DTUTOR_E2E_SOURCE 指向已编译的 DSH 源码目录（Linux/WSL 可用），否则离线解包 macOS app.asar
if [ -n "${DTUTOR_E2E_SOURCE:-}" ]; then
  BIN="$DTUTOR_E2E_SOURCE/apps/cli/lib/bin.js"
  if [ ! -f "$BIN" ]; then
    echo "找不到已编译的 DSH 入口：$BIN" >&2
    exit 2
  fi
else
  BIN="$EXTRACT/dsh/node_modules/@deepseek-ai/dsh/lib/bin.js"
  if [ ! -f "$BIN" ]; then
    echo "== 解包 $ASAR -> $EXTRACT"
    rm -rf "$EXTRACT"
    "$NODE" "$E2E_DIR/asar-extract.mjs" "$ASAR" "$EXTRACT"
  fi
fi

# 2. 为 `dsh plugin add` 准备自带 node / pnpm
if [ -f "$PNPM_MJS" ]; then
  cat > "$TOOLBIN/pnpm" <<EOF
#!/bin/sh
exec "$NODE" --expose-internals "$PNPM_MJS" "\$@"
EOF
else
  SYS_PNPM=${DTUTOR_E2E_PNPM:-$(command -v pnpm || true)}
  if [ ! -x "$SYS_PNPM" ]; then
    echo "找不到可用的 pnpm（未在宿主包内且 PATH 中无 pnpm）" >&2
    exit 2
  fi
  "$NODE" "$E2E_DIR/lib/resolve-pnpm.mjs" "$NODE" "$SYS_PNPM" > "$TOOLBIN/pnpm"
fi
chmod +x "$TOOLBIN/pnpm"
cat > "$TOOLBIN/node" <<EOF
#!/bin/sh
exec "$NODE" "\$@"
EOF
chmod +x "$TOOLBIN/node"

run_isolated() {
  env -i \
    PATH="$TOOLBIN:/usr/bin:/bin:/usr/sbin:/sbin" \
    HOME="$ISO_HOME" \
    USER="${USER:-m0}" \
    LANG="${LANG:-en_US.UTF-8}" \
    TMPDIR="${TMPDIR:-/tmp}" \
    DSH_HOME="$ISO_DSH_HOME" \
    DSH_AGENTS_HOME="$ISO_AGENTS_HOME" \
    DSH_PERMISSION_MODE=read-only \
    DTUTOR_MOCK_TOKEN=local-mock-placeholder \
    PNPM_HOME="$ROOT/pnpm-home" \
    npm_config_store_dir="$ROOT/pnpm-store" \
    npm_config_cache_dir="$ROOT/pnpm-cache" \
    "$@"
}

# 3. 启动只监听 127.0.0.1 的本机假模型服务
echo "== 启动本机假模型服务：http://127.0.0.1:$MOCK_PORT/v1"
"$NODE" "$E2E_DIR/mock-model.mjs" --port "$MOCK_PORT" --log "$MOCK_LOG" > "$ROOT/mock-model.log" 2>&1 &
MOCK_PID=$!
trap 'kill "$MOCK_PID" 2>/dev/null || true' EXIT INT TERM

cd "$WORKSPACE"

echo "== 宿主版本"
run_isolated "$NODE" "$BIN" --version

# 4. 初始化全新隔离 web profile，并从 dump-config 提取 workspace-controller 的实际 id
echo "== 初始化隔离 profile: $PROFILE（DSH_HOME=$ISO_DSH_HOME）"
run_isolated "$NODE" "$BIN" --profile "$PROFILE" --from-default-profile web --dump-config > "$ROOT/dump-config.txt"
WORKSPACE_CTRL_ID=$("$NODE" -e '
  const fs = require("node:fs");
  const text = fs.readFileSync(process.argv[1], "utf8");
  const blocks = text.split(/\r?\n(?=\s*-\s+)/);
  for (const block of blocks) {
    if (/dsh-api-workspace-controller/.test(block)) {
      const match = block.match(/(?:^|\n)\s*(?:-\s+)?id:\s*([^\s#]+)/);
      if (match) {
        process.stdout.write(match[1].replace(/^["\x27]|["\x27]$/g, ""));
        process.exit(0);
      }
    }
  }
  process.stdout.write("workspace-controller");
' "$ROOT/dump-config.txt")
echo "== 隔离 Documents 目录：$ISO_DOCUMENTS（workspace-controller id: $WORKSPACE_CTRL_ID）"

# 5. 预先埋入一条坏记录验证 per-record 的 backup-and-skip。
# rc.5 web profile 的存储根是 $DSH_HOME/storages（dump-config 里是 !!js 表达式，不能直接抠字符串；实跑确认过）。
STORAGE_ROOT="$ISO_DSH_HOME/storages"
echo "== 预埋坏记录以验证 backup-and-skip：$STORAGE_ROOT/dtutor/goals/corrupt-m0.json"
mkdir -p "$STORAGE_ROOT/dtutor/goals"
cat > "$STORAGE_ROOT/dtutor/goals/corrupt-m0.json" <<'EOF'
{
  "version": 1,
  "record": {
    "v": 1,
    "broken": true
  }
}
EOF
printf "%s\n" "$STORAGE_ROOT" > "$ROOT/storage-root.txt"

# 6. 配置本机假模型 provider（OpenAI 兼容 + 固定占位 Authorization 头，无真实密钥）
# 注：dsh-llm-pi-ai 的配置位于隔离 profile 目录下，由下方小脚本写入；
# 若 rc.5 配置键名有变动，可查看 $ROOT/dump-config.txt 与 $ISO_DSH_HOME/profiles/$PROFILE/。
# 把模型请求指到本机假模型（rc.5 的做法，见 dsh-llm-pi-ai README「Configure provider routes」）：
# 在隔离 profile 的用户补丁层里给 llm-pi-ai 声明一条手写路线，再把默认模型指过去。
# 补丁按 id 整行替换 config，所以 llm-pi-ai 只留这一条路线。pi-ai 手写路线没有凭据会拒绝请求（No API key），
# 所以用 DTUTOR_MOCK_TOKEN 传一个固定占位值；它不是真密钥，名字也不以 _API_KEY 结尾。
cat > "$ISO_DSH_HOME/profiles/$PROFILE/cordis.patch.yml" <<EOF
- id: llm-pi-ai
  config:
    providers:
      mock-local:
        displayName: Mock Tutor
        apiKeyEnv: DTUTOR_MOCK_TOKEN
        api: openai-completions
        baseURL: http://127.0.0.1:$MOCK_PORT/v1
        models:
          - id: mock-tutor
            name: Mock Tutor
            reasoningEfforts: false
- id: agent-default-model
  config:
    provider: mock-local
    model: mock-tutor
- id: $WORKSPACE_CTRL_ID
  config:
    documentsDirectory: $ISO_DOCUMENTS
EOF

# 7. 安装本仓库插件（本地路径）
echo "== 安装本地插件：$REPO_ROOT"
run_isolated "$NODE" "$BIN" plugin --profile "$PROFILE" add "file:$REPO_ROOT"

# 8. 启动宿主 Web
echo "== 启动宿主：端口 $PORT，日志 $LOG（Ctrl+C 结束）"
echo "== 检查命令：node $E2E_DIR/check-m0.mjs --from-log $LOG --mock http://127.0.0.1:$MOCK_PORT --root $ROOT"
run_isolated "$NODE" "$BIN" --profile "$PROFILE" --no-open --port "$PORT" 2>&1 | tee "$LOG"
