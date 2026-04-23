#!/bin/bash
# 爱的爬楼机 - 一键启动脚本
# 用法: ./start.sh

set -e
echo "🎬 爱的爬楼机后端启动中..."

# 检查 Python
if ! command -v python3 &> /dev/null; then
    echo "❌ 未找到 python3，请先安装 Python 3.8+"
    exit 1
fi

# 创建虚拟环境（如果不存在）
if [ ! -d "venv" ]; then
    echo "📦 创建虚拟环境..."
    python3 -m venv venv
fi

# 激活虚拟环境并安装依赖
echo "📥 安装依赖..."
source venv/bin/activate
pip install -q fastapi uvicorn[standard] pydantic

# 启动服务
echo ""
echo "✅ 后端服务启动成功！"
echo "🌐 API 地址: http://localhost:8000"
echo "📄 API 文档: http://localhost:8000/docs"
echo "🏠 前端页面: http://localhost:8000/static/index.html"
echo ""
echo "按 Ctrl+C 停止服务"
echo ""

python main_sqlite.py
