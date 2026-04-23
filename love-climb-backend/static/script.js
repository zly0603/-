// ========== 状态管理 ==========
const state = {
    users: [],
    selectedUserId: null,
    trainingTypes: {},
    milestones: {},
    todayCheckins: [],
    recordViewUserId: null,
    albumFilter: 'all',   // 'all' | user_id
    albumPhotos: [],      // 所有照片扁平数组（含用户信息）
    currentViewerList: [], // 当前查看器上下文照片列表
    currentViewerIndex: 0,
};

// ========== API 配置 ==========
// 后端 API 地址（部署后端后修改此地址）
const API_BASE = '';  // 留空表示同域，部署到不同域时改为如 'https://your-api.com'

// ========== API 请求封装 ==========
async function api(url, options = {}) {
    const fullUrl = url.startsWith('http') ? url : (API_BASE + url);
    try {
        const res = await fetch(fullUrl, {
            headers: { 'Content-Type': 'application/json' },
            ...options,
        });
        const data = await res.json();
        if (!res.ok) {
            throw new Error(data.detail || '请求失败');
        }
        return data;
    } catch (err) {
        if (err.message) throw err;
        throw new Error('网络错误，请稍后重试');
    }
}

// ========== 初始化 ==========
async function init() {
    try {
        const [usersRes, typesRes, milestonesRes] = await Promise.all([
            api('/api/users'),
            api('/api/training-types'),
            api('/api/milestones'),
        ]);
        state.users = usersRes.data;
        state.trainingTypes = typesRes.data;
        state.milestones = milestonesRes.data;

        if (state.users.length > 0) {
            state.selectedUserId = state.users[0].id;
            state.recordViewUserId = state.users[0].id;
        }

        renderAll();
        await refreshTodayCheckins();
    } catch (err) {
        console.error('初始化失败:', err);
        showToast('加载失败，请刷新页面重试', 'error');
    }
}

// ========== 渲染函数 ==========
function renderAll() {
    renderTowerCards();
    renderUserSelector();
    renderTrainingGrid();
    renderLeaderboard();
    renderMilestones();
    renderRecordTabs();
    loadStats();
    loadRecords();
    loadAlbum();
}

// 渲染双人楼层左右对比卡片
function renderTowerCards() {
    const section = document.getElementById('tower-section');
    if (state.users.length < 2) return;

    const user1 = state.users[0];
    const user2 = state.users[1];
    const maxFloor = Math.max(user1.current_floor, user2.current_floor, 1);

    // 计算领先信息
    const diff = Math.abs(user1.current_floor - user2.current_floor);
    const leader = user1.current_floor > user2.current_floor ? user1 : user2.current_floor > user1.current_floor ? user2 : null;

    // 下一个共同里程碑
    const nextMilestoneFloor = Object.keys(state.milestones).map(Number).sort((a, b) => a - b).find(f => f > maxFloor);
    const nextMilestoneDesc = nextMilestoneFloor ? state.milestones[nextMilestoneFloor] : null;

    section.innerHTML = `
        <!-- 装饰背景 -->
        <div class="absolute top-0 left-0 w-48 h-48 bg-gradient-to-br from-indigo-500/10 to-transparent rounded-br-full pointer-events-none"></div>
        <div class="absolute top-0 right-0 w-48 h-48 bg-gradient-to-bl from-pink-500/10 to-transparent rounded-bl-full pointer-events-none"></div>

        <!-- 标题区 -->
        <div class="text-center mb-5 relative z-10">
            <div class="flex items-center justify-center gap-3 mb-2">
                <span class="h-px w-16 bg-gradient-to-r from-transparent to-pink-500/50"></span>
                <h2 class="text-xl font-bold bg-gradient-to-r from-pink-400 via-rose-400 to-purple-400 bg-clip-text text-transparent whitespace-nowrap">
                    💗 爱的爬楼机
                </h2>
                <span class="h-px w-16 bg-gradient-to-l from-transparent to-purple-500/50"></span>
            </div>
            <p class="text-xs text-gray-400">
                ${leader
                    ? `<span class="font-bold" style="color: ${leader.avatar_color}">${leader.name}</span> 领先 <span class="text-yellow-400 font-bold">${diff}</span> 层 🔥`
                    : '💕 势均力敌，爱意同高！'}
            </p>
        </div>

        <!-- 左右对比主体 -->
        <div class="race-track relative z-10">
            <!-- 左侧 - 用户1 -->
            <div class="race-lane race-lane-left">
                <div class="race-header left">
                    <div class="race-avatar" style="background: ${user1.avatar_color};">
                        ${user1.name.charAt(0)}
                    </div>
                    <div class="flex-1">
                        <h3 class="font-bold text-sm">${user1.name}</h3>
                        <div class="race-floor-big" style="color: ${user1.avatar_color}">
                            ${user1.current_floor}<span class="text-xs text-gray-400 font-normal ml-1">F</span>
                        </div>
                        ${leader && leader.id === user1.id ? '<div class="leader-badge">👑 领先</div>' : ''}
                    </div>
                </div>
                <div class="race-bar-container">
                    ${renderHorizontalBar(user1, maxFloor, 'left')}
                </div>
                <div class="race-footer">
                    ${renderMilestoneProgress(user1)}
                </div>
            </div>

            <!-- 中间 - VS 刻度尺 -->
            <div class="flex flex-col items-center">
                <div class="race-vs-top">VS</div>
                <div class="race-ruler w-full">
                    ${renderRuler(maxFloor)}
                </div>
            </div>

            <!-- 右侧 - 用户2 -->
            <div class="race-lane race-lane-right">
                <div class="race-header">
                    <div class="race-avatar" style="background: ${user2.avatar_color};">
                        ${user2.name.charAt(0)}
                    </div>
                    <div class="flex-1">
                        <h3 class="font-bold text-sm">${user2.name}</h3>
                        <div class="race-floor-big" style="color: ${user2.avatar_color}">
                            ${user2.current_floor}<span class="text-xs text-gray-400 font-normal ml-1">F</span>
                        </div>
                        ${leader && leader.id === user2.id ? '<div class="leader-badge">👑 领先</div>' : ''}
                    </div>
                </div>
                <div class="race-bar-container">
                    ${renderHorizontalBar(user2, maxFloor, 'right')}
                </div>
                <div class="race-footer">
                    ${renderMilestoneProgress(user2)}
                </div>
            </div>
        </div>

        ${nextMilestoneDesc ? `
        <div class="mt-5 p-3 rounded-xl bg-gradient-to-r from-yellow-500/10 via-orange-500/10 to-yellow-500/10 border border-yellow-500/20 text-center relative z-10">
            <p class="text-xs text-gray-400 mb-1">🎯 两人共同下一个目标</p>
            <p class="text-sm font-medium text-yellow-300">${nextMilestoneDesc}</p>
            <p class="text-xs text-gray-500 mt-1">还差 <span class="text-yellow-400 font-bold">${nextMilestoneFloor - maxFloor}</span> 层</p>
        </div>` : ''}
    `;
}

