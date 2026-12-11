#!/bin/zsh
set -eu
export PATH="/opt/homebrew/bin:$PATH"
models="${ENJOY_MODEL_DIR:-$HOME/.cache/enjoy-menu-model}"
endpoint=http://127.0.0.1:8434
ready() {
  curl -fsS --max-time 2 "$endpoint/v1/models" 2>/dev/null |
    python3 -c 'import json,sys; data=sys.stdin.read(); sys.exit(not data or not any(m.get("id")=="menu-local" for m in json.loads(data).get("data",[])))'
}
if ready; then
  echo "ENJOY 本机模型已就绪"
  exit 0
fi
if lsof -nP -iTCP:8434 -sTCP:LISTEN >/dev/null; then
  echo "8434 端口已有服务，请确认 menu-local 是否加载完成。"
  exit 1
fi
model="$models/Qwen3VL-4B-Instruct-Q4_K_M.gguf"
vision="$models/mmproj-Qwen3VL-4B-Instruct-Q8_0.gguf"
if ! command -v llama-server >/dev/null || [[ ! -r "$model" || ! -r "$vision" ]]; then
  echo "请安装 llama.cpp 并将 Qwen3-VL-4B 模型和视觉投影文件放在 $models"
  exit 1
fi
launchctl submit -l local.enjoy.ios.model -o "$models/ios-model.log" -e "$models/ios-model.log" --   "$(command -v llama-server)" -m "$model" --mmproj "$vision" --alias menu-local   --host 127.0.0.1 --port 8434 -c 32768 -np 2 --temp 0.2
for attempt in {1..45}; do
  if ready; then
    echo "ENJOY 本机模型已就绪"
    exit 0
  fi
  sleep 1
done
echo "模型启动超时，请查看 $models/ios-model.log"
exit 1
