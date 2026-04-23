import os
import json
from datetime import date, datetime, timedelta
from typing import Optional
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import RedirectResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import sqlite3

app = FastAPI(title="健身爬楼打卡")

# CORS 跨域支持 - 允许前端页面调用 API
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://h5.news.qq.com",
        "https://testqqnews.qq.com",
        "*",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 数据库路径
# 数据库路径（支持 Render 持久化磁盘）
import os
DATA_DIR = os.environ.get("RENDER_DATA_DIR", "/opt/render/project/data") if "RENDER" in os.environ else "./data"
DB_PATH = os.environ.get("DB_PATH", os.path.join(DATA_DIR, "love_climb.db"))
# 确保数据目录存在
os.makedirs(os.path.dirname(DB_PATH) or ".", exist_ok=True)

# 训练类型及对应积分（爬楼层数）
TRAINING_POINTS = {
    "back": {"name": "练背", "points": 3, "emoji": "🏋️", "desc": "背部训练，+3层"},
    "chest": {"name": "练胸", "points": 3, "emoji": "💪", "desc": "胸部训练，+3层"},
    "glutes_legs": {"name": "臀腿", "points": 4, "emoji": "🦵", "desc": "臀腿训练，+4层"},
    "shoulder": {"name": "肩膀", "points": 2, "emoji": "🤸", "desc": "肩部训练，+2层"},
    "cardio": {"name": "有氧", "points": 2, "emoji": "🏃", "desc": "有氧训练，+2层"},
}

# 楼层里程碑 - 情侣仪式感愿望（每25层一个）
MILESTONES = {
    25: "💋 到达25楼 - 亲亲对方一下",
    50: "🍽️ 到达50楼 - 一起吃顿大餐",
    75: "🧋 到达75楼 - 对方请喝一杯奶茶",
    100: "🎬 到达100楼 - 一起看一场电影",
    125: "🎁 到达125楼 - 送对方一个小礼物",
    150: "📸 到达150楼 - 一起拍一套情侣照",
    175: "🍰 到达175楼 - 一起吃一个甜品下午茶",
    200: "🏖️ 到达200楼 - 一起去海边玩一天",
    225: "🎡 到达225楼 - 一起去游乐园玩",
    250: "💆 到达250楼 - 互相按摩30分钟",
    275: "🎤 到达275楼 - 一起去K歌",
    300: "💍 到达300楼 - 一起买对情侣饰品",
    325: "🎨 到达325楼 - 一起体验一次手作课程",
    350: "🌃 到达350楼 - 一起去看一次夜景",
    375: "🎮 到到达375楼 - 一起通关一款游戏",
    400: "✈️ 到达400楼 - 来一次短途旅行",
    450: "🏔️ 到达450楼 - 一起去爬一座真山",
    500: "🌸 到达500楼 - 一起去赏一次花季",
    600: "🎪 到达600楼 - 一起体验一次演唱会/音乐节",
    750: "🏝️ 到达750楼 - 一起去海岛度假",
    1000: "🌍 到达1000楼 - 一起出国旅行",
}


def get_db():
    """获取数据库连接（SQLite）"""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    """初始化数据库表结构（如果不存在）"""
    conn = get_db()
    try:
        cursor = conn.cursor()
        # 用户表
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                avatar_color TEXT NOT NULL DEFAULT '#6366f1',
                current_floor INTEGER NOT NULL DEFAULT 0,
                total_points INTEGER NOT NULL DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        # 打卡记录表
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS checkin_records (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                training_type TEXT NOT NULL,
                points INTEGER NOT NULL,
                checkin_date DATE NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id)
            )
        """)
        # 照片表
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS checkin_photos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                record_id INTEGER,
                user_id INTEGER NOT NULL,
                photo_data TEXT NOT NULL,
                photo_date DATE NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (record_id) REFERENCES checkin_records(id),
                FOREIGN KEY (user_id) REFERENCES users(id)
            )
        """)

        # 初始化默认用户（如果用户表为空）
        cursor.execute("SELECT COUNT(*) as cnt FROM users")
        if cursor.fetchone()["cnt"] == 0:
            cursor.executemany(
                "INSERT INTO users (name, avatar_color, current_floor, total_points) VALUES (?, ?, ?, ?)",
                [
                    ("金金", "#818CF8", 0, 0),
                    ("曾曾", "#F472B6", 0, 0),
                ]
            )

        conn.commit()
        print("✅ 数据库初始化完成")
    finally:
        conn.close()