// 渲染水平楼层条
function renderHorizontalBar(user, maxFloor, side) {
    // 刻度范围：取最高楼层 * 1.2，至少 10
    const scaleMax = Math.max(Math.ceil(maxFloor * 1.2), 10);
    const pct = Math.min((user.current_floor / scaleMax) * 100, 100);
    const hue = user.id === 1 ? 250 : 330;
    const personEmoji = user.id === 1 ? '🧗‍♂️' : '🧗‍♀️';

    // 用格子可视化楼层（最多显示 50 格，每格代表对应比例）
    const totalBlocks = 50;
    const litBlocks = Math.min(Math.round((user.current_floor / scaleMax) * totalBlocks), totalBlocks);

    let blocksHtml = '';
    for (let i = 0; i < totalBlocks; i++) {
        const isLit = i < litBlocks;
        const lightness = 40 + (i / totalBlocks) * 30;
        const bg = isLit ? `hsl(${hue}, 75%, ${lightness}%)` : 'rgba(255,255,255,0.04)';
        const shadow = isLit ? `box-shadow: 0 0 6px hsl(${hue}, 75%, ${lightness}%, 0.6);` : '';
        blocksHtml += `<div class="race-block ${isLit ? 'lit' : ''}" style="background: ${bg}; ${shadow}"></div>`;
    }

    // 方向处理：左侧从右往左增长，右侧从左往右增长
    const flexDir = side === 'left' ? 'flex-direction: row-reverse;' : '';

    return `
        <div class="race-blocks" style="${flexDir}">
            ${blocksHtml}
        </div>
        <div class="race-climber race-climber-${side}" style="bottom: calc(${pct}% - 14px);">
            ${personEmoji}
        </div>
    `;
}

// 渲染中间刻度标尺
function renderRuler(maxFloor) {
    const milestoneFloors = Object.keys(state.milestones).map(Number).sort((a, b) => a - b);
    const scaleMax = Math.max(Math.ceil(maxFloor * 1.2), 10);

    // 挑选合适的刻度：0、里程碑、当前最高楼层
    const ticks = new Set([0]);
    milestoneFloors.forEach(f => {
        if (f <= scaleMax) ticks.add(f);
    });
    if (maxFloor > 0) ticks.add(maxFloor);

    let tickArr = [...ticks].sort((a, b) => a - b);

    // 过滤靠得太近的刻度（避免重叠）
    const minGap = scaleMax * 0.08;
    const filtered = [tickArr[0]];
    for (let i = 1; i < tickArr.length; i++) {
        if (tickArr[i] - filtered[filtered.length - 1] >= minGap || tickArr[i] === maxFloor) {
            filtered.push(tickArr[i]);
        }
    }

    return filtered.map(f => {
        const isMilestone = milestoneFloors.includes(f);
        const isCurrent = f === maxFloor && f > 0;
        const pct = (f / scaleMax) * 100;
        const cls = isCurrent ? 'current' : (isMilestone ? 'milestone' : '');
        const icon = isCurrent ? '📍' : (isMilestone ? '🎯' : '');
        return `<div class="ruler-tick" style="bottom: ${pct}%;">
            <span class="ruler-label ${cls}">${icon}${f}F</span>
        </div>`;
    }).join('');
}

// 渲染里程碑进度
function renderMilestoneProgress(user) {
    const nextMilestone = getNextMilestone(user.current_floor);
    const prevFloor = getPrevMilestoneFloor(user.current_floor);
    const progress = nextMilestone
        ? Math.min(100, ((user.current_floor - prevFloor) / (nextMilestone.floor - prevFloor)) * 100)
        : 100;

    return `
        <div class="flex justify-between items-center text-xs mb-1.5">
            <span class="text-gray-400 font-mono">${user.total_points}分</span>
            <span class="text-gray-500 truncate ml-2 text-right" style="max-width: 70%;" title="${nextMilestone ? nextMilestone.desc : '🌟 最高里程碑'}">
                ${nextMilestone ? `→ ${nextMilestone.floor}F` : '🌟 MAX'}
            </span>
        </div>
        <div class="h-1.5 bg-slate-700/60 rounded-full overflow-hidden">
            <div class="progress-bar h-full rounded-full" style="width: ${progress}%; background: linear-gradient(90deg, ${user.avatar_color}, ${user.id === 1 ? '#818CF8' : '#F472B6'})"></div>
        </div>
    `;
}

// 渲染用户选择器
function renderUserSelector() {
    const container = document.getElementById('user-selector');
    container.innerHTML = state.users.map(user => `
        <button class="user-tab flex items-center gap-2 px-4 py-2 rounded-xl border ${state.selectedUserId === user.id ? 'active border-purple-500 bg-purple-500/20' : 'border-white/10 bg-white/5 hover:bg-white/10'}"
                data-user-id="${user.id}">
            <div class="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold" style="background: ${user.avatar_color}">
                ${user.name.charAt(0)}
            </div>
            <span class="font-medium">${user.name}</span>
        </button>
    `).join('');
}

// 渲染训练类型网格
function renderTrainingGrid() {
    const container = document.getElementById('training-grid');
    const types = state.trainingTypes;
    container.innerHTML = Object.entries(types).map(([key, t]) => {
        const isChecked = state.todayCheckins.includes(key);
        return `
        <button class="checkin-btn ${isChecked ? 'checked' : ''} flex flex-col items-center gap-2 p-4 rounded-xl border ${isChecked ? 'border-green-500/30 bg-green-500/10' : 'border-white/10 bg-white/5 hover:border-purple-500/50 hover:bg-purple-500/10'}"
                data-training="${key}" ${isChecked ? 'disabled' : ''}>
            <span class="text-3xl">${t.emoji}</span>
            <span class="font-bold text-sm">${t.name}</span>
            <span class="text-xs ${isChecked ? 'text-green-400' : 'text-purple-400'}">
                ${isChecked ? '✅ 已打卡' : `+${t.points}层`}
            </span>
        </button>`;
    }).join('');
}

