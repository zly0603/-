# 🚀 爱的爬楼机 - 后端部署指南

## 文件说明

| 文件 | 用途 |
|------|------|
| `main_sqlite.py` | 后端主程序（SQLite 数据库） |
| `requirements.txt` | Python 依赖 |
| `Dockerfile.sqlite` | Docker 构建文件（复制为 `Dockerfile` 使用） |
| `docker-compose.yml` | Docker Compose 编排 |
| `start.sh` | 一键启动脚本（无 Docker 时使用） |
| `static/script.js` | 前端 API 配置（含 `API_BASE` 变量） |

---

## 部署方式一：Docker（推荐）

```bash
# 1. 解压文件到服务器
tar xzf love-climb-backend.tar.gz
cd love-climb-backend

# 2. 复制 Dockerfile
cp Dockerfile.sqlite Dockerfile

# 3. 启动服务
docker compose up -d

# 4. 查看日志确认启动成功
docker compose logs -f

# 访问 http://你的IP:8000/docs 查看 API 文档
```

## 部署方式二：Linux/Mac 直接运行

```bash
# 1. 解压
tar xzf love-climb-backend.tar.gz
cd love-climb-backend

# 2. 安装依赖
pip install -r requirements.txt

# 3. 启动
chmod +x start.sh
./start.sh

# 或直接运行：
uvicorn main_sqlite:app --host 0.0.0.0 --port 8000
```

---

## ⚠️ 重要：获取后端地址后

后端启动成功后，你会得到一个地址，比如：

- 本地：`http://localhost:8000`
- 服务器：`http://你的公网IP:8000`
- 有域名：`https://your-domain.com`

**把这个地址告诉前端开发者**，他们会：
1. 修改 `static/script.js` 中的 `API_BASE` 为你的地址
2. 重新发布前端到正式环境

这样前后端就打通了！

---

## 端口说明

| 端口 | 用途 |
|------|------|
| 8000 | 后端 API 服务 |

确保服务器防火墙开放 **8000** 端口。

---

## 常见问题

### Q: 如何让后端公网可访问？
A: 确保服务器安全组/防火墙放行 8000 端口。如果用云服务器，在控制台添加入站规则。

### Q: 数据存储在哪里？
A: SQLite 数据库文件 `love_climb.db` 会自动创建在程序运行目录下。

### Q: 如何备份数据？
A: 复制 `love_climb.db` 文件即可。

### Q: 如何重启服务？
A: Docker 方式：`docker compose restart`
   直接运行：Ctrl+C 停止后重新执行启动命令
