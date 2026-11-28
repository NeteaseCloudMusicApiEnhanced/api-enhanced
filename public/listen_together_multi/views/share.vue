<template>
  <div class="lt-overlay" @click.self="shareOpen = false">
    <div class="lt-modal" role="dialog" aria-modal="true" aria-label="分享房间">
      <div class="lt-modal__head">
        <div class="lt-modal__title">分享房间</div>
        <button class="lt-close" aria-label="关闭" @click="shareOpen = false">
          <i class="lt-icon fa-solid fa-xmark" aria-hidden="true"></i>
        </button>
      </div>
      <div class="lt-modal__body">
        <div class="lt-field">
          <label class="lt-field__label">Demo 分享链接（推荐）</label>
          <div class="lt-input-row">
            <input
              class="lt-input"
              type="text"
              :value="demoShareUrl"
              readonly
            />
            <button
              class="lt-btn lt-btn--primary lt-btn--sm"
              @click="copyDemoShareLink"
            >
              复制
            </button>
          </div>
          <span class="lt-field__hint">
            好友打开后会先看到房间、歌曲和成员预览，登录 demo 后即可加入。
          </span>
          <label class="lt-check lt-field__hint">
            <input v-model="demoShareCompact" type="checkbox" />
            <span>压缩链接（A-Z a-z 0-9 - _，约 37 字符，可选）</span>
          </label>
        </div>
        <div class="lt-field">
          <label class="lt-field__label">房间链接（官方分享格式）</label>
          <div class="lt-input-row">
            <input class="lt-input" type="text" :value="shareUrl" readonly />
            <button
              class="lt-btn lt-btn--primary lt-btn--sm"
              @click="copyShareLink"
            >
              复制
            </button>
          </div>
          <div class="lt-roominfo__actions">
            <a
              class="lt-btn lt-btn--soft lt-btn--sm"
              :href="shareUrl"
              target="_blank"
              rel="noopener"
            >
              在网易云 App 打开官方链接
            </a>
          </div>
        </div>
        <div class="lt-field">
          <label class="lt-field__label">房间号</label>
          <div class="lt-input-row">
            <input
              class="lt-input"
              type="text"
              :value="roomInfo.roomId"
              readonly
            />
            <button
              class="lt-btn lt-btn--sm"
              @click="copyText(roomInfo.roomId, '房间 ID')"
            >
              复制
            </button>
          </div>
        </div>
        <div class="lt-field">
          <label class="lt-field__label">当前歌曲链接</label>
          <div class="lt-input-row">
            <input
              class="lt-input"
              type="text"
              :value="currentSongUrl"
              readonly
            />
            <button
              class="lt-btn lt-btn--sm"
              :disabled="!currentSongUrl"
              @click="copyText(currentSongUrl, '歌曲链接')"
            >
              复制
            </button>
          </div>
        </div>
        <div class="lt-roominfo__note">
          官方链接需要网易云 App；Demo
          链接打开的是当前页面，适合直接发给朋友测试。
        </div>
        <div class="lt-roominfo__actions">
          <button class="lt-btn lt-btn--soft" @click="openInviteFromShare">
            <i
              class="lt-icon lt-icon--sm fa-solid fa-user-plus"
              aria-hidden="true"
            ></i
            >在站内邀请好友
          </button>
        </div>
      </div>
      <div class="lt-modal__foot">
        <button class="lt-btn lt-btn--ghost" @click="shareOpen = false">
          关闭
        </button>
        <button class="lt-btn lt-btn--primary" @click="copyDemoShareLink">
          复制 Demo 链接
        </button>
      </div>
    </div>
  </div>
</template>