# 启动时自动初始化数据库
@app.on_event("startup")
async def startup_event():
    init_db()


class CheckinRequest(BaseModel):
    user_id: int
    training_type: str


class PhotoUploadRequest(BaseModel):
    record_id: int
    user_id: int
    photo_data: str  # base64编码的图片数据


class AlbumUploadRequest(BaseModel):
    user_id: int
    photo_data: str  # base64编码的图片数据


@app.get("/api/training-types")
def get_training_types():
    """获取所有训练类型及积分规则"""
    return {"code": 0, "data": TRAINING_POINTS}


@app.get("/api/milestones")
def get_milestones():
    """获取里程碑列表"""
    return {"code": 0, "data": MILESTONES}


@app.get("/api/users")
def get_users():
    """获取所有用户信息"""
    conn = get_db()
    try:
        cursor = conn.cursor()
        cursor.execute("SELECT id, name, avatar_color, current_floor, total_points FROM users ORDER BY id")
        users = [dict(row) for row in cursor.fetchall()]
        return {"code": 0, "data": users}
    finally:
        conn.close()


@app.get("/api/users/{user_id}")
def get_user_detail(user_id: int):
    """获取用户详细信息"""
    conn = get_db()
    try:
        cursor = conn.cursor()
        cursor.execute(
            "SELECT id, name, avatar_color, current_floor, total_points FROM users WHERE id=?",
            (user_id,)
        )
        user = cursor.fetchone()
        if not user:
            raise HTTPException(status_code=404, detail="用户不存在")
        return {"code": 0, "data": dict(user)}
    finally:
        conn.close()


@app.post("/api/checkin")
def checkin(req: CheckinRequest):
    """健身打卡"""
    if req.training_type not in TRAINING_POINTS:
        raise HTTPException(status_code=400, detail="无效的训练类型")

    points = TRAINING_POINTS[req.training_type]["points"]
    today = date.today()

    conn = get_db()
    try:
        cursor = conn.cursor()
        # 检查用户是否存在
        cursor.execute(
            "SELECT id, current_floor, total_points FROM users WHERE id=?",
            (req.user_id,)
        )
        user = cursor.fetchone()
        if not user:
            raise HTTPException(status_code=404, detail="用户不存在")

        # 检查今天是否已经打卡过同类型训练
        cursor.execute(
            "SELECT id FROM checkin_records WHERE user_id=? AND training_type=? AND checkin_date=?",
            (req.user_id, req.training_type, today)
        )
        if cursor.fetchone():
            raise HTTPException(
                status_code=400,
                detail=f"今天已经打卡过{TRAINING_POINTS[req.training_type]['name']}了，明天再来吧！"
            )

        # 插入打卡记录
        cursor.execute(
            "INSERT INTO checkin_records (user_id, training_type, points, checkin_date) VALUES (?, ?, ?, ?)",
            (req.user_id, req.training_type, points, today)
        )

        # 更新用户楼层和积分
        new_floor = user["current_floor"] + points
        new_points = user["total_points"] + points
        cursor.execute(
            "UPDATE users SET current_floor=?, total_points=? WHERE id=?",
            (new_floor, new_points, req.user_id)
        )

        conn.commit()

        # 检查是否达到里程碑
        reached_milestone = None
        for floor, desc in sorted(MILESTONES.items()):
            if user["current_floor"] < floor <= new_floor:
                reached_milestone = {"floor": floor, "desc": desc}

        return {
            "code": 0,
            "data": {
                "points_earned": points,
                "new_floor": new_floor,
                "total_points": new_points,
                "training_name": TRAINING_POINTS[req.training_type]["name"],
                "milestone": reached_milestone
            }
        }
    finally:
        conn.close()