// 渲染排行榜
function renderLeaderboard() {
    const container = document.getElementById('leaderboard-content');
    api('/api/leaderboard').then(res => {
        const data = res.data;
        container.innerHTML = data.map((user, index) => {
            const rankIcon = index === 0 ? '<span class="crown">👑</span>' : `<span class="text-gray-500">#${index + 1}</span>`;
            return `
            <div class="flex items-center gap-3 p-3 rounded-xl ${index === 0 ? 'bg-yellow-500/10 border border-yellow-500/20' : 'hover:bg-white/5'} mb-2 transition-colors">
                <div class="w-8 text-center text-lg">${rankIcon}</div>
                <div class="w-10 h-10 rounded-full flex items-center justify-center font-bold" style="background: ${user.avatar_color}">
                    ${user.name.charAt(0)}
                </div>
                <div class="flex-1">
                    <p class="font-bold">${user.name}</p>
                    <p class="text-xs text-gray-400">${user.total_days}天打卡</p>
                </div>
                <div class="text-right">
                    <p class="font-bold text-lg" style="color: ${user.avatar_color}">${user.current_floor}F</p>
                    <p class="text-xs text-gray-400">${user.total_points}积分</p>
                </div>
            </div>`;
        }).join('');
    });
}

// 渲染里程碑
function renderMilestones() {
    const container = document.getElementById('milestones-content');
    const milestones = state.milestones;
    const maxFloor = Math.max(...state.users.map(u => u.current_floor), 0);

    const nextFloor = Object.keys(milestones).map(Number).sort((a, b) => a - b).find(f => f > maxFloor);

    container.innerHTML = Object.entries(milestones)
        .sort(([a], [b]) => Number(a) - Number(b))
        .map(([floor, desc]) => {
            const floorNum = Number(floor);
            const isReached = state.users.some(u => u.current_floor >= floorNum);
            const isNext = floorNum === nextFloor;
            const reachedBy = state.users.filter(u => u.current_floor >= floorNum).map(u => u.name).join('、');

            return `
            <div class="milestone-item ${isReached ? 'reached' : ''} ${isNext ? 'next' : ''} p-3 rounded-xl border ${isReached ? 'border-green-500/20' : isNext ? 'border-yellow-500/20' : 'border-white/5'} flex items-center gap-3">
                <div class="text-2xl">${isReached ? '✅' : isNext ? '🎯' : '🔒'}</div>
                <div class="flex-1">
                    <p class="font-medium text-sm">${desc}</p>
                    ${isReached ? `<p class="text-xs text-green-400">${reachedBy} 已到达</p>` : isNext ? '<p class="text-xs text-yellow-400">下一个目标！</p>' : `<p class="text-xs text-gray-500">还需 ${floorNum}F</p>`}
                </div>
                <span class="text-sm font-mono text-gray-400">${floor}F</span>
            </div>`;
        }).join('');
}

// 渲染记录标签页
function renderRecordTabs() {
    const container = document.getElementById('record-user-tabs');
    container.innerHTML = state.users.map(user => `
        <button class="px-3 py-1 rounded-lg text-sm font-medium transition-colors ${state.recordViewUserId === user.id ? 'bg-purple-600 text-white' : 'bg-white/5 text-gray-400 hover:bg-white/10'}"
                data-record-user="${user.id}">
            ${user.name}
        </button>
    `).join('');
}

// 加载统计数据
async function loadStats() {
    for (const user of state.users) {
        const idx = state.users.indexOf(user) + 1;
        const titleEl = document.getElementById(`stats-title-${idx}`);
        const contentEl = document.getElementById(`stats-content-${idx}`);

        titleEl.innerHTML = `<span class="flex items-center gap-2"><span class="w-3 h-3 rounded-full" style="background: ${user.avatar_color}"></span>${user.name} 的训练统计</span>`;

        try {
            const res = await api(`/api/stats/${user.id}`);
            const stats = res.data;

            const streakHtml = stats.streak > 0
                ? `<span class="flame-icon">🔥</span> 连续 ${stats.streak} 天`
                : '暂无连续打卡';

            const typeStatsHtml = Object.entries(state.trainingTypes).map(([key, t]) => {
                const stat = stats.type_stats.find(s => s.training_type === key);
                const count = stat ? stat.count : 0;
                const maxCount = Math.max(...stats.type_stats.map(s => s.count), 1);
                const width = (count / maxCount) * 100;
                return `
                <div class="flex items-center gap-2 mb-2">
                    <span class="w-16 text-xs text-gray-400">${t.emoji} ${t.name}</span>
                    <div class="flex-1 h-4 bg-slate-700 rounded-full overflow-hidden">
                        <div class="stat-bar h-full rounded-full" style="width: ${width}%; background: ${user.avatar_color}"></div>
                    </div>
                    <span class="text-xs font-mono w-8 text-right">${count}次</span>
                </div>`;
            }).join('');

            contentEl.innerHTML = `
                <div class="grid grid-cols-2 gap-3 mb-4">
                    <div class="bg-slate-800/50 rounded-xl p-3 text-center">
                        <p class="text-2xl font-bold" style="color: ${user.avatar_color}">${stats.total_days}</p>
                        <p class="text-xs text-gray-400">总打卡天数</p>
                    </div>
                    <div class="bg-slate-800/50 rounded-xl p-3 text-center">
                        <p class="text-2xl font-bold text-orange-400">${streakHtml}</p>
                        <p class="text-xs text-gray-400">连续打卡</p>
                    </div>
                </div>
                <h4 class="text-sm font-medium text-gray-400 mb-2">训练分布</h4>
                ${typeStatsHtml}
            `;
        } catch (err) {
            contentEl.innerHTML = '<p class="text-gray-500 text-center py-4">暂无数据</p>';
        }
    }
}

