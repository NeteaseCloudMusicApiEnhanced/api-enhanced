<template>
      <div class="lt-overlay" @click.self="inviteOpen = false">
        <div
          class="lt-modal"
          role="dialog"
          aria-modal="true"
          aria-label="邀请好友"
        >
          <div class="lt-modal__head">
            <div>
              <div class="lt-modal__title">邀请好友一起听</div>
              <div class="lt-hint">
                来自互关 / 推荐 / 群聊的候选，按在线状态排序
              </div>
            </div>
            <button
              class="lt-close"
              aria-label="关闭"
              @click="inviteOpen = false"
            >
              <i class="lt-icon fa-solid fa-xmark" aria-hidden="true"></i>
            </button>
          </div>

          <div class="lt-modal__body">
            <div v-if="inviteLoading" class="lt-empty">
              <div class="lt-empty__title">正在读取邀请候选…</div>
            </div>
            <div v-else-if="inviteError" class="lt-empty">
              <div class="lt-empty__title">{{ inviteError }}</div>
              <button class="lt-btn lt-btn--sm" @click="loadInvitePanel">
                重试
              </button>
            </div>

            <template v-else>
              <div v-if="inviteUsers.length" class="lt-invite__section">
                <div class="lt-invite__label">好友</div>
                <div class="lt-invite">
                  <button
                    v-for="u in inviteUsers"
                    :key="'invite-' + u.uid"
                    class="lt-invite__row"
                    :class="{ 'is-on': inviteSelected.includes(String(u.uid)), 'is-disabled': u.inRoom }"
                    :disabled="u.inRoom"
                    @click="toggleInviteUser(u)"
                  >
                    <img
                      v-if="u.avatar"
                      :src="mediaUrl(u.avatar)"
                      class="lt-avatar lt-avatar--sm"
                      alt=""
                    />
                    <span
                      v-else
                      class="lt-avatar lt-avatar--sm lt-avatar-fallback"
                      >{{ initialOf(u.nickname) }}</span
                    >
                    <span class="lt-invite__text">
                      <span class="lt-invite__name"
                        >{{ u.nickname || u.uid }}</span
                      >
                      <span class="lt-invite__sub">
                        {{ u.inRoom ? '已在房间中' : u.online ? '在线' : '离线' }}
                        <template v-if="u.reason"> · {{ u.reason }}</template>
                      </span>
                    </span>
                    <span class="lt-invite__check"
                      ><i
                        class="lt-icon fa-solid fa-check"
                        aria-hidden="true"
                      ></i
                    ></span>
                  </button>
                </div>
              </div>

              <div v-if="inviteGroups.length" class="lt-invite__section">
                <div class="lt-invite__label">群聊</div>
                <div class="lt-invite">
                  <button
                    v-for="g in inviteGroups"
                    :key="'group-' + g.groupId"
                    class="lt-invite__row"
                    :class="{ 'is-on': inviteGroupsSelected.includes(String(g.groupId)) }"
                    @click="toggleInviteGroup(g)"
                  >
                    <span class="lt-avatar lt-avatar--sm lt-avatar-fallback"
                      ><i
                        class="lt-icon lt-icon--sm fa-solid fa-users"
                        aria-hidden="true"
                      ></i
                    ></span>
                    <span class="lt-invite__text">
                      <span class="lt-invite__name">{{ g.name }}</span>
                      <span class="lt-invite__sub"
                        >{{ g.memberCount ? g.memberCount + ' 人' : '群聊' }}</span
                      >
                    </span>
                    <span class="lt-invite__check"
                      ><i
                        class="lt-icon fa-solid fa-check"
                        aria-hidden="true"
                      ></i
                    ></span>
                  </button>
                </div>
              </div>

              <div
                v-if="!inviteUsers.length && !inviteGroups.length"
                class="lt-empty"
              >
                <div class="lt-empty__art">
                  <i
                    class="lt-icon fa-solid fa-user-plus"
                    aria-hidden="true"
                  ></i>
                </div>
                <div class="lt-empty__title">没有可邀请的候选</div>
                <div>可以直接复制分享链接发给好友</div>
              </div>
            </template>
          </div>

          <div class="lt-modal__foot">
            <button class="lt-btn lt-btn--ghost" @click="inviteOpen = false">
              取消
            </button>
            <button
              class="lt-btn lt-btn--primary"
              :disabled="inviteSending || (!inviteSelected.length && !inviteGroupsSelected.length)"
              @click="sendInvites"
            >
              {{ inviteSending ? '发送中…' : '发送邀请' }}
            </button>
          </div>
        </div>
      </div>
</template>
