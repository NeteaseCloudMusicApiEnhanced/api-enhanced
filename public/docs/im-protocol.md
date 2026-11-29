# IM 协议

> 本文整理自网易云音乐 Android 9.6.05.260923162310_3264 的反编译代码，以及实际 NIM 聊天室帧。
> 反编译类位于 `com.netease.cloudmusic.module.listentogether.*`（classes17.dex / classes18.dex）。
> 这是客户端协议整理，不是网易官方文档；字段名和类型以实际抓包/反编译为准。

<a id="listen-together"></a>

## 一起听 IM（多人 / 关注一起听）

### 1. 两个 roomId 不要混用

一起听有两套 ID：

| 名称 | 示例 | 用途 |
| --- | --- | --- |
| `roomId` | `0ec08bdf626c3ae64a237843268473d1_1795875977629` | 一起听业务房间 ID，UUID + `_` + 毫秒时间戳 |
| `chatRoomId` | `16861090022` | 云信聊天室 ID，纯数字 |

- NIM 的 `chatroomId`、`chatroom/token` 接口用的是 **chatRoomId**。
- NIM 自定义消息里的 `clientExt.roomId` / `serverExt.roomId` 通常是 **roomId**。
- 两套 ID 必须分别校验，不能用 `roomId` 去连聊天室。

### 2. 连接 NIM 聊天室

#### 2.1 获取凭据

```http
POST /listentogether/multi/chatroom/token
```

参数：

- `roomId`：chatRoomId（纯数字）
- `bizName`：默认 `music_listenTogether`
- `appType`：默认 `6`

返回的 `data` 里有：

```js
{
  accId: '...',   // NIM 账号
  token: '...',   // NIM 登录 token
  addr: '...'     // 主 NIM 地址，不一定是聊天室 WebSocket
}
```

`token` 是账号级凭据，不要写入公开日志或交给第三方。接口还会校验来源 IP，内网/代理出口可能返回 `yunxinCode: 414, clientip invalid`。

#### 2.2 创建 Chatroom 实例

官方客户端用的是云信 ChatRoom SDK。Web 端对应：

```js
const chatroom = Chatroom.getInstance({
  appKey: '3a6a3e48f6854dfa4e4464f3bdaec3b4',
  account: data.accId,
  token: data.token,
  chatroomId: chatRoomId,
  chatroomNick: '...',
  chatroomAvatar: '...',
  autoconnect: false,
  chatroomAddresses: [
    'chatwl01.yunxinfw.com:443',
    'chatwl02.yunxinfw.com:443'
  ],
  secure: true,
  binaryWebsocket: false, // 调试时可强制 JSON 帧，方便 DevTools 查看
  onmsgs(msgs) {
    // 聊天室消息入口
  }
})
```

`onmsgs` 收到的是 NIM 消息对象数组。断线重连时必须让旧实例的回调失效，否则旧聊天室的消息会写进新房间。

### 3. NIM 消息外壳

一条聊天室消息通常长这样（字段会因 SDK/版本略有差异）：

```js
{
  chatroomId: '16861090022',
  idClient: 'a9be1c0e08e54006be1d78fb53b2f3fd',
  from: '391126060',
  fromNick: '',
  time: 1795872746030,
  type: 'custom',           // 自定义消息
  custom: '{"serverExt":{...},"appName":"music","clientExt":{...}}',
  content: '{"msgType":120,"content":{...}}',
  flow: 'in',
  resend: false,
  status: 'success'
}
```

关键字段：

| 字段 | 说明 |
| --- | --- |
| `custom` | 通常是 JSON **字符串**，核心业务在 `serverExt` |
| `content` | 可能是 JSON 字符串，含 `msgType` / `content`；也可能是纯文本 |
| `msg.text` | 部分聊天消息直接给文本 |
| `from` | 发送者 accId/uid 字符串 |
| `time` | 服务端毫秒时间戳 |
| `type` | NIM 消息类型，`custom` 表示自定义消息 |
| `idClient` | 客户端消息 ID，不等于业务 `serverSeq` |

#### 3.1 custom 结构

