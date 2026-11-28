<template>
      <div class="lt-colhead">
        <div class="lt-tabs">
          <button
            class="lt-tab"
            :class="{ 'is-active': chatTab === 'chat' }"
            @click="setChatTab('chat')"
          >
            聊天
            <span v-if="chatUnread" class="lt-badge is-accent"
              >{{ chatUnread > 99 ? '99+' : chatUnread }}</span
            >
          </button>
          <button
            class="lt-tab"
            :class="{ 'is-active': chatTab === 'logs' }"
            @click="setChatTab('logs')"
          >
            日志
          </button>
        </div>
        <div class="lt-colhead__actions">
          <button class="lt-icon-btn" title="刷新聊天" @click="fetchChat()">
            <i class="lt-icon fa-solid fa-rotate-right" aria-hidden="true"></i>
          </button>
        </div>
      </div>

      <template v-if="chatTab === 'chat'">
        <div class="lt-chat__flow">
        <div
          id="chatList"
          ref="chatList"
          class="lt-msgs"
          @scroll.passive="onChatScroll"
        >
          <div class="lt-msgs__spacer" aria-hidden="true"></div>
          <button
            v-if="chatMore || chatLoadingMore"
            class="lt-msgs__more"
            :disabled="chatLoadingMore"
            @click="loadMoreChat"
          >
            {{ chatLoadingMore ? '正在加载更早消息…' : '加载更早消息' }}
          </button>

          <template
            v-for="(msg, mi) in chatHistory"
            :key="'chat-' + (msg.id || mi)"
          >
            <div v-if="showDayDivider(mi)" class="lt-msgs__day">
              {{ dayLabel(msg.sendTime) }}
            </div>
            <div v-if="mi === chatNewIndex" class="lt-msgs__new">未读消息</div>
            <div
              class="lt-msg"
              :class="{ 'is-system': msg.isSystem, 'is-me': isMeUid(msg.sendUid) }"
            >
              <template v-if="!msg.isSystem">
                <img
                  v-if="msg.avatarUrl"
                  :src="img(msg.avatarUrl, 72)"
                  class="lt-msg__avatar"
                  alt=""
                />
                <span v-else class="lt-msg__avatar lt-msg__avatar-fallback"
                  >{{ initialOf(msg.nickname) }}</span
                >
              </template>
              <div class="lt-msg__body">
                <div v-if="showMsgName(mi)" class="lt-msg__name">
                  <span>{{ msg.nickname || '听友' }}</span>
                </div>
                <div
                  class="lt-msg__bubble"
                  :class="{ 'is-sticker': msg.emojiUrl && !msg.text }"
                >
                  <template v-if="msg.emojiUrl">
                    <span class="lt-msg__emoji-wrap">
                      <img
                        :src="mediaUrl(msg.emojiUrl)"
                        class="lt-emoji-img"
                        :width="(msg.emoji && msg.emoji.width) || 160"
                        :height="(msg.emoji && msg.emoji.height) || 160"
                        :alt="msg.emoji && msg.emoji.emojiName"
                        @load="onChatImageLoad"
                      />
                      <button
                        class="lt-msg__emoji-save"
                        title="收藏这个表情"
                        @click.stop="saveSticker(msg.emoji)"
                      >
                        <i
                          class="lt-icon fa-solid fa-plus"
                          aria-hidden="true"
                        ></i>
                      </button>
                    </span>
                  </template>
                  <template v-else-if="msg.text">
                    <span v-html="formatMessageText(msg.text)"></span>
                  </template>

                  <div v-if="msg.cover" class="lt-songcard">
                    <img :src="img(msg.cover, 96)" alt="" @load="onChatImageLoad" />
                    <div class="lt-songcard__text">
                      <span class="lt-songcard__name">{{ msg.songName }}</span>
                      <span class="lt-songcard__artist"
                        >{{ msg.artistName }}</span
                      >
                    </div>
                    <button
                      v-if="msg.suggestSongId && roomInfo.permission.addSong"
                      class="lt-songcard__add"
                      @click.stop="operateSong(1, msg.suggestSongId)"
                    >
                      加歌
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </template>

          <div v-if="!chatHistory.length" class="lt-empty">
            <div class="lt-empty__art">
              <i
                class="lt-icon fa-solid fa-comment-dots"
                aria-hidden="true"
              ></i>
            </div>
            <div class="lt-empty__title">还没有聊天消息</div>
            <div>说点什么，或者发个表情</div>
          </div>
          <div ref="chatBottom"></div>
        </div>

        <button
          v-if="!chatAtBottom || chatUnread"
          class="lt-chat__jump"
          :aria-label="chatUnread ? `回到最新消息，${chatUnread} 条未读` : '回到最新消息'"
          @click="jumpChatToBottom"
        >
          <i class="lt-icon fa-solid fa-arrow-down" aria-hidden="true"></i>
          <span v-if="chatUnread">{{ chatUnread > 99 ? '99+' : chatUnread }}</span>
        </button>
        </div>

        <div
          class="lt-composer"
          :class="{ 'is-disabled': !roomInfo.chatRoomId }"
        >
          <lt-emoji
            v-if="emojiPickerOpen"
            @insert="insertEmojiText"
            @sticker="sendSticker"
          ></lt-emoji>

          <div
            v-if="mentionOpen && mentionCandidates.length"
            class="lt-mentions"
          >
            <button
              v-for="(u, ui) in mentionCandidates"
              :key="'mention-' + userUid(u)"
              class="lt-mentions__item"
              :class="{ 'is-active': ui === mentionIndex }"
              @mousedown.prevent="applyMention(u)"
            >
              <img v-if="u.avatar" :src="img(u.avatar, 96)" alt="" />
              <span v-else class="lt-avatar-fallback"
                >{{ initialOf(u.nickname) }}</span
              >
              <span>{{ u.nickname || '听友' }}</span>
            </button>
          </div>

          <textarea
            ref="chatInput"
            v-model="chatInput"
            class="lt-composer__input"
            rows="1"
            maxlength="100"
            :placeholder="roomInfo.chatRoomId ? '说点什么…（Ctrl+Enter 发送）' : '房间还没有聊天室'"
            :disabled="!roomInfo.chatRoomId"
            @keydown="onChatKeydown"
            @input="onChatInputChange"
          ></textarea>

          <div class="lt-composer__bar">
            <button
              class="lt-icon-btn"
              :class="{ 'is-active': emojiPickerOpen }"
              title="表情"
              :disabled="!roomInfo.chatRoomId"
              @click="emojiPickerOpen = !emojiPickerOpen"
            >
              <i class="lt-icon fa-solid fa-face-smile" aria-hidden="true"></i>
            </button>
            <button
              class="lt-icon-btn"
              title="提及成员"
              :disabled="!roomInfo.chatRoomId"
              @click="openMentions('@')"
            >
              <span style="font-weight: 700; font-size: 15px">@</span>
            </button>
            <span
              class="lt-composer__count"
              :class="{ 'is-warn': chatInput.length >= 90 }"
              >{{ chatInput.length }}/100</span
            >
            <button
              class="lt-btn lt-btn--primary"
              :disabled="chatSending || !chatInput.trim() || !roomInfo.chatRoomId"
              title="Ctrl+Enter"
              @click="sendChat()"
            >
              <i
                class="lt-icon lt-icon--sm fa-solid fa-paper-plane"
                aria-hidden="true"
              ></i
              >{{ chatSending ? '发送中' : '发送' }}
            </button>
          </div>
        </div>
      </template>

      <template v-else>
        <div class="lt-logbar__notice" :class="{ 'is-on': debugCapture }">
          <span v-if="debugCapture" class="lt-logbar__recording">
            <i aria-hidden="true"></i>正在录制 HTTP/IM 调试日志
          </span>
          <span v-else>调试日志未开启，HTTP/IM 不会写入</span>
          <button
            class="lt-btn lt-btn--sm"
            :class="{ 'lt-btn--primary': !debugCapture }"
            @click="toggleDebugCapture"
          >
            {{ debugCapture ? '停止录制' : '开始录制' }}
          </button>
        </div>
        <div class="lt-logbar">
          <div class="lt-logbar__levels">
            <button
              v-for="opt in logLevelOptions"
              :key="'lvl-' + opt.key"
              class="lt-logbar__level"
              :class="[
                'is-' + opt.key,
                { 'is-active': logLevelFilters[opt.key] !== false },
              ]"
              :aria-pressed="logLevelFilters[opt.key] !== false"
              @click="toggleLogLevel(opt.key)"
            >
              {{ opt.label }}
              <span class="lt-logbar__count">{{ opt.count }}</span>
            </button>
          </div>
          <select
            class="lt-select lt-select--sm lt-logbar__module"
            :value="logModuleFilter"
            @change="setLogModuleFilter($event.target.value)"
          >
            <option value="all">全部模块</option>
            <option v-for="m in logModuleOptions" :key="'mod-' + m" :value="m">
              {{ m }}
            </option>
          </select>
        </div>
        <div id="logList" class="lt-logs">
          <template
            v-for="(entry, li) in filteredLogEntries"
            :key="'log-' + li"
          >
            <div class="lt-log">
              <span class="lt-log__time">{{ logTime(entry.time) }}</span>
              <span class="lt-log__level" :class="'is-' + entry.level">{{
                logLevelLabel(entry.level)
              }}</span>
              <span class="lt-log__module">{{ entry.module }}</span>
              <span class="lt-log__msg"
                >{{ entry.msg }}<span v-if="entry.data" class="lt-log__data"
                  >{{ entry.data }}</span
                >
                <button
                  v-if="entry.payload"
                  class="lt-log__json-btn"
                  @click="toggleLogPayload(entry)"
                >
                  {{ entry.payloadOpen ? '收起 JSON' : '查看 JSON' }}
                </button>
              </span>
            </div>
            <div v-if="entry.payload && entry.payloadOpen" class="lt-log__json">
              <lt-json-view :value="entry.payload"></lt-json-view>
            </div>
          </template>
          <div v-if="!filteredLogEntries.length" class="lt-empty">
            <div class="lt-empty__title">暂无匹配日志</div>
          </div>
        </div>
        <div class="lt-logs__foot">
          <button class="lt-btn lt-btn--sm lt-btn--ghost" @click="clearLogs">
            清空
          </button>
          <button class="lt-btn lt-btn--sm" @click="exportDiagnostics">
            导出诊断
          </button>
        </div>
      </template>
</template>
