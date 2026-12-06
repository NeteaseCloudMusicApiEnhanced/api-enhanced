# 多人一起听 · 状态机 Demo

给 `feat/multi-listen-api` 用的一个**简陋**联调页：用一个人手写的有限状态机（FSM）把多人一起听的房间生命周期串起来，顺便把这条分支新增的 HTTP / SSE 接口都点一遍。

不追求好用，也不替代 `main` 上完整的 `public/listen_together_multi/`。框架只用了 [petite-vue](https://github.com/vuejs/petite-vue)（已 vendor，约 17 KB），零构建。

## 快速开始

```bash
pnpm start
# 浏览器打开 http://localhost:3000/multi_listen_fsm/
```

1. 点右上角「扫码登录」打开 `/qrlogin.html`，用网易云 App 扫码；
2. 回到本页点「重新检查登录」（或直接把 Cookie 粘到左侧输入框保存）；
3. 填一个 `songId`，选择「创建房间」或「进入匹配池」。

匹配需要第二个在线用户，并且必须等浏览器收到 SSE 的 `connected` 才会真正进池；单人调试建议用「创建房间」把房间内的接口走完。

房间顶部有「NIM 实时」开关，默认关闭；开启后按需加载 Chatroom SDK，关闭或连接失败时自动走 HTTP 兜底。

也可以把官方 `multishare` 链接粘到大厅的「通过分享链接加入」，或直接带 `?roomId=...&inviterUid=...` 打开本页；登录后会解析并自动进入加入流程。

房间右上角的「复制分享链接」会生成去掉 `/index.html` 的短地址：

```text
https://st.music.163.com/listen-together/multishare/?roomId=<roomId>&inviterUid=<uid>
```

## 社交组件

房间面板底部有一个「社交组件」区块，直接使用共享的
`/social/social-render.js`：

- `<social-comment>` 渲染单条评论；
- `<social-sticker>` 渲染单个文字表情；
- 评论头像通过 `/pendant/app/user/batch/get` 批量叠加头像框；
- `[爱心]` 等旧内置表情在没有图片资源时回退为 Unicode；
- 独立页面 `/social_demo/` 提供完整评论列表、表情预览和输入框。

## 状态机

| 状态 | 含义 | 主要事件 → 目标 |
| --- | --- | --- |
| `boot` | 启动，检查登录 | `BOOTED` → `idle` |
| `idle` | 空闲 | `CREATE_ROOM` → `creating`；`START_MATCH` → `matching`；`SYNC` → `syncing`；`JOIN_SHARE` → `joining` |
| `syncing` | 恢复上次房间 | `ROOM_FOUND` → `inRoom`；`NO_ROOM` → `idle` |
| `creating` | 创建房间请求中 | `ROOM_READY` → `inRoom`；`ERROR` → `error` |
| `joining` | 通过分享链接加入中 | `ROOM_READY` → `inRoom`；`JOIN_FAILED` → `error`；`CANCEL` → `idle` |
| `matching` | 等 SSE / 匹配池 | `MATCH_READY` → `acking`；`CANCEL` / `TIMEOUT` → `idle` |
| `acking` | 确认加入 | `ROOM_READY` → `inRoom`；`MATCH_FAILED` → `idle` |
| `occupied` | 当前账号已在房间 | `RESUME` → `syncing`；`EXIT_EXISTING` → `leaving`；`RESET` → `idle` |
| `inRoom` | 房间中 | `LEAVE` → `leaving`；`ROOM_CLOSED` → `idle` |
| `leaving` | 退出请求中 | `LEFT` → `idle` |
| `error` | 出错 | `RESET` → `idle` |

几个约定：

- `idle` 的 `CREATE_ROOM` / `START_MATCH` 有守卫：`songId` 必须能转成正数，否则事件被拦下，状态不变；
- `START_MATCH` 会先查一次 `status/get`，确认不在房间后再打开 SSE、挂 35 秒超时；`matching` 的 `exit` 会关闭 SSE 和超时；
- 心跳（4s）和状态（30s）轮询只在 `inRoom` 里跑，退出 / 房间关闭时由 `exit` 清掉；聊天 / 成员由 NIM 或 HTTP 兜底更新，已播用「刷新」按钮手动拉；
- 「NIM 实时」开关控制 NIM Chatroom：开启后走 `30000` / `30005` / `30008` / 聊天消息；关闭、未连接或连接失败时，每次心跳都会补拉成员（`/room/user/list`）和聊天；
- 登录后会自动调一次 `status/get` 检测当前账号是否已在房间里；创建 / 匹配前也会再检测一次。命中 `existRoomId` / `MULTI_ACK_ALREADY_IN_ROOM` 时进入 `occupied`，不会重复创建，也不会误报“缺少房间快照”；
- 状态面板里的按钮就是当前状态所有可用事件，可以直接点出来观察 FSM 的转移；
- `window.LTFSM.store`、`window.LTFSM.machine`、`window.LTFSM.states` 都挂在全局，方便在控制台手动 `send`。

## 流程图

### 整体结构

```mermaid
flowchart LR
  HTML["index.html<br/>petite-vue 模板"] --> Store["reactive store"]
  Store --> FSM["fsm.js<br/>状态 / 事件 / actions"]
  Store --> API["api.js<br/>fetch + EventSource"]
  FSM -->|send / entry / exit| Store
  API -->|POST JSON<br/>timestamp + mergeCookie| Server["api-enhanced"]
  API -->|GET /multi/match/events| SSE["SSE"]
  SSE --> Server
  Server --> NetEase["网易云 / mini NIM"]
  HTML --> NIMSDK["NIM_Web_Chatroom.js<br/>可选"]
  NIMSDK -->|wss| Chatroom["NIM Chatroom"]
  NIMSDK -->|/chatroom/token| Server
```

### 状态机

```mermaid
stateDiagram-v2
  [*] --> boot
  boot --> idle: BOOTED
  boot --> error: BOOT_FAILED
  idle --> creating: CREATE_ROOM
  idle --> matching: START_MATCH
  idle --> syncing: SYNC
  idle --> occupied: ALREADY_IN_ROOM
  idle --> joining: JOIN_SHARE
  joining --> inRoom: ROOM_READY
  joining --> occupied: ALREADY_IN_ROOM
  joining --> error: JOIN_FAILED
  joining --> idle: CANCEL
  creating --> inRoom: ROOM_READY
  creating --> occupied: ALREADY_IN_ROOM
  creating --> error: ERROR
  matching --> acking: MATCH_READY
  matching --> idle: CANCEL / TIMEOUT
  matching --> occupied: ALREADY_IN_ROOM
  matching --> error: ERROR
  acking --> inRoom: ROOM_READY
  acking --> idle: MATCH_FAILED
  acking --> occupied: ALREADY_IN_ROOM
  syncing --> inRoom: ROOM_FOUND
  syncing --> idle: NO_ROOM
  occupied --> syncing: RESUME
  occupied --> leaving: EXIT_EXISTING
  occupied --> idle: RESET
  inRoom --> leaving: LEAVE
  inRoom --> idle: ROOM_CLOSED
  inRoom --> error: ERROR
  leaving --> idle: LEFT
  leaving --> error: ERROR
  error --> idle: RESET
```

### 匹配

```mermaid
sequenceDiagram
  autonumber
  participant U as 浏览器
  participant A as api-enhanced
  participant N as mini NIM
  participant S as 网易云
  U->>A: POST /listentogether/multi/match/status/get
  A-->>U: 无房间
  U->>A: GET /listentogether/multi/match/events?timestamp&session
  A->>N: 选择 link host + 登录 mini NIM
  N-->>A: 登录成功
  A-->>U: SSE { type: "connected" }
  U->>A: POST /listentogether/multi/match { songId }
  A->>S: 进入匹配池
  S-->>N: STRANGER_MULTI_MATCH_WAIT_ACK
  N-->>A: notice
  A-->>U: SSE { type: "ready", roomId }
  U->>A: POST /listentogether/multi/match/ack { roomId, inviterUid: 0, agree: true }
  A->>S: 确认加入
  S-->>A: 房间快照
  A-->>U: snapshot
  U->>U: FSM → inRoom
```

### 房间同步

```mermaid
flowchart LR
  NIM_30000["NIM自定义30000 播放状态"] --> HB
  Timer_HB["心跳计时器(4s)"] --> HB["心跳 Heartbeat"]
  SongEnd["歌曲即将结束(PlayedTime >= SongDuration)"] --> HB
  HB --> doVersionChange{Version改变?}
  doVersionChange --> |是| UpdateSongList["更新待播/已播列表"]
  doVersionChange --> |否| Wait["保持状态"]
  HB --> Sync[同步播放进度]
  HB --> NIM_UNAVA{NIM未连接?}

  NIM_30005["NIM自定义30005 在线成员"] --> UpdateUserList["更新用户列表"]
  NIM_UNAVA --> UpdateUserList
  UpdateSongList --> UpdateUserInfo["更新用户信息"]
  UpdateUserList --> UpdateUserInfo

  UpdateSongList --> ApplyRoomTag["应用房间标签"]
  NIM_30008["NIM自定义30008 操作同步"] --> UpdateChat["更新聊天记录"]
  NIM_chat["NIM聊天消息 <br/> (无type/type=0)"] --> UpdateChat
  NIM_UNAVA --> UpdateChat
```

> 上图是完整客户端的 NIM 事件流。demo 通过房间顶部的「NIM 实时」开关启用：开启后动态 `script` 引入 `NIM_Web_Chatroom.js`，用 `/chatroom/token` 的 `accId` / `token` 进入 `chatRoomId`；关闭、未连接或连接失败时走 HTTP 兜底：每次 4s 心跳都会触发成员 / 聊天更新。
>
> `30000` 直接复用心跳的 `applyPlayInfo` + `version` 队列逻辑，不会额外发一次 HTTP 心跳；成员目录由 `30005` 触发 `/room/user/list` 刷新，待播 / 已播行里的点歌人昵称由队列接口带回。

### 流程图 ↔ 实现

| 流程图节点 | demo 实现 |
| --- | --- |
| `Timer_HB(4s)` | `startPolling()` 里的 4s `setInterval` |
| `NIM_30000` | `handleNimMessage()` → `applyPlayInfo()` + `version` 变化时同步待播/已播 |
| `SongEnd` | `scheduleSongEnd()` → `triggerSongEnd()`：心跳 + 队列 + 状态 |
| `HB` | `heartbeat()`：应用播放信息、比较 `version`、4s 节拍 |
| `NIM_30005` | 只取 `onlineNums`，然后 `UpdateUserList` 发 `/room/user/list`；部分名单不写进成员列表，请求在途会排队补一次 |
| `NIM_30008` | `refreshChat()` + `refreshStatus()` + 队列防抖同步 |
| `NIM_chat`（无 type / type=0） | `refreshChat()` |
| `NIM_UNAVA` 兜底 | `heartbeat()` 里 `!nimConnected` 时，每次心跳都发 `UpdateUserList` + `UpdateChat`；请求在途时排队 |
| `UpdateSongList` | `refreshQueue()` + `refreshPlayed()`，同时应用 `roomTagList` |
| `UpdateUserList` | `updateUserList()` → `/room/user/list`，成员列表的唯一正式来源 |
| `UpdateUserInfo` | 目前由 `/room/user/list` 的响应写回成员昵称 / 统计；队列行的点歌人昵称由队列接口带回 |

> `Update*` 是发请求，`Apply*` 是直接应用。`UpdateUserInfo` 目前没有单独请求；如果它应该打 `/room/user/info`，需要明确对哪个成员 uid 发。

## 用到的接口

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| POST | `/login/status` | 检查登录态 |
| POST | `/listentogether/multi/match/status/get` | 恢复 / 兜底刷新房间 |
| POST | `/listentogether/multi/landing/info` | 分享链接落地预览 |
| POST | `/share/resolve` | 短链 / 非标准分享链接解析 |
| POST | `/listentogether/multi/room/create` | 创建私密 / 公开好友房 |
| POST | `/listentogether/multi/match` | 进入匹配池 |
| GET | `/listentogether/multi/match/events` | SSE：`connected` / `ready` / `failed` / `timeout` |
| POST | `/listentogether/multi/match/ack` | 收到 `ready` 后确认加入 |
| POST | `/listentogether/multi/match/cancel` | 取消匹配 |
| POST | `/listentogether/multi/match/exit` | 退出房间 |
| POST | `/listentogether/multi/match/heartbeat` | 心跳（默认 4s）+ 播放进度 |
| POST | `/listentogether/multi/match/wait/song/list` | 待播队列（按 page.cursor 分页拉全量） |
| POST | `/listentogether/multi/match/played/song/list` | 已播队列（`size=50`, `sort=1`，首屏 + 切歌增量） |
| POST | `/listentogether/multi/match/song/operate` | 加歌 / 顶歌 / 点赞 / 切歌 / 红心 / 删除 |
| POST | `/listentogether/multi/special/song/operate` | 特殊房的歌曲操作 |
| POST | `/listentogether/multi/match/msg/history` | 普通房聊天历史 |
| POST | `/listentogether/multi/special/msg/history` | 特殊房聊天历史 |
| POST | `/listentogether/multi/chat/send` | 发聊天消息 |
| POST | `/listentogether/multi/chatroom/token` | NIM Chatroom 登录凭据（`accId` / `token`） |
| POST | `/listentogether/multi/match/room/user/list` | 房间成员列表 |
| POST | `/listentogether/multi/match/room/user/info` | 成员推荐详情 |
| POST | `/listentogether/multi/record` | 房间听歌记录（带 heartbeat 里的 `userSubjectId`） |
| POST | `/song/detail` | 当前播放歌曲的标题 / 歌手 / 封面 |
| POST | `/song/url/v1` | 获取当前歌曲音频 URL（`os=pc`；失败回退 `/song/url`） |
| POST | `/song/url` | 音频 URL 回退 |

所有请求都统一走 `js/api.js` 的 `call()`：POST JSON、URL 自动加 `timestamp`。body 里的 `cookie` 只放 Android 伪装字段（`os=android; appver=9.1.65; osver=14; channel=xiaomi`），并带 `mergeCookie=body`，登录态由浏览器请求头里的 `MUSIC_U` / `__csrf` 合并补齐，不再把整串 cookie 复制进 body。SSE 是浏览器原生的 `EventSource`，所以 `js/api.js` 会把 `localStorage.cookie` 同步一份到 `document.cookie`。

> 防缓存：`call()` 会在 URL 上追加 `timestamp=<毫秒>&_=<递增序号>`，并带 `Cache-Control: no-cache` / `Pragma: no-cache`；SSE 除了 `timestamp` 还会带每次匹配尝试生成的 `session`，服务端会据此踢掉同一账号的旧 mini NIM 会话，避免上一轮 pending 房的 `ready` 重放进新匹配。

> 匹配顺序：`START_MATCH` 只打开 SSE 并挂 `_matchPending`，**不会**立刻发 HTTP；只有收到服务端 `{ type: 'connected' }` 后才调用 `/multi/match`。`beginMatch()` 里还有 `sse !== 'connected'` 的硬守卫，避免 EventSource `onopen` 早于 mini NIM 登录完成时提前进池。
>
> mini NIM / SSE 断开时，`closed` 或 `onerror` 会把 `_matchPending` 重新置为 true；EventSource 重连并再次收到 `connected` 后会重发 `/multi/match`，避免只重连 NIM 却没重新进匹配池。

> 播放同步：当前歌曲用 `/song/url/v1`（失败回退 `/song/url`）加载到原生 `<audio>`。服务端 `playedTime` 只是采样值，页面按 `latency/2` 把它外推成“当前服务端进度”，每 500ms 计算 `本机进度 - 服务端进度`：
>
> - `|误差| > 2s`：直接 seek 到服务端进度；
> - `0.4s < |误差| <= 2s`：用 ±3% 的 `playbackRate` 慢慢追；
> - `|误差| <= 0.4s`：恢复 1x。
>
> 「自动跟随」可以关掉，关掉后可以自由拖动本机进度；本机暂停不会暂停服务端（没有 IM 播放状态），暂停期间误差会增长，恢复播放后会重新校正。
>
> 自动跟随每 500ms 检查一次，允许十几秒误差；小偏差保持 1.00x，不再调整倍速，只有偏差 >10s 才硬 seek。这样播放不会一直轻微变速。

> 已播接口用 `sort=2` 按 `playEnd` 时间倒序；切歌增量也用 `playEnd`。

> 队列与点歌人：`/wait/song/list` 返回的 `roomTagList` 会显示在房间标题下；`songLists[].rcmdUid` / `nickname` 会显示为点歌人（系统推荐是 `rcmdUid=0`）。`song/operate` 的参数规则：`operate=1`（推歌）只传 `songId`，不传 `bizId`；`operate=2/3/4/5/7` 都要传目标歌曲的 `songId` + `bizId`，切歌（`operate=4`）用当前播放歌曲的 `songId` / `songBizId`。

> 轮询保持简单：心跳 4s、状态 30s，只在 `inRoom` 内跑；NIM 关闭时聊天、成员跟着心跳更新，已播用房间里的「刷新」按钮手动拉。
>
> 播放结束会立即心跳，并在 700ms / 1.8s 左右重试，直到服务端切换歌曲或确认结束。

> 队列由事件驱动：`version` 变化时同步待播 + 已播；服务端 `playedTime` 到达 `songDuration` 时，本地一次性 timer 立即触发**心跳 + 同步待播/已播 + 状态刷新**，不等下一次心跳。相关记录写进「状态 / 事件」日志。

## 文件结构

```
public/multi_listen_fsm/
  index.html           # petite-vue 模板；每个面板是一个 v-scope 组件
  css/style.css        # 只做基本布局和可读性，约 110 行
  js/fsm.js            # 约 160 行的 FSM：states / guards / actions / entry / exit
  js/api.js            # fetch 封装、请求日志、EventSource
  js/core.js           # store、公共工具、播放状态 / 音频同步
  js/room.js           # 心跳、状态、队列、成员、聊天、歌曲操作
  js/nim.js            # 可选的 NIM Chatroom 实时通道
  js/match.js          # SSE 匹配、房间生命周期、分享加入、轮询、登录
  js/panels.js         # StatePanel / LoginPanel / LobbyPanel / RoomPanel / LogPanel
  js/app.js            # FSM、actions、启动
  vendor/petite-vue.js # petite-vue 0.4.1 IIFE
  README.md
```

脚本按 `fsm → api → core → room → nim → match → panels → app` 顺序加载，所有模块共享 `window.LTFSM.demo`（`store` + 函数），没有打包器。`panels.js` 里的 `StatePanel()` / `LoginPanel()` / `LobbyPanel()` / `RoomPanel()` / `LogPanel()` 只是返回一个小 scope 对象的普通函数，模板用 `v-scope="StatePanel()"` 挂载；它们通过原型链共享根上的 `store`。想加一个面板，照着写一个函数、在 `createApp` 的初始数据里注册即可。

## 已知限制

- **只做联调**：音频只做基础播放和进度对齐，没有播放 / 暂停同步、歌词、图片 / 表情、关注 / 邀请等完整能力；NIM Chatroom 是可选通道，默认关闭，关闭时聊天 / 成员跟着每次心跳走 HTTP 兜底。
- **音频 URL**：`/song/url/v1` 失败会回退 `/song/url`；无版权 / 非 VIP / URL 过期时仍可能拿不到可播放地址，页面会在播放器下方提示。
- **SSE 必须带浏览器 Cookie**：`qrlogin.html` 只把 cookie 写进 `localStorage`，本页会同步到 `document.cookie`。如果 SSE 一直 `error`，先确认浏览器请求头里有 `MUSIC_U`。
- **SSE 原始通知可展开**：日志面板的「SSE 通知」是 `<details>`，点开能看到服务端下发的完整 JSON；`connected` 事件里的 `linkHost` 会同时显示在匹配框里，方便确认服务端选了哪台 link 网关。
- **NIM 原始通知可展开**：开启「NIM 实时」后，日志面板的「NIM 通知」会记录每条 `onmsgs`，包括 `30000` / `30005` / `30008` / 聊天消息；点开可看完整 JSON，清空日志会一起清掉。
- **匹配需要两个人**：单人只能创建房间；匹配池 35 秒超时是客户端定时器，不是服务端保证。
- **加歌冷却只展示服务端值**：`nextAddSongDuration` 不做本地倒计时，加歌成功后立即心跳刷新。
- **特殊房**：`specialOperate` 每次 `status/get` 都覆盖；特殊房的歌曲操作 / 聊天历史会切到 `/special/`，但待播队列仍用普通 `/match/wait/song/list`（这条分支没有 special wait 模块）。
- **Cookie 存在 localStorage**：只是为了 demo 方便，生产环境不要照抄。

## 手动验收清单

- [ ] `/multi_listen_fsm/` 能打开，`v-cloak` 消失后状态面板显示 `idle`；
- [ ] 未登录时创建 / 匹配被接口拒绝，页面只提示错误、不崩；
- [ ] 扫码登录后「重新检查登录」显示昵称 / uid；
- [ ] 填 `songId` 创建私密房 → 进入 `inRoom`，心跳、队列、成员、聊天都有请求；
- [ ] 房间标题下能看到 `roomTagList` 标签；待播队列每首歌显示点歌人（系统推荐 / 用户昵称）。
- [ ] 已播队列显示历史歌曲、点歌人和播放结束时间；点「刷新」或通过 `version` / 歌曲结束事件同步。
- [ ] 切歌、点赞、顶歌、删除的 `song/operate` body 都有 `songId` + `bizId`；推歌只有 `songId`。
- [ ] 心跳 / 状态按 4s / 30s 自动跑；NIM 关闭时成员 / 聊天跟着每次 4s 心跳补拉，已播用「刷新」按钮手动拉。
- [ ] 打开「NIM 实时」后能看到 `/chatroom/token`、Chatroom SDK 连接和 `30000` / `30005` / `30008` / 聊天消息；关闭开关后 Chatroom 断开并回到 HTTP 兜底。
- [ ] `version` 变化或歌曲结束后待播 / 已播自动同步；歌曲结束还会触发心跳与状态刷新（可在日志里看到）。
- [ ] 进入房间后音频能加载 / 播放，页面显示「本机 / 服务端 / 误差」；点「对齐」能把本机拉回服务端进度；
- [ ] 拖动音频进度或暂停几秒，误差会变大；开着「自动跟随」时恢复播放会被 seek / 变速拉回，关掉后不再干预；日志里能看到对应的「自动跟随」记录。
- [ ] 账号已在房间时点创建 / 匹配，进入 `occupied`，可以「恢复房间」或「退出旧房」，不会重复建房。
- [ ] 打开带 `?roomId=...&inviterUid=...` 的地址会自动进入 `joining`，`landing/info` 后 `/match/ack` 带上分享者的 `inviterUid`。
- [ ] 把完整 `multishare` 链接粘到大厅后能解析出 roomId / inviterUid，并加入成功；失败时进入 `error`。
- [ ] 房间右上角「复制分享链接」生成 `multishare/?roomId=...&inviterUid=...`（没有 `index.html`），按钮短暂显示「已复制」。
- [ ] 进房后房间信息显示 `userSubjectId`；首次点「听歌记录」能从 heartbeat 补取并随 `/multi/record` 发出。
- [ ] 点「点赞 / 红心 / 切歌」能观察到 `song/operate` 与随后心跳；
- [ ] 发一条聊天，历史里能看到（可能有 0.4s / 1.5s 的补拉延迟）；
- [ ] 「退出房间」后回到 `idle`，轮询停止；
- [ ] 两个账号点「进入匹配池」，SSE `connected` 后收到 `ready` 自动 ack 进房；
- [ ] 匹配中模拟 mini NIM / SSE 断连，重连并收到 `connected` 后会重新 POST `/multi/match`。
- [ ] 匹配中点「取消匹配」或等 35 秒，回到 `idle` 且 SSE 关闭。
- [ ] 日志面板里的 SSE 通知可以点开看原始 JSON，`connected` 的 `linkHost` 有值。
- [ ] 开启 NIM 后日志面板能看到「NIM 通知」，`30000` / `30005` / `30008` / 聊天消息的原始 JSON 可展开。
- [ ] 日志面板每条 API 记录右侧有「复制」按钮，复制的是完整 URL + request + response，且点击按钮不会展开/收起该行。