```json
{
  "serverExt": {
    "type": 30005,
    "bizType": 3,
    "content": {},
    "id": 0
  },
  "appName": "music",
  "clientExt": {
    "roomId": "0ec08bdf626c3ae64a237843268473d1_1795875977629"
  }
}
```

- `serverExt.type`：业务消息类型。
- `serverExt.content`：该类型的业务载荷；可能是对象，也可能是 JSON 字符串。
- `serverExt.bizType`：实际帧里常见 `3`。
- `clientExt.roomId`：一起听房间 ID，用来丢弃旧房间消息。
- `serverExt.roomId`：部分消息也会带房间 ID。

#### 3.2 解析顺序

推荐按下面的顺序解析，能兼容大多数帧：

1. `payload = msg.custom ?? msg.remoteExtension ?? msg.localCustom`
2. 如果 `payload` 是字符串 → `JSON.parse`；失败再按原始字符串重试一次
3. `ext = payload.serverExt || payload.server || payload`
4. `type = Number(ext.type) || 0`
5. `content = ext.content`
6. `type === 0` 视为聊天消息，其余走对应类型的处理器

如果字符串出现 latin1/UTF-8 乱码，可先做一次 `latin1 → utf8` 修复再解析。

### 4. 公共字段：AbsListenTogetherMsg

反编译类：

```text
com.netease.cloudmusic.module.listentogether.im.AbsListenTogetherMsg
```

所有 `LTMulti...` 消息都继承它。公共字段：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `ignoreUserIds` | number[] | 客户端应忽略的 uid 列表 |
| `serverSeq` | number | 服务端序号，可用于去重/稳定 ID |
| `roomId` | string | 消息所属一起听房间 |

解析后应先做三件事：

1. `clientExt.roomId` / `serverExt.roomId` 与当前 `roomInfo.roomId` 不一致 → 丢弃
2. `ignoreUserIds` 包含当前 uid → 按业务决定忽略
3. 用 `msgId || serverSeq || 业务稳定 ID` 去重；不要把 NIM `idClient` 当唯一业务 ID

聊天消息还要检查 `onlyCanSeeUserIds`（如果有），只展示当前用户可见的消息。

### 5. 多人一起听消息类型

以下类型来自 `classes17.dex` 中的 `LTMulti...Msg` 构造函数：

| type | 类 | 用途 |
| --- | --- | --- |
| `30000` | `LTMultiRoomLoopNotifyMsg` | 播放状态 / 心跳 / 队列版本 |
| `30004` | `LTMultiRoomSingleMsg` | 单条房间通知 |
| `30005` | `LTMultiUserChangeMsg` | 在线成员快照 |
| `30006` | `LTMultiRoomTagListMsg` | 房间标签 |
| `30008` | `LTMultiRoomOptMsg` | 点赞 / 顶歌 / 红心 / 收藏等操作 |
| `30009` | `LTMultiRoomSuspendNotifyMsg` | 房间暂停/挂起通知 |

#### 5.1 type 30000 - 播放状态

`content` 映射到 `LTMultiRoomSongInfo`：

```js
{
  playSong: {
    songId: 3442202645,
    songBizId: 1366266979,
    alg: '...',
    songRcmdUid: 391126060,
    rcmdType: 0
  },
  playedTime: 72000,        // 毫秒
  songDuration: 278000,     // 毫秒
  nextSongs: [ /* LTMultiSongInfo[] */ ],
  version: 67,
  forceSync: false,         // true 时强制全量对齐
  waitSongCount: 3,         // 待播数量
  playingSongZanCnt: 12
}
```

`LTMultiSongInfo`：

| 字段 | 说明 |
| --- | --- |
| `songId` | 歌曲 ID |
| `songBizId` | 房间内歌曲唯一 ID |
| `alg` | 推荐算法标记 |
| `songRcmdUid` | 点歌/推荐人 uid |
| `rcmdType` | 推荐类型 |

处理：

- `playSong.songBizId` 变化 → 切歌
- `playedTime` / `version` → 对齐进度
- `waitSongCount` 变化 → 刷新待播队列
- `forceSync` → 触发一次权威状态/队列同步

> 实际帧里也出现过 `content.zanCnt`；实现时应同时兼容 `playingSongZanCnt` 和 `zanCnt`。

