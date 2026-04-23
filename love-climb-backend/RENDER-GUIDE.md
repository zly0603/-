# 🚀 爱的爬楼机 - Render 一键部署指南

> **免费部署，2 分钟搞定，自动获得 HTTPS 地址**

---

## 第一步：注册 Render 账号

1. 打开 https://dashboard.render.com/register
2. 用 **GitHub / Google 账号**直接登录（推荐用 GitHub）
3. 登录后进入 Dashboard

---

## 第二步：一键部署（最简单方式）

### 方式 A：从 GitHub 部署（推荐）

1. **先把代码推到 GitHub**（如果还没有仓库）：
   ```bash
   cd love-climb-backend
   git init
   git add .
   git commit -m "爱的爬楼机后端"
   # 在 GitHub 上创建一个新仓库，然后：
   git remote add origin https://github.com/你的用户名/love-climb-backend.git
   git push -u origin main
   ```

2. **在 Render 中创建 Web Service**：
   - 点击 Dashboard 上的 **「+ New」→ 「Web Service」**
   - 选择 **「Connect GitHub repository」**
   - 找到你刚推送的 `love-climb-backend` 仓库，点击 **Connect**
   
3. **配置部署参数**：

| 配置项 | 填写内容 |
|--------|---------|
| Name | `love-climb-api` |
| Runtime | `Python 3` |
| Build Command | `pip install -r requirements.txt` |
| Start Command | `python main_sqlite.py` |
| Instance Type | **Free** (免费) |

4. **添加环境变量**（点击 Advanced → Add Environment Variable）：

| Key | Value |
|-----|-------|
| `DB_PATH` | `/opt/render/project/data/love_climb.db` |

5. **点击「Deploy Now」** ✅

6. 等待约 1-2 分钟，Render 会显示一个 **Live URL**，类似：
   ```
   https://love-climb-api.onrender.com
   ```

### 方式 B：直接上传 ZIP 文件（无需 GitHub）

1. 打开 https://dashboard.render.com/new
2. 选择 **Web Service**
3. 选择 **Deploy a public Git repository** 下方的 **「... or deploy from a ZIP file」**
4. 上传 `love-climb-render-deploy.zip`
5. 其余配置同上

---

## 第三步：拿到地址后

部署成功后，你会得到一个类似这样的地址：

```
https://love-climb-api.onrender.com
```

**把这个地址告诉我！** 我会帮你：
1. 修改前端 `API_BASE` 指向这个地址
2. 重新发布前端到正式环境

---

## 第四步：验证部署是否成功

在浏览器中打开以下地址测试：

- API 文档：`https://你的地址.onrender.com/docs`
- 用户列表：`https://你的地址.onrender.com/api/users`

看到 JSON 数据返回就说明成功了！

---

## 💡 重要提示

| 项目 | 说明 |
|------|------|
| **费用 | 完全免费（Free Plan） |
| **冷启动 | 免费版空闲 15 分钟后会休眠，再次访问需要 ~30 秒启动（正常现象） |
| **数据持久化 | 已配置磁盘挂载，数据库不会丢失 |
| **HTTPS | 自动提供，无需额外配置 |
| **CORS | 已支持 h5.news.qq.com 跨域访问 |

---

## ❓ 常见问题

**Q: 部署失败？**
A: 点击 Deploy Log 查看错误日志，通常是依赖安装问题。

**Q: 访问报错？**
A: 免费版首次启动可能需要 1-2 分钟，刷新页面重试即可。

**Q: 如何更新代码？**
A: 推送新代码到 GitHub 后，Render 会自动重新部署；或手动点「Manual Deploy」。
