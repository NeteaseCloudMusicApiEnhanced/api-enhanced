<template>
      <div v-if="!flat" class="lt-colhead">
        <div class="lt-colhead__title">
          在线成员
          <small>
            {{ roomInfo.roomUsers.length }}<template
              v-if="memberCount > roomInfo.roomUsers.length"
              > / {{ memberCount }}</template
            >
          </small>
        </div>
        <span class="lt-chip" :class="imConnected ? 'is-ok' : 'is-warn'">
          {{ imConnected ? 'IM 实时' : 'HTTP 快照' }}
        </span>
      </div>

      <ul class="lt-people">
        <li
          v-for="(u, i) in roomInfo.roomUsers"
          :key="'user-' + i"
          class="lt-person"
        >
          <img v-if="u.avatar" :src="img(u.avatar, 96)" class="lt-avatar" alt="" />
          <span v-else class="lt-avatar lt-avatar-fallback"
            >{{ initialOf(u.nickname) }}</span
          >
          <span class="lt-person__text">
            <span class="lt-person__name">{{ u.nickname || '匿名听友' }}</span>
            <span class="lt-person__uid">UID {{ userUid(u) || '?' }}</span>
          </span>
          <span
            v-if="String(userUid(u)) === String(roomInfo.creatorId)"
            class="lt-chip is-accent"
            >房主</span
          >
          <span v-else-if="isMe(u)" class="lt-chip">我</span>
          <span v-else class="lt-person__dot" title="在线"></span>
        </li>
      </ul>

      <div v-if="!roomInfo.roomUsers.length" class="lt-empty">
        <div class="lt-empty__art">
          <i class="lt-icon fa-solid fa-users" aria-hidden="true"></i>
        </div>
        <div class="lt-empty__title">暂无成员信息</div>
        <div>房间状态还没有返回成员列表</div>
      </div>

      <div v-if="memberCount > roomInfo.roomUsers.length" class="lt-members__truncated">
        服务端只下发部分成员（官方客户端也只是「前几个头像 + 人数」），房间内另有
        {{ memberCount - roomInfo.roomUsers.length }} 人未公开
      </div>

      <div class="lt-members__foot">
        <button
          class="lt-btn lt-btn--soft lt-btn--block"
          @click="inviteOpen = true"
        >
          <i
            class="lt-icon lt-icon--sm fa-solid fa-user-plus"
            aria-hidden="true"
          ></i
          >邀请好友
        </button>
        <div class="lt-members__im">
          <button
            class="lt-btn"
            :disabled="imConnecting"
            @click="toggleImMembers"
          >
            {{ imConnected ? '断开 IM' : imConnecting ? '连接中…' : '连接 IM 实时成员' }}
          </button>
          <span class="lt-members__im-text" :title="imStatus"
            >{{ imStatus || '未连接' }}</span
          >
        </div>
      </div>
</template>