#### 5.2 type 30005 - 在线成员

`content` 映射到 `LTMultiRoomUserList`：

```json
{
  "onlineNums": 3,
  "onlineUserInfos": [
    {
      "uid": 391126060,
      "nickname": "MtnFlwr",
      "avatar": "http://...",
      "follow": false,
      "owner": false
    }
  ],
  "text": "正在一起听",
  "nextText": "正在一起听 %s 推荐的歌",
  "playingSongRcmd": null,
  "currentSongBizId": 1366266979,
  "nextSongBizId": 1366364872,
  "nextSongRcmd": {
    "uid": 391126060,
    "nickname": "MtnFlwr",
    "avatar": "http://..."
  },
  "version": 67,
  "serverSeq": 1795872746024
}
```

注意：

- `onlineUserInfos` 可能只给**子集**；客户端不应累积长期成员缓存，而应把本批名单作为临时占位，立即请求 `/room/user/list`，HTTP 返回后用完整目录替换。
- `onlineNums` 是总人数，可用于临时显示和上限校验。
- `nextSongRcmd` / `playingSongRcmd` 只是推荐人信息，不是完整歌曲对象。
- `currentSongBizId` / `nextSongBizId` 可用来判断当前/下一首是否变化。

示例帧里的 `content` 本身是对象；如果遇到字符串版本，先 `JSON.parse`。

#### 5.3 type 30008 - 操作同步

`content` 映射到 `LTMultiOpt`：

```js
{
  playedTime: 72000,
  redAndCollect: 0,
  songBizId: 1366266979,
  songId: 3442202645,
  upCnt: 2,
  redHeart: 0,
  collect: 1,
  opUid: 12625392267,
  operateType: 3,
  version: 68,
  zanCnt: 12
}
```

| 字段 | 说明 |
| --- | --- |
| `playedTime` | 操作时播放进度 |
| `songBizId` / `songId` | 目标歌曲 |
| `upCnt` | 顶歌数 |
| `redHeart` | 红心状态/计数 |
| `collect` | 收藏状态/计数 |
| `redAndCollect` | 红心+收藏合并字段 |
| `opUid` | 操作人 uid |
| `operateType` | 服务端操作类型 |
| `version` | 房间版本 |
| `zanCnt` | 点赞数 |

实现上不一定要硬编码 `operateType` 的数字；以 `songId/songBizId` 定位歌曲，再用 `zanCnt/upCnt/redHeart/collect/version` 更新状态即可。处理完后最好触发一次权威状态/队列校准。

#### 5.4 type 30004 - 单条通知

`content` 映射到 `LTMultiSingleNoticeInfo`：

```js
{
  text: 'xxx',
  uid: 12625392267
}
```

适合展示“某某操作了房间”的单条提示。

#### 5.5 type 30006 - 房间标签

`content.tagList` 是字符串数组：

```js
{ "tagList": ["流行", "深夜"] }
```

#### 5.6 type 30009 - 暂停/挂起通知

`content` 映射到 `RoomSuspendMsgData`：

```js
{
  cantShowInSongPlay: true,
  roomId: '0ec08bdf626c3ae64a237843268473d1_1795875977629',
  serverSeq: 1795872746024,
  text: '房间已暂停'
}
```

`cantShowInSongPlay` 表示是否不要在播放页展示。

### 6. 聊天消息 type = 0

普通聊天不是 `300xx`，而是 `serverExt.type = 0`（或没有 `serverExt.type`）。

#### 6.1 文本

反编译类 `LTTextMsg`（type `0`）解析 `LTTextMsgData`：

```js
{
  text: '晚上好',
  time: 1795872746024,
  userId: 12625392267,
  roomType: 'MULTI_MATCH_SONG',
  roomMsgInfo: { /* LTMultiMatchRoomMsgInfo */ },
  label: '',
  subLabel: '',
  reportLabelMessage: '',
  reportNotifyMessage: ''
}
```

历史接口返回的聊天记录更接近 `LTMultiMatchRoomMsgInfo`：

