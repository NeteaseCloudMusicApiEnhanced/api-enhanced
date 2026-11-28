<template>
      <header class="lt-topbar">
        <div class="lt-topbar__lead">
          <button
            class="lt-icon-btn"
            title="房间菜单"
            aria-label="房间菜单"
            @click="leaveMenuOpen = !leaveMenuOpen"
          >
            <i class="lt-icon fa-solid fa-arrow-left" aria-hidden="true"></i>
          </button>
          <div class="lt-topbar__title">
            <span class="lt-chip" :class="'is-' + roomTypeInfo.cls"
              >{{ roomTypeInfo.label }}</span
            >
            <span class="lt-topbar__meta"
              >{{ memberCount }} 人在线</span
            >
            <span class="lt-sync" :class="'is-' + syncState">
              <i></i>{{ syncLabel }}
            </span>
          </div>
        </div>

        <div class="lt-topbar__actions">
          <button
            class="lt-btn lt-btn--ghost lt-btn--sm lt-hide-before-wide lt-hide-sm"
            @click="membersOpen = true"
          >
            <i
              class="lt-icon lt-icon--sm fa-solid fa-users"
              aria-hidden="true"
            ></i
            >成员
          </button>
          <button
            class="lt-btn lt-btn--ghost lt-btn--sm"
            @click="shareOpen = true"
          >
            <i
              class="lt-icon lt-icon--sm fa-solid fa-share-nodes"
              aria-hidden="true"
            ></i
            ><span class="lt-only-wide">分享</span>
          </button>
          <button
            class="lt-btn lt-btn--ghost lt-btn--sm lt-only-wide"
            @click="inviteOpen = true"
          >
            <i
              class="lt-icon lt-icon--sm fa-solid fa-user-plus"
              aria-hidden="true"
            ></i
            >邀请
          </button>
          <button
            class="lt-btn lt-btn--primary lt-btn--sm"
            @click="openSongDialog('add')"
          >
            <i
              class="lt-icon lt-icon--sm fa-solid fa-plus"
              aria-hidden="true"
            ></i
            >添加歌曲
          </button>
          <button
            class="lt-icon-btn lt-only-touch"
            title="聊天"
            @click="goChat()"
          >
            <i class="lt-icon fa-solid fa-comment-dots" aria-hidden="true"></i>
          </button>
          <button class="lt-icon-btn" title="设置" @click="settingsOpen = true">
            <i class="lt-icon fa-solid fa-gear" aria-hidden="true"></i>
          </button>
        </div>

        <div
          v-if="leaveMenuOpen"
          class="lt-menu lt-topbar__menu"
          @mouseleave="leaveMenuOpen = false"
        >
          <button
            class="lt-menu__item"
            @click="shareOpen = true; leaveMenuOpen = false"
          >
            <i
              class="lt-icon lt-icon--sm fa-solid fa-share-nodes"
              aria-hidden="true"
            ></i
            >分享房间
          </button>
          <button
            class="lt-menu__item"
            @click="inviteOpen = true; leaveMenuOpen = false"
          >
            <i
              class="lt-icon lt-icon--sm fa-solid fa-user-plus"
              aria-hidden="true"
            ></i
            >邀请好友
          </button>
          <button
            class="lt-menu__item"
            @click="membersOpen = true; leaveMenuOpen = false"
          >
            <i
              class="lt-icon lt-icon--sm fa-solid fa-users"
              aria-hidden="true"
            ></i
            >在线成员
          </button>
          <button class="lt-menu__item" @click="toggleImmersive">
            <i
              class="lt-icon lt-icon--sm fa-solid fa-expand"
              aria-hidden="true"
            ></i
            >{{ immersive ? '退出沉浸' : '沉浸模式' }}
          </button>
          <button
            class="lt-menu__item"
            @click="refreshRoom(); leaveMenuOpen = false"
          >
            <i
              class="lt-icon lt-icon--sm fa-solid fa-rotate-right"
              aria-hidden="true"
            ></i
            >刷新房间状态
          </button>
          <div class="lt-menu__sep"></div>
          <button
            class="lt-menu__item"
            :disabled="isMatching || rematching"
            @click="rematch(); leaveMenuOpen = false"
          >
            <i
              class="lt-icon lt-icon--sm fa-solid fa-magnifying-glass"
              aria-hidden="true"
            ></i
            >重新匹配
          </button>
          <button
            class="lt-menu__item is-danger"
            @click="exitRoom(); leaveMenuOpen = false"
          >
            <i
              class="lt-icon lt-icon--sm fa-solid fa-arrow-right-from-bracket"
              aria-hidden="true"
            ></i
            >退出房间
          </button>
          <button
            class="lt-menu__item is-danger"
            @click="debugOpen = true; leaveMenuOpen = false"
          >
            <i
              class="lt-icon lt-icon--sm fa-solid fa-triangle-exclamation"
              aria-hidden="true"
            ></i
            >调试与诊断
          </button>
        </div>
      </header>
</template>