@app.get("/api/records/{user_id}")
def get_records(user_id: int, days: int = 30):
    """获取用户打卡记录"""
    conn = get_db()
    try:
        cursor = conn.cursor()
        start_date = date.today() - timedelta(days=days)
        cursor.execute(
            """SELECT cr.id, cr.training_type, cr.points, cr.checkin_date, cr.created_at,
               (SELECT cp.id FROM checkin_photos cp WHERE cp.record_id = cr.id LIMIT 1) as photo_id,
               (SELECT cp.photo_data FROM checkin_photos cp WHERE cp.record_id = cr.id LIMIT 1) as photo_data
               FROM checkin_records cr
               WHERE cr.user_id=? AND cr.checkin_date >= ?
               ORDER BY cr.checkin_date DESC, cr.created_at DESC""",
            (user_id, start_date.isoformat())
        )
        records = [dict(row) for row in cursor.fetchall()]
        # 转换日期为字符串
        for r in records:
            r["checkin_date"] = r["checkin_date"]
            r["created_at"] = r["created_at"]
            r["has_photo"] = r["photo_id"] is not None
        return {"code": 0, "data": records}
    finally:
        conn.close()


@app.get("/api/today-checkins/{user_id}")
def get_today_checkins(user_id: int):
    """获取用户今日打卡情况"""
    conn = get_db()
    try:
        cursor = conn.cursor()
        today = date.today()
        cursor.execute(
            "SELECT training_type FROM checkin_records WHERE user_id=? AND checkin_date=?",
            (user_id, today)
        )
        records = cursor.fetchall()
        checked_types = [r["training_type"] for r in records]
        return {"code": 0, "data": checked_types}
    finally:
        conn.close()


@app.get("/api/stats/{user_id}")
def get_stats(user_id: int):
    """获取用户统计数据"""
    conn = get_db()
    try:
        cursor = conn.cursor()
        # 总打卡天数
        cursor.execute(
            "SELECT COUNT(DISTINCT checkin_date) as total_days FROM checkin_records WHERE user_id=?",
            (user_id,)
        )
        total_days = cursor.fetchone()["total_days"]

        # 连续打卡天数
        cursor.execute(
            """SELECT DISTINCT checkin_date FROM checkin_records
               WHERE user_id=? ORDER BY checkin_date DESC""",
            (user_id,)
        )
        dates = [row["checkin_date"] for row in cursor.fetchall()]
        streak = 0
        today = date.today()
        for i, d in enumerate(dates):
            expected = today - timedelta(days=i)
            if isinstance(d, str):
                d = date.fromisoformat(d)
            if d == expected:
                streak += 1
            else:
                break

        # 各类型训练次数
        cursor.execute(
            """SELECT training_type, COUNT(*) as count, SUM(points) as total_points
               FROM checkin_records WHERE user_id=?
               GROUP BY training_type""",
            (user_id,)
        )
        type_stats = [dict(row) for row in cursor.fetchall()]

        # 最近7天每日积分
        cursor.execute(
            """SELECT checkin_date, SUM(points) as daily_points
               FROM checkin_records
               WHERE user_id=? AND checkin_date >= ?
               GROUP BY checkin_date ORDER BY checkin_date""",
            (user_id, (date.today() - timedelta(days=6)).isoformat())
        )
        daily_points = [dict(row) for row in cursor.fetchall()]

        return {
            "code": 0,
            "data": {
                "total_days": total_days,
                "streak": streak,
                "type_stats": type_stats,
                "daily_points": daily_points
            }
        }
    finally:
        conn.close()


@app.get("/api/leaderboard")
def get_leaderboard():
    """获取排行榜"""
    conn = get_db()
    try:
        cursor = conn.cursor()
        cursor.execute(
            """SELECT u.id, u.name, u.avatar_color, u.current_floor, u.total_points,
               (SELECT COUNT(DISTINCT checkin_date) FROM checkin_records WHERE user_id=u.id) as total_days
               FROM users u ORDER BY u.current_floor DESC"""
        )
        leaderboard = [dict(row) for row in cursor.fetchall()]
        return {"code": 0, "data": leaderboard}
    finally:
        conn.close()


@app.delete("/api/checkin/{record_id}")
def delete_checkin(record_id: int):
    """撤销打卡记录"""
    conn = get_db()
    try:
        cursor = conn.cursor()
        # 获取记录信息
        cursor.execute(
            "SELECT user_id, points FROM checkin_records WHERE id=?",
            (record_id,)
        )
        record = cursor.fetchone()
        if not record:
            raise HTTPException(status_code=404, detail="记录不存在")

        # 删除记录
        cursor.execute("DELETE FROM checkin_records WHERE id=?", (record_id,))

        # 更新用户楼层
        cursor.execute(
            "UPDATE users SET current_floor=current_floor-?, total_points=total_points-? WHERE id=?",
            (record["points"], record["points"], record["user_id"])
        )

        conn.commit()
        return {"code": 0, "msg": "撤销成功"}
    finally:
        conn.close()