// 加载打卡记录
async function loadRecords() {
    const container = document.getElementById('records-content');
    if (!state.recordViewUserId) {
        container.innerHTML = '<p class="text-gray-500 text-center py-8">暂无记录</p>';
        return;
    }

    try {
        const res = await api(`/api/records/${state.recordViewUserId}`);
        const records = res.data;

        if (records.length === 0) {
            container.innerHTML = '<p class="text-gray-500 text-center py-8">暂无打卡记录，快去打卡吧！💪</p>';
            return;
        }

        // 按日期分组
        const grouped = {};
        records.forEach(r => {
            if (!grouped[r.checkin_date]) grouped[r.checkin_date] = [];
            grouped[r.checkin_date].push(r);
        });

        container.innerHTML = Object.entries(grouped).map(([date, items]) => {
            const totalPoints = items.reduce((sum, i) => sum + i.points, 0);
            const isToday = date === new Date().toISOString().split('T')[0];

            return `
            <div class="mb-3">
                <div class="flex items-center gap-2 mb-2">
                    <span class="text-sm font-medium ${isToday ? 'text-purple-400' : 'text-gray-400'}">${isToday ? '📅 今天' : date}</span>
                    <span class="text-xs text-gray-500">+${totalPoints}层</span>
                </div>
                ${items.map(item => {
                    const t = state.trainingTypes[item.training_type] || {};
                    const hasPhoto = item.has_photo;
                    return `
                    <div class="record-item rounded-lg ml-4 mb-1">
                        <div class="flex items-center gap-3 p-2">
                            <span class="text-xl">${t.emoji || '🏋️'}</span>
                            <div class="flex-1">
                                <span class="text-sm font-medium">${t.name || item.training_type}</span>
                                <span class="text-xs text-purple-400 ml-2">+${item.points}层</span>
                            </div>
                            <span class="text-xs text-gray-500">${item.created_at.split(' ')[1]}</span>
                            <button class="photo-btn text-xs px-2 py-1 rounded transition-colors ${hasPhoto ? 'text-green-400 hover:text-green-300 hover:bg-green-500/10' : 'text-blue-400 hover:text-blue-300 hover:bg-blue-500/10'}" data-photo-record="${item.id}" data-has-photo="${hasPhoto}" title="${hasPhoto ? '查看/更换照片' : '上传照片'}">
                                <i class="fas ${hasPhoto ? 'fa-image' : 'fa-camera'}"></i> ${hasPhoto ? '照片' : '拍照'}
                            </button>
                            ${isToday ? `<button class="text-xs text-red-400 hover:text-red-300 px-2 py-1 rounded hover:bg-red-500/10 transition-colors" data-delete-id="${item.id}">撤销</button>` : ''}
                        </div>
                        ${hasPhoto && item.photo_data ? `
                        <div class="photo-preview ml-10 mr-2 mb-2">
                            <img src="${item.photo_data}" class="rounded-lg max-h-40 object-cover cursor-pointer hover:opacity-80 transition-opacity border border-white/10" data-view-photo="${item.photo_data}" alt="打卡照片">
                        </div>` : ''}
                    </div>`;
                }).join('')}
            </div>`;
        }).join('');
    } catch (err) {
        container.innerHTML = '<p class="text-red-400 text-center py-4">加载失败</p>';
    }
}

// 刷新今日打卡状态
async function refreshTodayCheckins() {
    if (!state.selectedUserId) return;
    try {
        const res = await api(`/api/today-checkins/${state.selectedUserId}`);
        state.todayCheckins = res.data;
        renderTrainingGrid();
    } catch (err) {
        console.error('获取今日打卡失败:', err);
    }
}

// ========== 相册功能 ==========
async function loadAlbum() {
    try {
        // 并行获取所有用户的照片
        const results = await Promise.all(
            state.users.map(u => api(`/api/photos/${u.id}?days=365`).then(r => ({
                userId: u.id,
                user: u,
                photos: r.data || []
            })).catch(() => ({ userId: u.id, user: u, photos: [] })))
        );

        // 打平并附加用户信息
        const allPhotos = [];
        results.forEach(({ user, photos }) => {
            photos.forEach(p => {
                allPhotos.push({
                    ...p,
                    user_id: user.id,
                    user_name: user.name,
                    user_color: user.avatar_color,
                });
            });
        });

        // 按日期+创建时间倒序
        allPhotos.sort((a, b) => {
            if (a.photo_date !== b.photo_date) {
                return b.photo_date.localeCompare(a.photo_date);
            }
            return b.created_at.localeCompare(a.created_at);
        });

        state.albumPhotos = allPhotos;
        renderAlbumFilters();
        renderAlbumContent();
    } catch (err) {
        console.error('加载相册失败:', err);
        document.getElementById('album-content').innerHTML =
            '<div class="album-empty"><div class="album-empty-icon">⚠️</div><p>加载相册失败</p></div>';
    }
}

// 渲染相册筛选按钮
function renderAlbumFilters() {
    const container = document.getElementById('album-filters');
    // 清理除"全部"外的用户筛选按钮（保留第一个全部按钮）
    const userBtns = state.users.map(u => `
        <button class="album-filter ${state.albumFilter === String(u.id) ? 'active' : ''}" data-filter="${u.id}">
            <span class="user-dot" style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${u.avatar_color}"></span>
            ${u.name}
        </button>
    `).join('');

    container.innerHTML = `
        <button class="album-filter ${state.albumFilter === 'all' ? 'active' : ''}" data-filter="all">
            <i class="fas fa-th"></i> 全部
        </button>
        ${userBtns}
    `;
}

