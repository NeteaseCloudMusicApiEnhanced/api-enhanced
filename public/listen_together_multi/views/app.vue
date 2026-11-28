<template>
      <div class="lt-app" :data-theme="resolvedTheme">

        <div class="lt-ambient" v-if="view === 'room'">
          <div class="lt-ambient__img" :style="ambientStyle"></div>
          <div class="lt-ambient__veil"></div>
        </div>

        <lt-login v-if="view === 'login'"></lt-login>
        <lt-lobby v-else-if="view === 'lobby'"></lt-lobby>

        <div
          v-else
          class="lt-room"
          :data-pane="pane"
          :class="{ 'is-immersive': immersive, 'has-lyrics': lyricsOpen }"
        >
          <lt-topbar></lt-topbar>

          <aside class="lt-members" aria-label="在线成员">
            <lt-members></lt-members>
          </aside>

          <section class="lt-stage" aria-label="正在播放">
            <lt-stage></lt-stage>
          </section>

          <aside class="lt-queue" aria-label="播放队列">
            <lt-queue></lt-queue>
          </aside>

          <aside class="lt-chat" aria-label="房间聊天">
            <lt-chat></lt-chat>
          </aside>

          <nav class="lt-tabbar" aria-label="房间分区">
            <button
              class="lt-tabbar__item"
              :class="{ 'is-active': pane === 'stage' }"
              @click="setPane('stage')"
            >
              <i class="lt-icon fa-solid fa-music" aria-hidden="true"></i>
              <span>房间</span>
            </button>
            <button
              class="lt-tabbar__item"
              :class="{ 'is-active': pane === 'queue' }"
              @click="setPane('queue')"
            >
              <i class="lt-icon fa-solid fa-list-ul" aria-hidden="true"></i>
              <span>队列</span>
            </button>
            <button
              class="lt-tabbar__item"
              :class="{ 'is-active': pane === 'chat' }"
              @click="setPane('chat')"
            >
              <i
                class="lt-icon fa-solid fa-comment-dots"
                aria-hidden="true"
              ></i>
              <span>聊天</span>
              <span v-if="chatUnread" class="lt-tabbar__badge"
                >{{ chatUnread > 99 ? '99+' : chatUnread }}</span
              >
            </button>
          </nav>
        </div>

        <lt-members-drawer v-if="membersOpen"></lt-members-drawer>
        <lt-song-picker v-if="songOpen"></lt-song-picker>
        <lt-share-sheet v-if="shareOpen"></lt-share-sheet>
        <lt-invite-sheet v-if="inviteOpen"></lt-invite-sheet>
        <lt-collect-sheet v-if="collectOpen"></lt-collect-sheet>
        <lt-settings v-if="settingsOpen"></lt-settings>
        <lt-debug v-if="debugOpen"></lt-debug>
        <lt-landing v-if="landingInfo"></lt-landing>
        <lt-toasts></lt-toasts>

        <div class="lt-sr" role="status" aria-live="polite">{{ message }}</div>
        <audio id="player" preload="metadata"></audio>
        <audio id="previewAudio" preload="metadata"></audio>
      </div>
</template>
