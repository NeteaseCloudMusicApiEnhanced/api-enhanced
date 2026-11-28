<template>
      <div class="lt-lobby">
        <div class="lt-lobby__head">
          <div class="lt-brand">
            <span class="lt-brand__mark"
              ><i
                class="lt-icon lt-icon--lg fa-solid fa-headphones"
                aria-hidden="true"
              ></i
            ></span>
            <div>
              <div class="lt-brand__name">一起听</div>
              <div class="lt-brand__sub">API-Enhanced · Multi Room</div>
            </div>
          </div>
          <div class="lt-lobby__account">
            <img
              v-if="account.avatar"
              :src="img(account.avatar, 96)"
              class="lt-avatar lt-avatar--sm"
              alt=""
            />
            <span>{{ account.nickname || '未登录' }}</span>
            <button
              class="lt-icon-btn"
              title="设置"
              @click="settingsOpen = true"
            >
              <i class="lt-icon fa-solid fa-gear" aria-hidden="true"></i>
            </button>
            <button
              class="lt-icon-btn"
              :title="theme === 'dark' ? '切换到浅色' : theme === 'light' ? '跟随系统' : '切换到深色'"
              @click="cycleTheme"
            >
              <i
                class="lt-icon"
                :class="resolvedTheme === 'dark' ? 'fa-solid fa-moon' : 'fa-regular fa-sun'"
              ></i>
            </button>
          </div>
        </div>

        <section class="lt-hero">
          <span class="lt-hero__eyebrow"
            ><i
              class="lt-icon lt-icon--sm fa-solid fa-tower-broadcast"
              aria-hidden="true"
            ></i
            >ROOM CONSOLE · 网页版</span
          >
          <h1 class="lt-hero__title">和喜欢的人，<em>同步听同一首歌</em>。</h1>
          <p class="lt-hero__desc">
            创建房间、随机匹配陌生人，或加入朋友的邀请。播放进度由房间同步，谁都能往队列里推歌。
          </p>
        </section>

        <div v-if="resumeRoom" class="lt-lobby__resume">
          <div class="lt-lobby__resume-text">
            你的账号还在房间里：<strong>{{ resumeRoom.roomId }}</strong>
            <template v-if="resumeRoom.members">
              · {{ resumeRoom.members }} 人</template
            >
          </div>
          <button
            class="lt-btn lt-btn--sm lt-btn--primary"
            @click="resumeRoomJoin"
          >
            继续加入
          </button>
          <button
            class="lt-btn lt-btn--sm lt-btn--ghost"
            @click="resumeRoom = null"
          >
            忽略
          </button>
        </div>

        <div class="lt-lobby__grid">
          <!-- 随机匹配 -->
          <section class="lt-panel lt-panel--primary">
            <div class="lt-panel__head">
              <div class="lt-panel__title">
                <span class="lt-panel__icon"
                  ><i
                    class="lt-icon fa-solid fa-tower-broadcast"
                    aria-hidden="true"
                  ></i
                ></span>
                随机匹配
              </div>
              <span class="lt-chip is-info">公房</span>
            </div>

            <template v-if="isMatching">
              <div class="lt-radar">
                <span class="lt-radar__ring"></span>
                <span class="lt-radar__ring"></span>
                <span class="lt-radar__ring"></span>
                <span class="lt-radar__core"
                  ><i
                    class="lt-icon lt-icon--lg fa-solid fa-magnifying-glass"
                    aria-hidden="true"
                  ></i
                ></span>
              </div>
              <p class="lt-hint" style="text-align: center">
                正在寻找房间 · {{ matchSeconds }}s
              </p>
              <button
                class="lt-btn lt-btn--danger lt-btn--block"
                @click="cancelMatch"
              >
                取消匹配
              </button>
            </template>

            <template v-else>
              <div v-if="matchSong" class="lt-picked">
                <img v-if="matchSong.cover" :src="img(matchSong.cover, 128)" alt="" />
                <div class="lt-picked__text">
                  <div class="lt-picked__name">{{ matchSong.name }}</div>
                  <div class="lt-picked__artist">{{ matchSong.artist }}</div>
                </div>
                <button
                  class="lt-btn lt-btn--sm"
                  @click="openSongDialog('initial')"
                >
                  更换
                </button>
              </div>
              <button
                v-else
                class="lt-picked is-empty"
                @click="openSongDialog('initial')"
              >
                <i
                  class="lt-icon lt-icon--sm fa-solid fa-plus"
                  aria-hidden="true"
                ></i
                >选择一首匹配用歌
              </button>
              <button
                class="lt-btn lt-btn--primary lt-btn--block"
                :disabled="!canMatch"
                @click="startMatch"
              >
                <i
                  class="lt-icon lt-icon--sm fa-solid fa-magnifying-glass"
                  aria-hidden="true"
                ></i
                >开始匹配
              </button>
              <p class="lt-lobby__hint">
                <i
                  class="lt-icon lt-icon--sm fa-solid fa-clock"
                  aria-hidden="true"
                ></i>
                先进匹配池再等通知，一般 5–30 秒；需要另一名在线用户。
              </p>
            </template>
          </section>

          <!-- 创建房间 -->
          <section class="lt-panel">
            <div class="lt-panel__head">
              <div class="lt-panel__title">
                <span class="lt-panel__icon"
                  ><i class="lt-icon fa-solid fa-plus" aria-hidden="true"></i
                ></span>
                创建房间
              </div>
              <span class="lt-chip">{{ allowStranger ? '公房' : '私房' }}</span>
            </div>

            <div v-if="matchSong" class="lt-picked">
              <img v-if="matchSong.cover" :src="img(matchSong.cover, 128)" alt="" />
              <div class="lt-picked__text">
                <div class="lt-picked__name">{{ matchSong.name }}</div>
                <div class="lt-picked__artist">{{ matchSong.artist }}</div>
              </div>
              <button
                class="lt-btn lt-btn--sm"
                @click="openSongDialog('initial')"
              >
                更换
              </button>
            </div>
            <button
              v-else
              class="lt-picked is-empty"
              @click="openSongDialog('initial')"
            >
              <i
                class="lt-icon lt-icon--sm fa-solid fa-plus"
                aria-hidden="true"
              ></i
              >创建房间也需要先选歌
            </button>

            <label class="lt-join-toggle">
              <span>允许陌生人加入（进入公房池）</span>
              <span
                class="lt-switch"
                :class="{ 'is-on': allowStranger }"
                role="switch"
                :aria-checked="allowStranger"
              >
                <input
                  v-model="allowStranger"
                  type="checkbox"
                  tabindex="-1"
                />
              </span>
            </label>

            <button
              class="lt-btn lt-btn--block"
              :disabled="!canMatch || creatingRoom"
              @click="createRoom"
            >
              {{ creatingRoom ? '创建中…' : '创建' + (allowStranger ? '公开' : '私密') + '好友房' }}
            </button>
            <p class="lt-lobby__hint">
              <i
                class="lt-icon lt-icon--sm fa-solid fa-users"
                aria-hidden="true"
              ></i>
              公房有 60s 加歌冷却，私房无冷却；创建后可复制链接邀请。
            </p>
          </section>

          <!-- 加入房间 -->
          <section class="lt-panel">
            <div class="lt-panel__head">
              <div class="lt-panel__title">
                <span class="lt-panel__icon"
                  ><i class="lt-icon fa-solid fa-link" aria-hidden="true"></i
                ></span>
                加入房间
              </div>
            </div>

            <div class="lt-field">
              <label class="lt-field__label">分享链接 / 房间号</label>
              <div class="lt-input-row">
                <input
                  v-model="shareLinkInput"
                  class="lt-input"
                  type="text"
                  placeholder="粘贴 163cn.tv 链接或房间 ID"
                  @input="onShareInput"
                  @keyup.enter="parseShareLink"
                />
                <button
                  class="lt-btn lt-btn--sm"
                  :disabled="shareResolving"
                  @click="parseShareLink"
                >
                  {{ shareResolving ? '解析中' : '解析' }}
                </button>
              </div>
            </div>

            <div class="lt-field">
              <label class="lt-field__label">邀请者 UID</label>
              <input
                v-model="joinForm.inviterId"
                class="lt-input"
                type="text"
                inputmode="numeric"
                placeholder="通常可从分享链接自动带出"
              />
            </div>

            <div v-if="joinForm.roomId" class="lt-picked">
              <span class="lt-panel__icon"
                ><i class="lt-icon fa-solid fa-music" aria-hidden="true"></i
              ></span>
              <div class="lt-picked__text">
                <div class="lt-picked__name">房间 {{ joinForm.roomId }}</div>
                <div class="lt-picked__artist">
                  {{ joinForm.inviterId ? '邀请者 ' + joinForm.inviterId : '缺少邀请者 UID' }}
                </div>
              </div>
            </div>

            <button
              class="lt-btn lt-btn--primary lt-btn--block"
              :disabled="!joinForm.roomId || !joinForm.inviterId || joiningRoom"
              @click="joinRoom"
            >
              {{ joiningRoom ? '加入中…' : '确认加入' }}
            </button>
            <p class="lt-lobby__hint">
              <i
                class="lt-icon lt-icon--sm fa-solid fa-triangle-exclamation"
                aria-hidden="true"
              ></i>
              解析只提取房间信息，不会执行链接里的其它内容。
            </p>
          </section>
        </div>
      </div>
</template>