// 渲染相册内容
function renderAlbumContent() {
    const container = document.getElementById('album-content');
    const countEl = document.getElementById('album-count');

    // 根据筛选过滤
    const filtered = state.albumFilter === 'all'
        ? state.albumPhotos
        : state.albumPhotos.filter(p => String(p.user_id) === String(state.albumFilter));

    countEl.textContent = filtered.length > 0 ? `共 ${filtered.length} 张` : '';

    if (filtered.length === 0) {
        container.innerHTML = `
            <div class="album-empty">
                <div class="album-empty-icon">📸</div>
                <p class="text-sm">还没有照片哦~</p>
                <p class="text-xs mt-1 text-gray-500">去打卡记录里上传训练照片，记录你们的成长轨迹吧！</p>
            </div>
        `;
        return;
    }

    // 按日期分组
    const grouped = {};
    filtered.forEach(p => {
        if (!grouped[p.photo_date]) grouped[p.photo_date] = [];
        grouped[p.photo_date].push(p);
    });

    const today = new Date().toISOString().split('T')[0];
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];

    container.innerHTML = Object.entries(grouped).map(([date, photos]) => {
        let dateLabel = date;
        if (date === today) dateLabel = '📅 今天';
        else if (date === yesterday) dateLabel = '📆 昨天';
        else {
            const d = new Date(date);
            const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
            dateLabel = `${date.slice(5).replace('-', '月')}日 · ${weekdays[d.getDay()]}`;
        }

        return `
        <div class="album-date-group">
            <div class="album-date-header">
                <span class="album-date-badge">
                    <i class="fas fa-calendar-day"></i> ${dateLabel}
                </span>
                <span class="text-xs text-gray-500">${photos.length} 张</span>
                <div class="album-date-line"></div>
            </div>
            <div class="album-grid">
                ${photos.map((p, idx) => {
                    const isAlbumOnly = !p.training_type;
                    const trainingType = state.trainingTypes[p.training_type] || {};
                    const globalIdx = filtered.indexOf(p);
                    const tagEmoji = isAlbumOnly ? '📷' : (trainingType.emoji || '🏋️');
                    const tagName = isAlbumOnly ? '生活照' : (trainingType.name || '训练');
                    return `
                    <div class="album-item" data-album-index="${globalIdx}">
                        <span class="album-user-tag">
                            <span class="user-dot" style="background: ${p.user_color}"></span>
                            ${p.user_name}
                        </span>
                        <img src="${p.photo_data}" alt="相册照片" loading="lazy">
                        <div class="album-item-overlay">
                            <span class="album-training-tag">
                                ${tagEmoji} ${tagName}
                            </span>
                            <span class="text-gray-300">${p.created_at.split(' ')[1].slice(0, 5)}</span>
                        </div>
                    </div>`;
                }).join('')}
            </div>
        </div>`;
    }).join('');
}

// ========== 辅助函数 ==========
function getNextMilestone(currentFloor) {
    const floors = Object.keys(state.milestones).map(Number).sort((a, b) => a - b);
    const next = floors.find(f => f > currentFloor);
    return next ? { floor: next, desc: state.milestones[next] } : null;
}

function getPrevMilestoneFloor(currentFloor) {
    const floors = Object.keys(state.milestones).map(Number).sort((a, b) => a - b);
    let prev = 0;
    for (const f of floors) {
        if (f >= currentFloor) break;
        prev = f;
    }
    return prev;
}

// Toast 提示
function showToast(msg, type = 'info') {
    const toast = document.createElement('div');
    const bgColor = type === 'error' ? 'bg-red-600' : type === 'success' ? 'bg-green-600' : 'bg-purple-600';
    toast.className = `fixed top-20 left-1/2 -translate-x-1/2 ${bgColor} text-white px-6 py-3 rounded-xl shadow-2xl z-[100] text-sm font-medium transition-all duration-300 opacity-0 translate-y-2`;
    toast.textContent = msg;
    document.body.appendChild(toast);

    requestAnimationFrame(() => {
        toast.classList.remove('opacity-0', 'translate-y-2');
        toast.classList.add('opacity-100', 'translate-y-0');
    });

    setTimeout(() => {
        toast.classList.add('opacity-0', 'translate-y-2');
        setTimeout(() => toast.remove(), 300);
    }, 2500);
}

// 显示成功弹窗
function showSuccessModal(data) {
    const modal = document.getElementById('success-modal');
    const content = document.getElementById('modal-content');
    const emoji = document.getElementById('modal-emoji');
    const title = document.getElementById('modal-title');
    const desc = document.getElementById('modal-desc');
    const milestoneDiv = document.getElementById('modal-milestone');
    const milestoneText = document.getElementById('milestone-text');

    emoji.textContent = state.trainingTypes[data.training_type]?.emoji || '🎉';
    title.textContent = `${data.training_name} 打卡成功！`;
    desc.innerHTML = `恭喜爬了 <span class="text-purple-400 font-bold">+${data.points_earned}层</span>，当前在 <span class="text-white font-bold">${data.new_floor}楼</span>！`;

    if (data.milestone) {
        milestoneDiv.classList.remove('hidden');
        milestoneText.textContent = `🎊 达成里程碑：${data.milestone.desc}`;
    } else {
        milestoneDiv.classList.add('hidden');
    }

    modal.classList.remove('hidden');
    requestAnimationFrame(() => content.classList.add('modal-show'));

    // 粒子效果
    createParticles(modal);
}

// 创建粒子效果
function createParticles(container) {
    const emojis = ['⭐', '✨', '🌟', '💫', '🎉', '🎊'];
    for (let i = 0; i < 12; i++) {
        const particle = document.createElement('span');
        particle.className = 'float-particle';
        particle.textContent = emojis[Math.floor(Math.random() * emojis.length)];
        particle.style.left = `${30 + Math.random() * 40}%`;
        particle.style.top = `${40 + Math.random() * 20}%`;
        particle.style.fontSize = `${16 + Math.random() * 16}px`;
        particle.style.animationDelay = `${Math.random() * 0.5}s`;
        container.appendChild(particle);
        setTimeout(() => particle.remove(), 2000);
    }
}