| 字段 | 说明 |
| --- | --- |
| `imChatRoomMsgBody` | NIM 消息体；文本常在 `text` 或 `mainStateText` |
| `msgType` | `1` 表示互动消息 |
| `sendUid` / `nickname` / `avatarUrl` | 发送者 |
| `sendTime` | 毫秒时间戳 |
| `resourceInfo` | 歌曲/资源卡片 |
| `emoji` | 表情 |
| `onlyCanSeeUserIds` | 可见用户白名单 |
| `label` / `subLabel` / `report*` | 风控/举报提示 |

#### 6.2 互动消息

互动消息（点赞、顶歌、切歌等）：

- `serverExt.msgType = 1`，或 `msgType = 1`
- 文本常在 `imChatRoomMsgBody.mainStateText`
- 应按系统消息展示，不要显示成发送者的聊天气泡
- 如果正文为空（body#3 只有空格），不要因此触发历史拉取

#### 6.3 发送

Demo 使用 HTTP：

```http
POST /listentogether/multi/chat/send
```

参数：`roomId`、`chatRoomId`、`text`、`cookie`。

官方 APK 走 NIM `sendChatRoomMessage`；发送成功后自己的消息也会从 `onmsgs` 回来，客户端应按 `serverSeq/msgId` 去重，避免和 HTTP 历史重复。

### 7. 旧版 / 关注一起听消息

`AbsListenTogetherMsg` 的构造函数还覆盖了一批 `200xx` 和关注一起听 `40xxx` 类型。它们与多人房共用 NIM 外壳，但字段不同。

#### 7.1 200xx / 201xx / 202xx

| type | 类 | 大致用途 |
| --- | --- | --- |
| `20000` | `PlayCommandMsg` | 播放/暂停/进度/切歌命令 |
| `20001` | `PlaylistCommandMsg` | 队列版本变化 |
| `20002` | `UserJoinInMsg` | 用户加入 |
| `20003` | `EndListenTogetherMsg` | 一起听结束 |
| `20004` | `VipGiveMsg` | VIP 赠送 |
| `20005` | `DigitalGiveMsg` | 数字专辑赠送 |
| `20006` | `VipChangeMsg` | VIP 状态变化 |
| `20007` | `TSMsg` | 时间同步 |
| `20008` | `HeartBeatMsg` | 心跳 |
| `20009` | `DistanceChangeMsg` | 距离变化 |
| `20010` | `StatisticsChangeMsg` | 统计变化 |
| `20011` | `DigitalChangeMsg` | 数字专辑变化 |
| `20012` | `PrivilegeChangeMsg` | 权限变化 |
| `20013` | `LightInteractionMsg` | 轻互动 |
| `20030` | `LTCommonStarSongMsg` | 共同星标歌曲 |
| `20031` | `PlayFreqControlMsg` | 播放频率控制 |
| `20032` | `UserNoticeInfoMsg` | 用户提示 |
| `20033` | `RemoteStateMsg` | 远端状态 |
| `20034` | `RemoteStateUnableMsg` | 远端状态不可用 |
| `20035` | `HeartBeatPlaylistMsg` | 队列心跳 |
| `20036` | `LTMarketEventMsg` | 市场活动事件 |
| `20037` | `LTCoPLCreatePlayListMsg` | 共同创建歌单 |
| `20038` | `LTFollowTipMsg` | 关注提示 |
| `20039` | `LTReceiveVipCardMsg` | 收到 VIP 卡 |
| `20040` | `LTCelebrateGuideMsg` | 庆祝引导 |
| `20041` | `LTPlayCelebrateEggMsg` | 播放庆祝彩蛋 |
| `20042` | `LTChangeStrangerMsg` | 陌生人状态变化 |
| `20043` | `ReportNotifyMsg` | 举报通知 |
| `20044` | `PendantChangeMsg` | 挂件变化 |
| `20100` | `LTRecommendNotifyMsg` | 推荐通知 |
| `20201` | `LtAskedForVipMsg` | VIP 询问 |
| `20202` | `DoubleRelationInviteTipMsg` | 双关系邀请提示 |
| `20203` | `DoubleRelationAcceptTipMsg` | 双关系接受提示 |

`PlayCommand` 字段：