@app.post("/api/photo")
def upload_photo(req: PhotoUploadRequest):
    """上传打卡照片"""
    conn = get_db()
    try:
        cursor = conn.cursor()
        # 验证打卡记录存在
        cursor.execute(
            "SELECT id, checkin_date FROM checkin_records WHERE id=? AND user_id=?",
            (req.record_id, req.user_id)
        )
        record = cursor.fetchone()
        if not record:
            raise HTTPException(status_code=404, detail="打卡记录不存在")

        # 检查该记录是否已有照片
        cursor.execute(
            "SELECT id FROM checkin_photos WHERE record_id=?",
            (req.record_id,)
        )
        if cursor.fetchone():
            # 更新已有照片
            cursor.execute(
                "UPDATE checkin_photos SET photo_data=? WHERE record_id=?",
                (req.photo_data, req.record_id)
            )
        else:
            # 插入新照片
            cursor.execute(
                "INSERT INTO checkin_photos (record_id, user_id, photo_data, photo_date) VALUES (?, ?, ?, ?)",
                (req.record_id, req.user_id, req.photo_data, record["checkin_date"])
            )

            conn.commit()
        return {"code": 0, "msg": "照片上传成功"}
    finally:
        conn.close()


@app.get("/api/photos/{user_id}")
def get_photos(user_id: int, days: int = 365):
    """获取用户打卡照片"""
    conn = get_db()
    try:
        cursor = conn.cursor()
        start_date = date.today() - timedelta(days=days)
        cursor.execute(
            """SELECT cp.id, cp.record_id, cp.photo_data, cp.photo_date, cp.created_at,
               cr.training_type
               FROM checkin_photos cp
               LEFT JOIN checkin_records cr ON cp.record_id = cr.id
               WHERE cp.user_id=? AND cp.photo_date >= ?
               ORDER BY cp.photo_date DESC, cp.created_at DESC""",
            (user_id, start_date.isoformat())
        )
        photos = [dict(row) for row in cursor.fetchall()]
        return {"code": 0, "data": photos}
    finally:
        conn.close()


@app.get("/api/photos/record/{record_id}")
def get_photo_by_record(record_id: int):
    """获取某条打卡记录的照片"""
    conn = get_db()
    try:
        cursor = conn.cursor()
        cursor.execute(
            "SELECT id, photo_data, photo_date, created_at FROM checkin_photos WHERE record_id=?",
            (record_id,)
        )
        photo = cursor.fetchone()
        if photo:
            return {"code": 0, "data": dict(photo)}
        else:
            return {"code": 0, "data": None}
    finally:
        conn.close()


@app.post("/api/album/upload")
def upload_album_photo(req: AlbumUploadRequest):
    """独立相册上传（不关联打卡记录）"""
    conn = get_db()
    try:
        cursor = conn.cursor()
        # 验证用户存在
        cursor.execute("SELECT id FROM users WHERE id=?", (req.user_id,))
        if not cursor.fetchone():
            raise HTTPException(status_code=404, detail="用户不存在")

        today = date.today()
        cursor.execute(
            "INSERT INTO checkin_photos (record_id, user_id, photo_data, photo_date) VALUES (NULL, ?, ?, ?)",
            (req.user_id, req.photo_data, today)
        )
        conn.commit()
        return {"code": 0, "msg": "相册照片上传成功"}
    finally:
        conn.close()


@app.delete("/api/photo/{photo_id}")
def delete_photo(photo_id: int):
    """删除照片"""
    conn = get_db()
    try:
        cursor = conn.cursor()
        cursor.execute("DELETE FROM checkin_photos WHERE id=?", (photo_id,))
        conn.commit()
        return {"code": 0, "msg": "照片已删除"}
    finally:
        conn.close()


# 根路径重定向
@app.get("/")
async def root():
    return RedirectResponse(url="/static/index.html")


# 静态文件挂载 - 必须放在最后
app.mount("/static", StaticFiles(directory="static", html=True), name="static")


if __name__ == "__main__":
    import uvicorn
    print("🚀 爱的爬楼机后端启动中...")
    init_db()
    uvicorn.run(app, host="0.0.0.0", port=8000)