// ========== 事件绑定 ==========
function bindEvents() {
    // 用户选择
    document.getElementById('user-selector').addEventListener('click', async (e) => {
        const btn = e.target.closest('[data-user-id]');
        if (!btn) return;
        state.selectedUserId = Number(btn.dataset.userId);
        renderUserSelector();
        await refreshTodayCheckins();
    });

    // 训练打卡
    document.getElementById('training-grid').addEventListener('click', async (e) => {
        const btn = e.target.closest('[data-training]');
        if (!btn || btn.classList.contains('checked') || btn.disabled) return;

        const trainingType = btn.dataset.training;
        btn.disabled = true;
        btn.innerHTML = '<span class="text-2xl animate-spin">⏳</span><span class="text-xs">打卡中...</span>';

        try {
            const res = await api('/api/checkin', {
                method: 'POST',
                body: JSON.stringify({
                    user_id: state.selectedUserId,
                    training_type: trainingType,
                }),
            });

            // 更新本地状态
            const userData = state.users.find(u => u.id === state.selectedUserId);
            if (userData) {
                userData.current_floor = res.data.new_floor;
                userData.total_points = res.data.total_points;
            }

            state.todayCheckins.push(trainingType);

            // 显示成功弹窗
            showSuccessModal({ ...res.data, training_type: trainingType });

            // 刷新界面
            renderTowerCards();
            renderTrainingGrid();
            renderLeaderboard();
            renderMilestones();
            loadStats();
            loadRecords();
        } catch (err) {
            showToast(err.message, 'error');
            renderTrainingGrid();
        }
    });

    // 关闭成功弹窗
    document.getElementById('modal-close').addEventListener('click', () => {
        const modal = document.getElementById('success-modal');
        const content = document.getElementById('modal-content');
        content.classList.remove('modal-show');
        setTimeout(() => modal.classList.add('hidden'), 300);
    });

    document.getElementById('success-modal').addEventListener('click', (e) => {
        if (e.target === e.currentTarget) {
            document.getElementById('modal-close').click();
        }
    });

    // 记录标签页切换
    document.getElementById('record-user-tabs').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-record-user]');
        if (!btn) return;
        state.recordViewUserId = Number(btn.dataset.recordUser);
        renderRecordTabs();
        loadRecords();
    });

    // 撤销打卡
    document.getElementById('records-content').addEventListener('click', (e) => {
        // 撤销按钮
        const deleteBtn = e.target.closest('[data-delete-id]');
        if (deleteBtn) {
            const recordId = deleteBtn.dataset.deleteId;
            showConfirmModal(recordId);
            return;
        }

        // 照片上传按钮
        const photoBtn = e.target.closest('[data-photo-record]');
        if (photoBtn) {
            const recordId = photoBtn.dataset.photoRecord;
            openPhotoUpload(recordId);
            return;
        }

        // 查看大图
        const viewPhoto = e.target.closest('[data-view-photo]');
        if (viewPhoto) {
            const photoSrc = viewPhoto.dataset.viewPhoto;
            showPhotoViewer(photoSrc);
            return;
        }
    });

    // 确认弹窗
    document.getElementById('confirm-cancel').addEventListener('click', () => {
        document.getElementById('confirm-modal').classList.add('hidden');
    });

    document.getElementById('confirm-ok').addEventListener('click', async () => {
        const recordId = document.getElementById('confirm-ok').dataset.recordId;
        document.getElementById('confirm-modal').classList.add('hidden');

        try {
            await api(`/api/checkin/${recordId}`, { method: 'DELETE' });
            showToast('撤销成功', 'success');

            // 刷新所有数据
            const usersRes = await api('/api/users');
            state.users = usersRes.data;
            await refreshTodayCheckins();
            renderAll();
        } catch (err) {
            showToast(err.message, 'error');
        }
    });

    // 刷新按钮
    document.getElementById('btn-refresh').addEventListener('click', async () => {
        const btn = document.getElementById('btn-refresh');
        btn.querySelector('i').classList.add('animate-spin');

        try {
            const usersRes = await api('/api/users');
            state.users = usersRes.data;
            await refreshTodayCheckins();
            renderAll();
            showToast('数据已刷新', 'success');
        } catch (err) {
            showToast('刷新失败', 'error');
        } finally {
            btn.querySelector('i').classList.remove('animate-spin');
        }
    });

    // 照片查看器关闭
    document.getElementById('photo-viewer').addEventListener('click', (e) => {
        // 点击背景（非图片、非按钮、非信息条）时关闭
        if (e.target.id === 'photo-viewer' || e.target.closest('#viewer-close')) {
            document.getElementById('photo-viewer').classList.add('hidden');
        }
    });

    // 查看器上下切换
    document.getElementById('viewer-prev').addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.currentViewerList.length === 0) return;
        state.currentViewerIndex = (state.currentViewerIndex - 1 + state.currentViewerList.length) % state.currentViewerList.length;
        updateViewerPhoto();
    });

    document.getElementById('viewer-next').addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.currentViewerList.length === 0) return;
        state.currentViewerIndex = (state.currentViewerIndex + 1) % state.currentViewerList.length;
        updateViewerPhoto();
    });

    // 键盘导航
    document.addEventListener('keydown', (e) => {
        const viewer = document.getElementById('photo-viewer');
        if (viewer.classList.contains('hidden')) return;
        if (e.key === 'Escape') viewer.classList.add('hidden');
        else if (e.key === 'ArrowLeft') document.getElementById('viewer-prev').click();
        else if (e.key === 'ArrowRight') document.getElementById('viewer-next').click();
    });

    // 相册筛选
    document.getElementById('album-filters').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-filter]');
        if (!btn) return;
        state.albumFilter = btn.dataset.filter;
        renderAlbumFilters();
        renderAlbumContent();
    });

    // 相册图片点击 → 打开查看器（带上下切换）
    document.getElementById('album-content').addEventListener('click', (e) => {
        const item = e.target.closest('[data-album-index]');
        if (!item) return;
        const idx = parseInt(item.dataset.albumIndex);
        // 按当前筛选构建上下文列表
        const filtered = state.albumFilter === 'all'
            ? state.albumPhotos
            : state.albumPhotos.filter(p => String(p.user_id) === String(state.albumFilter));
        if (filtered[idx]) {
            showPhotoViewer(filtered[idx].photo_data, filtered, idx);
        }
    });
}

function showConfirmModal(recordId) {
    const modal = document.getElementById('confirm-modal');
    document.getElementById('confirm-ok').dataset.recordId = recordId;
    modal.classList.remove('hidden');
}

// ========== 照片功能 ==========
function openPhotoUpload(recordId) {
    // 创建隐藏的文件输入
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.capture = 'environment'; // 支持手机拍照
    input.onchange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        // 检查文件大小（限制2MB）
        if (file.size > 2 * 1024 * 1024) {
            showToast('照片太大了，请选择2MB以内的照片', 'error');
            return;
        }

        showToast('正在上传照片...', 'info');

        try {
            // 压缩并转为base64
            const base64 = await compressAndConvert(file, 800, 0.7);

            await api('/api/photo', {
                method: 'POST',
                body: JSON.stringify({
                    record_id: parseInt(recordId),
                    user_id: state.recordViewUserId,
                    photo_data: base64,
                }),
            });

            showToast('📸 照片上传成功！', 'success');
            loadRecords(); // 刷新记录
            loadAlbum();   // 刷新相册
        } catch (err) {
            showToast(err.message || '上传失败', 'error');
        }
    };
    input.click();
}

