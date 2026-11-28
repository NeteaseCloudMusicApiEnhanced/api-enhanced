<template>
      <div class="lt-overlay" @click.self="closeSongDialog">
        <div
          class="lt-modal lt-modal--picker"
          role="dialog"
          aria-modal="true"
          aria-label="选择歌曲"
        >
          <div class="lt-modal__head">
            <div>
              <div class="lt-modal__title">
                {{ songDialogMode === 'initial' ? '选择匹配用歌' : '添加歌曲到队列' }}
              </div>
              <div class="lt-hint">粘贴网易云歌曲链接，或输入歌名 / 歌手；选中即可试听</div>
            </div>
            <button class="lt-close" aria-label="关闭" @click="closeSongDialog">
              <i class="lt-icon fa-solid fa-xmark" aria-hidden="true"></i>
            </button>
          </div>

          <div class="lt-modal__body lt-picker">
            <div class="lt-picker__top">
              <div class="lt-tabs lt-picker__tabs">
                <button
                  class="lt-tab"
                  :class="{ 'is-active': pickerTab === 'search' }"
                  @click="setPickerTab('search')"
                >
                  搜索
                </button>
                <button
                  class="lt-tab"
                  :class="{ 'is-active': pickerTab === 'playlists' }"
                  @click="setPickerTab('playlists')"
                >
                  我的歌单
                </button>
              </div>

              <template v-if="pickerTab === 'search'">
                <div class="lt-search">
                  <i
                    class="lt-icon lt-icon--sm fa-solid fa-magnifying-glass"
                    aria-hidden="true"
                  ></i>
                  <input
                    ref="songInput"
                    v-model="songInput"
                    class="lt-input"
                    type="text"
                    placeholder="歌曲链接 / 歌名 / 歌手"
                    @input="onSongInput"
                    @keyup.enter="resolveSongInput"
                  />
                </div>
                <div v-if="searchHistory.length" class="lt-picker__history">
                  <span class="lt-hint">最近</span>
                  <button
                    v-for="(kw, ki) in searchHistory"
                    :key="'kw-' + ki"
                    class="lt-chip"
                    @click="songInput = kw; resolveSongInput()"
                  >
                    {{ kw }}
                  </button>
                </div>
              </template>
            </div>

            <div class="lt-picker__list" ref="pickerList" @scroll.passive="onPickerScroll">
              <template v-if="pickerTab === 'search'">
                <div v-if="songSearching" class="lt-picker__hint">
                  <i
                    class="lt-icon fa-solid fa-spinner fa-spin"
                    aria-hidden="true"
                  ></i>
                  正在解析 / 搜索…
                </div>

                <button
                  v-for="song in songResults"
                  :key="'pick-' + song.id"
                  class="lt-invite__row"
                  :class="{ 'is-on': selectedSong && selectedSong.id === song.id }"
                  @click="selectSong(song)"
                >
                  <img
                    v-if="song.cover"
                    :src="img(song.cover, 96)"
                    class="lt-track__cover"
                    alt=""
                  />
                  <span class="lt-invite__text">
                    <span class="lt-invite__name">{{ song.name }}</span>
                    <span class="lt-invite__sub">{{ song.artist }}</span>
                  </span>
                  <span
                    v-if="selectedSong && selectedSong.id === song.id"
                    class="lt-chip is-accent"
                    >已选</span
                  >
                </button>

                <button
                  v-if="searchMore"
                  class="lt-btn lt-btn--sm lt-picker__more"
                  :disabled="songSearching"
                  @click="loadMoreSearch"
                >
                  {{ songSearching ? '加载中…' : '加载更多结果' }}
                </button>

                <div
                  v-if="!songSearching && !songResults.length"
                  class="lt-empty"
                >
                  <div class="lt-empty__art">
                    <i
                      class="lt-icon fa-solid fa-magnifying-glass"
                      aria-hidden="true"
                    ></i>
                  </div>
                  <div class="lt-empty__title">粘贴链接或输入关键词</div>
                  <div>也可以切到「我的歌单」直接挑歌</div>
                </div>
              </template>

              <template v-else>
                <div v-if="activePlaylist" class="lt-picker__plhead">
                  <button
                    class="lt-icon-btn lt-icon-btn--sm"
                    title="返回歌单列表"
                    @click="closePlaylist()"
                  >
                    <i class="lt-icon fa-solid fa-arrow-left" aria-hidden="true"></i>
                  </button>
                  <div class="lt-picker__plhead-text">
                    <strong>{{ activePlaylist.name }}</strong>
                    <small>
                      {{ activePlaylistTracks.length }} /
                      {{ activePlaylist.trackCount || '?' }} 首
                    </small>
                  </div>
                  <button
                    class="lt-icon-btn lt-icon-btn--sm"
                    title="重新读取"
                    :disabled="activePlaylistLoading"
                    @click="loadPlaylistTracks(true)"
                  >
                    <i
                      class="lt-icon fa-solid fa-rotate-right"
                      :class="{ 'fa-spin': activePlaylistLoading }"
                      aria-hidden="true"
                    ></i>
                  </button>
                </div>

                <div v-else class="lt-picker__plhead">
                  <div class="lt-picker__plhead-text">
                    <strong>我的歌单</strong>
                    <small>创建与收藏的歌单</small>
                  </div>
                  <button
                    class="lt-icon-btn lt-icon-btn--sm"
                    title="刷新歌单"
                    :disabled="myPlaylistsLoading"
                    @click="loadMyPlaylists(true)"
                  >
                    <i
                      class="lt-icon fa-solid fa-rotate-right"
                      :class="{ 'fa-spin': myPlaylistsLoading }"
                      aria-hidden="true"
                    ></i>
                  </button>
                </div>

                <template v-if="activePlaylist">
                  <div v-if="activePlaylistLoading && !activePlaylistTracks.length" class="lt-picker__hint">
                    <i class="lt-icon fa-solid fa-spinner fa-spin" aria-hidden="true"></i>
                    正在读取歌单歌曲…
                  </div>
                  <div v-else-if="activePlaylistError" class="lt-picker__hint is-error">
                    {{ activePlaylistError }}
                    <button class="lt-btn lt-btn--sm" @click="loadPlaylistTracks(true)">重试</button>
                  </div>

                  <button
                    v-for="song in activePlaylistTracks"
                    :key="'pl-' + song.id"
                    class="lt-invite__row"
                    :class="{ 'is-on': selectedSong && selectedSong.id === song.id }"
                    @click="selectSong(song)"
                  >
                    <img
                      v-if="song.cover"
                      :src="img(song.cover, 96)"
                      class="lt-track__cover"
                      alt=""
                    />
                    <span class="lt-invite__text">
                      <span class="lt-invite__name">{{ song.name }}</span>
                      <span class="lt-invite__sub">{{ song.artist }}</span>
                    </span>
                    <span
                      v-if="selectedSong && selectedSong.id === song.id"
                      class="lt-chip is-accent"
                      >已选</span
                    >
                  </button>

                  <button
                    v-if="activePlaylistMore"
                    class="lt-btn lt-btn--sm lt-picker__more"
                    :disabled="activePlaylistLoading"
                    @click="loadMorePlaylistTracks"
                  >
                    {{ activePlaylistLoading ? '加载中…' : '加载更多歌曲' }}
                  </button>

                  <div
                    v-if="!activePlaylistLoading && !activePlaylistError && !activePlaylistTracks.length"
                    class="lt-empty"
                  >
                    <div class="lt-empty__art">
                      <i class="lt-icon fa-solid fa-music" aria-hidden="true"></i>
                    </div>
                    <div class="lt-empty__title">这个歌单还没有歌曲</div>
                  </div>
                </template>

                <template v-else>
                  <div v-if="myPlaylistsLoading && !myPlaylists.length" class="lt-picker__hint">
                    <i class="lt-icon fa-solid fa-spinner fa-spin" aria-hidden="true"></i>
                    正在读取歌单…
                  </div>
                  <div v-else-if="myPlaylistsError" class="lt-picker__hint is-error">
                    {{ myPlaylistsError }}
                    <button class="lt-btn lt-btn--sm" @click="loadMyPlaylists(true)">重试</button>
                  </div>

                  <button
                    v-for="playlist in myPlaylists"
                    :key="'plist-' + playlist.id"
                    class="lt-invite__row"
                    @click="openPlaylist(playlist)"
                  >
                    <img
                      v-if="playlist.cover"
                      :src="img(playlist.cover, 96)"
                      class="lt-track__cover"
                      alt=""
                    />
                    <span class="lt-invite__text">
                      <span class="lt-invite__name">{{ playlist.name }}</span>
                      <span class="lt-invite__sub">
                        {{ playlist.trackCount }} 首 · {{ playlist.subscribed ? '我收藏的' : '我创建的' }}
                      </span>
                    </span>
                    <i class="lt-icon fa-solid fa-chevron-right" aria-hidden="true"></i>
                  </button>

                  <div
                    v-if="!myPlaylistsLoading && !myPlaylistsError && !myPlaylists.length"
                    class="lt-empty"
                  >
                    <div class="lt-empty__art">
                      <i class="lt-icon fa-solid fa-list-ul" aria-hidden="true"></i>
                    </div>
                    <div class="lt-empty__title">还没有歌单</div>
                    <div>登录后会自动读取创建与收藏的歌单</div>
                  </div>
                </template>
              </template>
            </div>

            <div v-if="selectedSong" class="lt-picker__foot">
              <div class="lt-picked">
                <img
                  v-if="selectedSong.cover"
                  :src="img(selectedSong.cover, 128)"
                  alt=""
                />
                <div class="lt-picked__text">
                  <div class="lt-picked__name">{{ selectedSong.name }}</div>
                  <div class="lt-picked__artist">{{ selectedSong.artist }}</div>
                </div>
              </div>

              <div class="lt-preview">
                <button
                  class="lt-preview__play"
                  :aria-label="preview.playing ? '暂停试听' : '播放试听'"
                  @click="togglePreview"
                >
                  <i
                    class="lt-icon"
                    :class="
                      preview.loading
                        ? 'fa-solid fa-spinner fa-spin'
                        : preview.playing
                          ? 'fa-solid fa-pause'
                          : 'fa-solid fa-play'
                    "
                    aria-hidden="true"
                  ></i>
                </button>
                <div class="lt-preview__body">
                  <input
                    class="lt-range"
                    type="range"
                    min="0"
                    :max="preview.duration || selectedSong.duration / 1000 || 1"
                    step="0.1"
                    :value="preview.current"
                    :style="{ '--fill': previewPercent() + '%' }"
                    aria-label="试听进度"
                    @input="onPreviewSeek"
                  />
                  <div class="lt-preview__meta">
                    <span>
                      {{ formatAudioTime(preview.current) }} /
                      {{ formatAudioTime(preview.duration) }}
                    </span>
                    <span v-if="preview.loading" class="lt-preview__state"
                      >正在获取试听…</span
                    >
                    <span
                      v-else-if="preview.error"
                      class="lt-preview__state is-error"
                      >{{ preview.error }}</span
                    >
                    <span v-else-if="preview.trial" class="lt-chip is-warn"
                      >试听片段</span
                    >
                    <span v-else class="lt-chip is-ok">可拖动进度</span>
                  </div>
                </div>
              </div>
            </div>

          </div>

          <div class="lt-modal__foot">
            <button class="lt-btn lt-btn--ghost" @click="closeSongDialog">
              取消
            </button>
            <button
              v-if="songDialogMode === 'add'"
              class="lt-btn lt-btn--primary"
              :disabled="!selectedSong || !roomInfo.permission.addSong || cooldownLeft > 0"
              @click="addSelectedSong"
            >
              {{ cooldownLeft > 0 ? '冷却中 剩 ' + cooldownLeft + 's' : '添加到队列' }}
            </button>
            <button
              v-else
              class="lt-btn lt-btn--primary"
              :disabled="!selectedSong"
              @click="closeSongDialog"
            >
              使用这首歌
            </button>
          </div>
        </div>
      </div>
</template>
