#!/bin/bash

# ============================================
# 一键安装依赖脚本
# ============================================

set -e

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$PROJECT_DIR"

echo ""
echo "╔══════════════════════════════════════════════╗"
echo "║     Agent-UI Protocols - 依赖安装脚本         ║"
echo "╚══════════════════════════════════════════════╝"
echo ""

# 检查 Node.js
if ! command -v node &> /dev/null; then
  echo "❌ 请先安装 Node.js 18+"
  echo "   访问: https://nodejs.org/"
  exit 1
fi
echo "✅ Node.js $(node -v)"

# 检查/安装 pnpm
if ! command -v pnpm &> /dev/null; then
  echo "📦 安装 pnpm..."
  npm install -g pnpm
fi
echo "✅ pnpm $(pnpm -v)"

# 检查/安装 uv
if ! command -v uv &> /dev/null; then
  echo "📦 安装 uv (Python 包管理器)..."
  curl -LsSf https://astral.sh/uv/install.sh | sh
  export PATH="$HOME/.cargo/bin:$PATH"
fi
echo "✅ uv $(uv --version)"

echo ""
echo "📦 安装 Node.js 依赖..."
pnpm install

echo ""
echo "📦 安装 Python 依赖 (AG-UI Agent)..."
cd agents/ag-ui-agent
uv sync
cd "$PROJECT_DIR"

echo ""
echo "📦 安装 Python 依赖 (A2UI Agent)..."
cd agents/a2ui-agent
uv sync
cd "$PROJECT_DIR"

echo ""
echo "📦 安装 Python 依赖 (MCP-UI Agent)..."
cd agents/mcp-ui-agent
uv sync
cd "$PROJECT_DIR"

# 检查/创建 .env 文件
if [ ! -f ".env" ]; then
  echo ""
  echo "📝 创建 .env 配置文件..."
  cp .env.example .env
  echo "⚠️  请编辑 .env 文件，配置 OPENAI_API_KEY 和 OPENAI_BASE_URL"
fi

echo ""
echo "════════════════════════════════════════════════"
echo "  ✅ 依赖安装完成！"
echo "════════════════════════════════════════════════"
echo ""
echo "下一步: 运行 ./run.sh 启动所有服务"
echo ""