// 压缩图片并转为base64
function compressAndConvert(file, maxSize, quality) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                let w = img.width;
                let h = img.height;

                // 等比缩放
                if (w > maxSize || h > maxSize) {
                    if (w > h) {
                        h = Math.round((h * maxSize) / w);
                        w = maxSize;
                    } else {
                        w = Math.round((w * maxSize) / h);
                        h = maxSize;
                    }
                }

                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, w, h);
                resolve(canvas.toDataURL('image/jpeg', quality));
            };
            img.onerror = reject;
            img.src = e.target.result;
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

// 显示照片大图查看器
function showPhotoViewer(photoSrc, photoList = null, index = 0) {
    const viewer = document.getElementById('photo-viewer');
    const prevBtn = document.getElementById('viewer-prev');
    const nextBtn = document.getElementById('viewer-next');

    if (photoList && photoList.length > 1) {
        state.currentViewerList = photoList;
        state.currentViewerIndex = index;
        prevBtn.classList.remove('hidden');
        nextBtn.classList.remove('hidden');
        updateViewerPhoto();
    } else {
        state.currentViewerList = [];
        state.currentViewerIndex = 0;
        prevBtn.classList.add('hidden');
        nextBtn.classList.add('hidden');
        const img = document.getElementById('viewer-photo');
        const info = document.getElementById('viewer-info');
        img.src = photoSrc;
        info.classList.add('hidden');
    }

    viewer.classList.remove('hidden');
}

// 更新查看器显示
function updateViewerPhoto() {
    const list = state.currentViewerList;
    if (list.length === 0) return;
    const idx = state.currentViewerIndex;
    const photo = list[idx];
    const img = document.getElementById('viewer-photo');
    const info = document.getElementById('viewer-info');

    img.src = photo.photo_data;
    const isAlbumOnly = !photo.training_type;
    const trainingType = state.trainingTypes[photo.training_type] || {};
    const tagEmoji = isAlbumOnly ? '📷' : (trainingType.emoji || '🏋️');
    const tagName = isAlbumOnly ? '生活照' : (trainingType.name || '训练');
    info.innerHTML = `
        <span style="color: ${photo.user_color}; font-weight: 600;">${photo.user_name}</span>
        · ${tagEmoji} ${tagName}
        · ${photo.photo_date} ${photo.created_at.split(' ')[1].slice(0, 5)}
        <span class="ml-2 text-gray-400">${idx + 1} / ${list.length}</span>
    `;
    info.classList.remove('hidden');
}

// ========== 随机摇奖励 ==========
// 爱的奖励池：情侣仪式感小奖励
const LOTTERY_POOL = [
    { emoji: '💋', text: '一个甜甜的吻' },
    { emoji: '🤗', text: '一个长长的拥抱（至少30秒）' },
    { emoji: '🍦', text: '对方请吃一支冰淇淋' },
    { emoji: '🧋', text: '对方请喝一杯奶茶' },
    { emoji: '🎬', text: '一起看一部电影' },
    { emoji: '🍜', text: '对方请吃一顿饭' },
    { emoji: '💆', text: '10分钟肩颈按摩' },
    { emoji: '🎵', text: '为对方唱一首歌' },
    { emoji: '💌', text: '手写一张小情书' },
    { emoji: '📸', text: '拍一组情侣合照' },
    { emoji: '🌹', text: '送对方一朵花' },
    { emoji: '🎁', text: '送一份小惊喜礼物' },
    { emoji: '🍰', text: '一起吃一块蛋糕' },
    { emoji: '☕', text: '约一次早晨的咖啡' },
    { emoji: '🚶', text: '晚饭后手牵手散步' },
    { emoji: '🛌', text: '早起做一次爱心早餐' },
    { emoji: '🧹', text: '今天的家务对方包了' },
    { emoji: '📱', text: '放下手机专心陪伴1小时' },
    { emoji: '🎮', text: '一起玩一局游戏' },
    { emoji: '🎤', text: '一起去K一次歌' },
    { emoji: '🧸', text: '把对方抱在怀里睡觉' },
    { emoji: '💄', text: '为对方化妆/理发一次' },
    { emoji: '🥤', text: '许愿对方实现一个小心愿' },
    { emoji: '😘', text: '连续夸对方3个优点' },
    { emoji: '🌙', text: '睡前晚安故事一则' },
    { emoji: '🎡', text: '周末一起逛一次游乐园' },
    { emoji: '🏖️', text: '规划一次短途出游' },
    { emoji: '💝', text: '今天所有决定都听对方的' },
];

// 摇奖状态
const lotteryState = {
    isSpinning: false,
    lastResult: null,
};

function initLottery() {
    // 填充奖池数量
    const countEl = document.getElementById('lottery-pool-count');
    if (countEl) countEl.textContent = LOTTERY_POOL.length;

    // 按钮打开弹窗
    const openBtn = document.getElementById('btn-lottery');
    openBtn && openBtn.addEventListener('click', openLotteryModal);

    // 关闭
    document.getElementById('lottery-close').addEventListener('click', closeLotteryModal);
    document.getElementById('lottery-modal').addEventListener('click', (e) => {
        if (e.target.id === 'lottery-modal') closeLotteryModal();
    });

    // 抽奖按钮
    document.getElementById('lottery-draw').addEventListener('click', drawLottery);
    document.getElementById('lottery-again').addEventListener('click', drawLottery);
}

function openLotteryModal() {
    const modal = document.getElementById('lottery-modal');
    modal.classList.remove('hidden');
    resetLotteryUI();
    // 准备初始展示项
    renderInitialTrack();
}

function closeLotteryModal() {
    if (lotteryState.isSpinning) return; // 抽奖中不可关闭
    const modal = document.getElementById('lottery-modal');
    modal.classList.add('hidden');
}

function resetLotteryUI() {
    document.getElementById('lottery-result').classList.add('hidden');
    document.getElementById('lottery-draw').classList.remove('hidden');
    document.getElementById('lottery-again').classList.add('hidden');
    document.getElementById('lottery-draw-text').textContent = '开始摇奖';
    document.getElementById('lottery-card').classList.remove('winner');
}

// 渲染初始轨道（静态展示几个奖励项，用于美观）
function renderInitialTrack() {
    const track = document.getElementById('lottery-track');
    track.classList.remove('spinning', 'fast');
    track.style.transition = 'none';
    track.style.transform = 'translateY(0)';

    // 初始展示前3项
    const initialItems = LOTTERY_POOL.slice(0, 3);
    track.innerHTML = initialItems.map(it => renderSlotItem(it)).join('');

    // 让第一项居中显示
    requestAnimationFrame(() => {
        track.style.transform = 'translateY(0)';
    });
}