```js
{
  clientSeq, commandType, formerSongId, ignoreUserId,
  playStatus, progress, serverSeq, targetSongId,
  triggerType, userId
}
```

`PlaylistCommand` 使用 `CommandVersion[]`（`userId` + `version`），用于比较各成员的队列版本。

#### 7.2 关注一起听 40xxx

`classes18.dex` 的 `meta.followlisten.im`：

| type | 类 | 用途 |
| --- | --- | --- |
| `40301` | `FLTMusicRcmdMsg` | 音乐推荐 |
| `40401` | `FLTRoomCloseMsg` | 房间关闭 |
| `40410` | `FLTRoomInfoMsg` | 房间信息 |
| `40420` | `FLTSupportTrialMsg` | 支持试听 |
| `40501` | `FltUserJoinRoomMsg` | 用户加入 |
| `40502` | `FltBigExpressionMsg` | 大表情 |
| `40503` | `FltCommonInteractMsg` | 通用互动 |
| `40504` | `FltTopTipsMsg` | 顶部提示 |

`AbsFLTMsg` 公共字段：`ts`（时间戳）、`seq`（序号）。

### 8. 参考处理流程

```text
chatroom/token
  ↓
Chatroom.getInstance(...)
  ↓
onmsgs(msgs)
  ↓
for each msg:
  parse custom/content JSON
  ext = serverExt || server || payload
  type = ext.type || 0
  check clientExt.roomId / serverExt.roomId === current roomId
  check ignoreUserIds / onlyCanSeeUserIds
  switch:
    0      → 聊天/互动
    30000  → 播放状态
    30005  → 成员
    30008  → 操作
    30004/30006/30009 → 通知/标签/暂停
    other  → 记录日志，忽略
```

连接断开时用 HTTP 状态/历史轮询兜底；重新进房/换房时先让旧 NIM 实例的回调失效。

### 9. 源码索引

反编译 APK：`NeteaseCloudMusic_Music_official_9.6.05.260923162310_3264`

多人一起听消息：

```text
classes17.dex
com/netease/cloudmusic/module/listentogether/im/
  AbsListenTogetherMsg.java
  LTMultiRoomLoopNotifyMsg.java       30000
  LTMultiRoomSingleMsg.java           30004
  LTMultiUserChangeMsg.java           30005
  LTMultiRoomTagListMsg.java          30006
  LTMultiRoomOptMsg.java              30008
  LTMultiRoomSuspendNotifyMsg.java    30009
  LTTextMsg.java                      0
```

数据模型：

```text
com/netease/cloudmusic/module/listentogether/meta/
  LTMultiRoomSongInfo.java
  LTMultiSongInfo.java
  LTMultiRoomUserList.java
  LTMultiOnlineUserInfo.java
  LTMultiOpt.java
  LTMultiSingleNoticeInfo.java
  RoomSuspendMsgData.java
  LTTextMsgData.java
  LTMultiMatchRoomMsgInfo.java
```

关注一起听：

```text
classes18.dex
com/netease/cloudmusic/module/listentogether/meta/followlisten/im/
  AbsFLTMsg.java
  FLTMusicRcmdMsg.java
  FLTRoomCloseMsg.java
  FLTRoomInfoMsg.java
  FLTSupportTrialMsg.java
  FltUserJoinRoomMsg.java
  FltBigExpressionMsg.java
  FltCommonInteractMsg.java
  FltTopTipsMsg.java
```

### 10. 调试建议

- 浏览器 NIM SDK 设置 `binaryWebsocket: false` 后，WebSocket 面板可以直接看到 JSON 帧。
- 不要只看 `msg.content`：`msg.custom.serverExt` 才是多人房业务类型的主要来源。
- 系统/互动消息没有稳定 `msgId`，用 `serverSeq` 或「文本 + 4 秒窗口」去重。
- 成员目录以 HTTP `/room/user/list` 为准；30005 只触发刷新，HTTP 返回前用本批名单临时占位。
- `serverExt.content` 既可能是对象也可能是 JSON 字符串；解析函数应两种都支持。
- 生产环境不要把 NIM `token`、Cookie、`authorization` 打印到日志。
