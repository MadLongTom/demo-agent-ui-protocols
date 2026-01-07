#!/bin/bash

# ============================================
# 一键启动所有服务脚本
# ============================================

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$PROJECT_DIR"

echo ""
echo "╔══════════════════════════════════════════════╗"
echo "║     Agent-UI Protocols - 服务启动脚本         ║"
echo "╚══════════════════════════════════════════════╝"
echo ""

# 检查 .env 文件
if [ ! -f ".env" ]; then
  echo "⚠️  未找到 .env 文件"
  echo "   请先运行 ./install.sh 或手动复制 .env.example 到 .env"
  exit 1
fi

# 检查依赖是否已安装
if [ ! -d "node_modules" ]; then
  echo "⚠️  未找到 node_modules，请先运行 ./install.sh"
  exit 1
fi

# 清理函数
cleanup() {
  echo ""
  echo "🛑 正在停止所有服务..."
  kill $WEB_PID $AG_UI_PID $A2UI_PID $MCP_UI_PID 2>/dev/null
  wait 2>/dev/null
  echo "✅ 所有服务已停止"
  exit 0
}

trap cleanup INT TERM

# 启动 AG-UI Agent (port 8001)
echo "🚀 启动 AG-UI Agent (port 8001)..."
cd "$PROJECT_DIR/agents/ag-ui-agent"
source .venv/bin/activate
python server.py &
AG_UI_PID=$!
deactivate 2>/dev/null
cd "$PROJECT_DIR"

# 启动 A2UI Agent (port 8002)
echo "🚀 启动 A2UI Agent (port 8002)..."
cd "$PROJECT_DIR/agents/a2ui-agent"
source .venv/bin/activate
python server.py &
A2UI_PID=$!
deactivate 2>/dev/null
cd "$PROJECT_DIR"

# 启动 MCP-UI Agent (port 8003)
echo "🚀 启动 MCP-UI Agent (port 8003)..."
cd "$PROJECT_DIR/agents/mcp-ui-agent"
source .venv/bin/activate
python server.py &
MCP_UI_PID=$!
deactivate 2>/dev/null
cd "$PROJECT_DIR"

# 等待后端服务启动
sleep 2

# 启动 Next.js 前端 (port 3000)
echo "🚀 启动 Web 前端 (port 3000)..."
pnpm dev:web &
WEB_PID=$!

echo ""
echo "════════════════════════════════════════════════"
echo "  ✅ 所有服务已启动"
echo "════════════════════════════════════════════════"
echo ""
echo "  📡 AG-UI Agent:   http://localhost:8001  (PID: $AG_UI_PID)"
echo "  🎨 A2UI Agent:    http://localhost:8002  (PID: $A2UI_PID)"
echo "  📦 MCP-UI Agent:  http://localhost:8003  (PID: $MCP_UI_PID)"
echo "  🌐 Web 前端:      http://localhost:3000  (PID: $WEB_PID)"
echo ""
echo "════════════════════════════════════════════════"
echo "  🔗 Demo 页面"
echo "════════════════════════════════════════════════"
echo ""
echo "  首页:     http://localhost:3000"
echo "  AG-UI:    http://localhost:3000/ag-ui-demo"
echo "  A2UI:     http://localhost:3000/a2ui-demo"
echo "  MCP-UI:   http://localhost:3000/mcp-ui-demo"
echo ""
echo "  按 Ctrl+C 停止所有服务"
echo ""

# 等待所有进程
wait
