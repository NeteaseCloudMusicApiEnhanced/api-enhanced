# 社交评论 / 表情 Demo

一个原生 ES Module + Web Component 的评论页，复用 `public/social/social-render.js`。

## 组件

- `<social-comment>`：单条评论，支持 `[表情名]` 渲染为行内图片；
- 评论作者有头像框时，批量查询 `/pendant/app/user/batch/get` 并叠加到头像上；
- 内置 `[爱心]`、`[大笑]` 等没有图片目录的旧表情会回退为 Unicode；
- 多多/西西是 APK 的独立文字表情，不是 4001 的 300×300 大表情贴纸；完整表情组来自 APK sourcemap 的 23 个 emojiId，再转官方 CDN；
- `<social-sticker>`：单个表情/贴纸预览，点击派发 `social-sticker-select`；
- `<social-composer>`：评论输入框，带：
  - 文字表情预览；
  - 文字表情选择器（没有贴纸）；
  - `@` 用户搜索；
  - `social-submit` 事件。

Web Component 使用 shadow DOM、CSS 变量和 `::part()`，颜色、尺寸和操作区都可以由宿主覆盖。
头像容器默认 56px，可改 `--social-avatar-size` 覆盖。

## 接口

- `GET /comment/new?type=0&id=<songId>&sortType=2|3&pageSize=20&pageNo=<n>`
  - `sortType=2` 热度，`sortType=3` 时间；
  - 时间排序翻页带上一页最后一条评论的 `time` 作为 `cursor`；
  - `type`：0 歌曲、1 MV、2 歌单、3 专辑、4 电台节目、5 视频、6 动态、7 电台；
  - 每页 20 条，滚动到底部自动加载，同时保留底部「加载更多」兜底；
- `GET /comment/floor?parentCommentId=<id>&type=0&id=<songId>&limit=20&offset=0`（评论回复）
- `POST /comment/add?type=<type>&id=<id>&content=<text>`
- `POST /comment/like?type=<type>&id=<id>&cid=<commentId>&t=1|0`（点赞/取消）
- `POST /comment/reply?type=<type>&id=<id>&cid=<commentId>&content=<text>`（回复评论）
- `POST /comment/delete?type=<type>&id=<id>&cid=<commentId>`（删除自己的评论）
- `GET /comment/expression/list?updateTime=0`
- `GET /social/emoji/bff/home/all`
- `GET /pendant/app/user/batch/get?userIds=<uid1,uid2>`（Web 挂件图优先 `imagePCUrl || image`）
- `GET /search?keywords=<kw>&type=1002&limit=8`（@ 用户搜索）

表情和一起听 demo 使用同一份网易云表情数据；评论里的 `[表情名]` 通过组件的 `emojiMap` 渲染。

页面支持粘贴网易云分享链接，自动识别资源类型和 ID：歌曲、MV、歌单、专辑、电台节目、视频、动态、电台。滚动到底部会自动加载下一页，底部按钮作为兜底。

评论桌面端点「复制」；移动端长按正文复制。移动端 composer 使用 16px 字号并占满面板宽度，避免 iOS 聚焦缩放。

页面上的「头像框」下拉框可以选择 PC / Android / iOS 三套挂件图；组件侧对应
`social-comment.pendantPlatform = 'pc' | 'android' | 'ios'`。

## 使用

启动 api-enhanced 后打开：

```text
http://localhost:3000/social_demo/
```

完整一起听 demo 的「设置 → 社交组件预览」和 FSM demo 的「社交组件」面板也复用同一个模块。
