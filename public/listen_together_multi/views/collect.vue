<template>
      <div class="lt-overlay" @click.self="closeCollectSheet">
        <div class="lt-modal" role="dialog" aria-modal="true" aria-label="收藏到歌单">
          <div class="lt-modal__head">
            <div>
              <div class="lt-modal__title">收藏到歌单</div>
              <div class="lt-hint">选择我创建或收藏的歌单</div>
            </div>
            <button class="lt-close" aria-label="关闭" @click="closeCollectSheet">
              <i class="lt-icon fa-solid fa-xmark" aria-hidden="true"></i>
            </button>
          </div>

          <div class="lt-modal__body">
            <div v-if="collectSong" class="lt-picked">
              <img
                v-if="collectSong.cover"
                :src="img(collectSong.cover, 128)"
                alt=""
              />
              <div class="lt-picked__text">
                <div class="lt-picked__name">{{ collectSong.name }}</div>
                <div class="lt-picked__artist">{{ collectSong.artist }}</div>
              </div>
              <span class="lt-chip is-accent">当前歌曲</span>
            </div>

            <div v-if="collectError" class="lt-picker__hint is-error">
              {{ collectError }}
            </div>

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
              :key="'collect-' + playlist.id"
              class="lt-invite__row"
              :disabled="collectLoading"
              @click="addSongToPlaylist(collectSong, playlist)"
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
                  {{ playlist.trackCount }} 首 ·
                  {{ playlist.subscribed ? '我收藏的' : '我创建的' }}
                </span>
              </span>
              <i
                class="lt-icon fa-solid"
                :class="collectLoading ? 'fa-spinner fa-spin' : 'fa-plus'"
                aria-hidden="true"
              ></i>
            </button>

            <div
              v-if="!myPlaylistsLoading && !myPlaylistsError && !myPlaylists.length"
              class="lt-empty"
            >
              <div class="lt-empty__art">
                <i class="lt-icon fa-solid fa-list-ul" aria-hidden="true"></i>
              </div>
              <div class="lt-empty__title">还没有歌单</div>
            </div>
          </div>

          <div class="lt-modal__foot">
            <button class="lt-btn lt-btn--ghost" @click="closeCollectSheet">关闭</button>
          </div>
        </div>
      </div>
</template>