function renderSlotItem(item) {
    return `
        <div class="lottery-slot-item">
            <span class="item-emoji">${item.emoji}</span>
            <span class="item-text">${item.text}</span>
        </div>
    `;
}

async function drawLottery() {
    if (lotteryState.isSpinning) return;
    lotteryState.isSpinning = true;

    // 隐藏结果，改变按钮状态
    document.getElementById('lottery-result').classList.add('hidden');
    document.getElementById('lottery-again').classList.add('hidden');
    const drawBtn = document.getElementById('lottery-draw');
    drawBtn.disabled = true;
    document.getElementById('lottery-draw-text').textContent = '摇奖中...';
    document.getElementById('lottery-card').classList.remove('winner');

    const track = document.getElementById('lottery-track');

    // 构建一个长序列：多轮完整池 + 最终命中项
    const rounds = 5; // 滚动圈数
    const winnerIdx = Math.floor(Math.random() * LOTTERY_POOL.length);
    const winner = LOTTERY_POOL[winnerIdx];

    // 先生成打乱但包含完整池的序列
    const sequence = [];
    for (let i = 0; i < rounds; i++) {
        // 每轮打乱一次
        const shuffled = [...LOTTERY_POOL].sort(() => Math.random() - 0.5);
        sequence.push(...shuffled);
    }
    // 最后加上中奖项作为结束位置
    sequence.push(winner);
    // 为了观感再追加几项
    sequence.push(...LOTTERY_POOL.slice(0, 3));

    track.innerHTML = sequence.map(it => renderSlotItem(it)).join('');

    // 重置位置
    track.classList.remove('spinning');
    track.style.transition = 'none';
    track.style.transform = 'translateY(0)';

    // 强制重排
    void track.offsetHeight;

    // 计算最终位置：每个item高度80px，目标是winner位置
    const itemHeight = 80;
    const winnerPosition = sequence.length - 4; // winner位置（因后面还跟了3项）
    const targetY = -(winnerPosition * itemHeight);

    // 启动动画
    track.style.transition = 'transform 4s cubic-bezier(0.15, 0.88, 0.25, 1)';
    track.style.transform = `translateY(${targetY}px)`;

    // 动画结束后展示结果
    await new Promise(resolve => setTimeout(resolve, 4100));

    lotteryState.lastResult = winner;
    showLotteryResult(winner);
    lotteryState.isSpinning = false;

    // 按钮切换
    drawBtn.classList.add('hidden');
    drawBtn.disabled = false;
    document.getElementById('lottery-again').classList.remove('hidden');
}

function showLotteryResult(winner) {
    const resultEl = document.getElementById('lottery-result');
    const resultText = document.getElementById('lottery-result-text');
    resultText.innerHTML = `${winner.emoji} ${winner.text}`;
    resultEl.classList.remove('hidden');

    // 卡片发光
    const card = document.getElementById('lottery-card');
    card.classList.add('winner');

    // 撒花效果
    createConfetti();
}

// 简单的撒花粒子动画
function createConfetti() {
    const modal = document.getElementById('lottery-modal');
    const emojis = ['🎉', '🎊', '💖', '✨', '⭐', '🌟', '💕', '🎁'];
    for (let i = 0; i < 24; i++) {
        const particle = document.createElement('div');
        particle.textContent = emojis[Math.floor(Math.random() * emojis.length)];
        particle.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            font-size: ${16 + Math.random() * 16}px;
            pointer-events: none;
            z-index: 999;
            transition: all 1.8s cubic-bezier(0.25, 0.46, 0.45, 0.94);
            transform: translate(-50%, -50%);
            opacity: 1;
        `;
        modal.appendChild(particle);

        requestAnimationFrame(() => {
            const angle = (Math.PI * 2 * i) / 24 + Math.random() * 0.5;
            const distance = 150 + Math.random() * 200;
            const x = Math.cos(angle) * distance;
            const y = Math.sin(angle) * distance;
            particle.style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) rotate(${Math.random() * 720}deg)`;
            particle.style.opacity = '0';
        });

        setTimeout(() => particle.remove(), 2000);
    }
}

// ========== 相册独立上传 ==========
function initAlbumUpload() {
    const btn = document.getElementById('btn-album-upload');
    const modal = document.getElementById('album-upload-modal');
    const cancelBtn = document.getElementById('album-upload-cancel');
    const usersContainer = document.getElementById('album-upload-users');

    if (!btn) return;

    btn.addEventListener('click', () => {
        // 渲染用户选择按钮
        usersContainer.innerHTML = state.users.map(u => `
            <button class="album-upload-user-btn w-full py-3 rounded-xl font-bold text-white transition-all active:scale-95 hover:shadow-lg flex items-center justify-center gap-2"
                style="background: linear-gradient(135deg, ${u.avatar_color}, ${u.avatar_color}cc); box-shadow: 0 4px 15px ${u.avatar_color}40;"
                data-user-id="${u.id}">
                <span class="w-3 h-3 rounded-full bg-white/60"></span>
                以 ${u.name} 身份上传
            </button>
        `).join('');
        modal.classList.remove('hidden');
    });

    cancelBtn.addEventListener('click', () => modal.classList.add('hidden'));
    modal.addEventListener('click', (e) => {
        if (e.target.id === 'album-upload-modal') modal.classList.add('hidden');
    });

    usersContainer.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-user-id]');
        if (!btn) return;
        const userId = parseInt(btn.dataset.userId);
        modal.classList.add('hidden');
        selectAndUploadAlbumPhoto(userId);
    });
}

function selectAndUploadAlbumPhoto(userId) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.capture = 'environment'; // 移动端打开相机
    input.onchange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        if (file.size > 5 * 1024 * 1024) {
            showToast('照片太大了，请选择5MB以内的照片', 'error');
            return;
        }

        showToast('正在上传照片到相册...', 'info');

        try {
            const base64 = await compressAndConvert(file, 1000, 0.75);
            await api('/api/album/upload', {
                method: 'POST',
                body: JSON.stringify({
                    user_id: userId,
                    photo_data: base64,
                }),
            });
            showToast('📸 照片已上传到相册！', 'success');
            loadAlbum();
        } catch (err) {
            showToast(err.message || '上传失败', 'error');
        }
    };
    input.click();
}

// ========== 启动 ==========
document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    initLottery();
    initAlbumUpload();
    init();
});
