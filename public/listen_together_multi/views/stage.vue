<template>
      <div class="lt-player">
        <div class="lt-player__art" :class="{ 'is-playing': audioPlaying }">
          <img
            v-if="playingInfo.cover"
            :src="img(playingInfo.cover, 640)"
            class="lt-player__cover"
            :class="{ 'is-paused': !audioPlaying }"
            alt=""
          />
          <div v-else class="lt-player__cover lt-skeleton"></div>
          <div v-if="audioPlaying" class="lt-eq" aria-hidden="true">
            <i></i><i></i><i></i><i></i>
          </div>
        </div>

        <div class="lt-player__body">
          <div class="lt-player__kicker">
            <span class="lt-live"><i></i>正在一起听</span>
            <span class="lt-chip" :class="'is-' + currentSongSource.type"
              >{{ currentSongSource.label }}</span
            >
            <span v-if="cooldownLeft > 0" class="lt-chip is-warn"
              >加歌冷却 {{ cooldownLeft }}s</span
            >
            <span v-else class="lt-chip is-ok">可加歌</span>
          </div>

          <h2 class="lt-player__title" :title="songName">
            <template v-if="!songNameLong">{{ songName }}</template>
            <span v-else class="lt-marquee">
              <span class="lt-marquee__inner"
                ><span>{{ songName }}</span
                ><span aria-hidden="true">{{ songName }}</span></span
              >
            </span>
          </h2>

          <div class="lt-player__artist">
            <template v-if="!songArtistLong">{{ songArtist }}</template>
            <span v-else class="lt-marquee">
              <span class="lt-marquee__inner"
                ><span>{{ songArtist }}</span
                ><span aria-hidden="true">{{ songArtist }}</span></span
              >
            </span>
          </div>

          <div class="lt-player__progress">
            <input
              type="range"
              class="lt-range"
              min="0"
              :max="progressMax"
              step="0.1"
              :value="audioCurrentTime"
              :style="{ '--fill': progressPercent + '%' }"
              aria-label="播放进度"
              @input="onSeek"
              @change="onSeek"
            />
            <div class="lt-player__times">
              <span>{{ formatAudioTime(audioCurrentTime) }}</span>
              <span class="lt-player__duration"
                >SongID {{ playingInfo.songId || '—' }}</span
              >
              <span>{{ formatAudioTime(progressMax) }}</span>
            </div>
          </div>
        </div>

        <div class="lt-player__controls">
          <button
            class="lt-play"
            :class="{ 'is-paused': !audioPlaying }"
            :aria-label="audioPlaying ? '暂停' : '播放'"
            @click="togglePlay"
          >
            <i
              class="lt-icon"
              :class="audioPlaying ? 'fa-solid fa-pause' : 'fa-solid fa-play'"
              aria-hidden="true"
            ></i>
          </button>

          <button
            class="lt-stat"
            :class="{ 'is-on': playingInfo.uped }"
            :disabled="!roomInfo.permission.topSong"
            title="UP 顶歌"
            @click="operateSong(2, playingInfo.songId, playingInfo.bizId)"
          >
            <i class="lt-icon fa-solid fa-arrow-up" aria-hidden="true"></i>
            <span class="lt-stat__count">{{ playingInfo.upCnt || 0 }}</span>
          </button>

          <button class="lt-stat" title="一起听点赞" @click="likeCurrentSong">
            <i class="lt-icon fa-solid fa-thumbs-up" aria-hidden="true"></i>
            <span class="lt-stat__count">{{ playingInfo.zanCnt || 0 }}</span>
          </button>

          <button
            class="lt-stat"
            :class="{ 'is-on': likedMap[String(playingInfo.songId)] }"
            :aria-pressed="!!likedMap[String(playingInfo.songId)]"
            title="喜欢这首歌（长按收藏到歌单）"
            @pointerdown="startLikeLongPress"
            @pointerup="endLikeLongPress"
            @pointerleave="cancelLikeLongPress"
            @pointercancel="cancelLikeLongPress"
            @contextmenu="openCollectMenu"
            @click="onLikeClick"
          >
            <i
              class="lt-icon"
              :class="likedMap[String(playingInfo.songId)] ? 'fa-solid fa-heart' : 'fa-regular fa-heart'"
              aria-hidden="true"
            ></i>
          </button>

          <button
            class="lt-stat"
            :disabled="!roomInfo.permission.switchSong"
            title="请求下一首"
            @click="nextSong"
          >
            <i class="lt-icon fa-solid fa-forward-step" aria-hidden="true"></i>
            <span class="lt-stat__label">下一首</span>
          </button>
        </div>

        <div class="lt-player__tools">
          <div class="lt-volume">
            <button
              class="lt-icon-btn"
              :title="audioVolume > 0 ? '静音' : '取消静音'"
              @click="toggleMute"
            >
              <i
                class="lt-icon"
                :class="audioVolume > 0 ? 'fa-solid fa-volume-high' : 'fa-solid fa-volume-xmark'"
                aria-hidden="true"
              ></i>
            </button>
            <div class="lt-volume__track">
              <input
                class="lt-range"
                type="range"
                min="0"
                max="1"
                step="0.01"
                :value="audioVolume"
                :style="{ '--fill': Math.round(audioVolume * 100) + '%' }"
                aria-label="音量"
                @input="onVolumeInput"
                @wheel.prevent="onVolumeWheel"
              />
            </div>
            <span class="lt-volume__pct"
              >{{ Math.round(audioVolume * 100) }}%</span
            >
          </div>

          <div class="lt-quality">
            <button
              class="lt-quality__btn"
              :class="{ 'is-open': qualityMenuOpen }"
              :aria-expanded="qualityMenuOpen"
              aria-haspopup="listbox"
              title="音质"
              @click="qualityMenuOpen = !qualityMenuOpen"
            >
              <i
                class="lt-icon lt-icon--sm fa-solid fa-sliders"
                aria-hidden="true"
              ></i>
              <span>{{ levelLabel(audioLevel) }}</span>
              <i
                class="lt-icon lt-icon--sm fa-solid fa-chevron-down"
                aria-hidden="true"
              ></i>
            </button>
            <div v-if="qualityMenuOpen" class="lt-menu lt-quality__menu" role="listbox">
              <button
                v-for="l in audioLevels"
                :key="l.key"
                class="lt-menu__item"
                :class="{ 'is-active': l.key === audioLevel }"
                role="option"
                :aria-selected="l.key === audioLevel"
                @click="onQualitySelect(l.key)"
              >
                <span>{{ l.label }}</span>
                <i
                  v-if="l.key === audioLevel"
                  class="lt-icon fa-solid fa-check"
                  aria-hidden="true"
                ></i>
              </button>
            </div>
          </div>

          <div class="lt-player__tools-spacer"></div>

          <button
            class="lt-icon-btn"
            :class="{ 'is-active': lyricsOpen }"
            title="歌词（L）"
            @click="toggleLyrics"
          >
            <i class="lt-icon fa-solid fa-align-left" aria-hidden="true"></i>
          </button>
          <button class="lt-icon-btn" title="沉浸模式" @click="toggleImmersive">
            <i class="lt-icon fa-solid fa-expand" aria-hidden="true"></i>
          </button>
        </div>

        <p
          v-if="playingInfo.actualLevel && playingInfo.actualLevel !== audioLevel"
          class="lt-player__note"
        >
          当前实际音质 {{ levelLabel(playingInfo.actualLevel) }}（已自动降级）
        </p>
      </div>

      <section v-if="lyricsOpen" class="lt-lyrics">
        <div class="lt-lyrics__head">
          <div class="lt-card__title">
            歌词 <small>{{ lyrics.title || '' }}</small>
          </div>
          <div class="lt-colhead__actions">
            <button
              class="lt-btn lt-btn--sm lt-btn--ghost"
              @click="lyricsFollow = true; scrollLyricsToActive(true)"
            >
              回到当前
            </button>
            <button
              class="lt-icon-btn"
              title="收起歌词"
              @click="lyricsOpen = false"
            >
              <i class="lt-icon fa-solid fa-xmark" aria-hidden="true"></i>
            </button>
          </div>
        </div>
        <div
          ref="lyricsBox"
          class="lt-lyrics__body"
          @scroll.passive="onLyricsScroll"
        >
          <div v-if="lyrics.loading" class="lt-lyrics__empty">
            正在加载歌词…
          </div>
          <div
            v-else-if="lyrics.error || !lyrics.lines.length"
            class="lt-lyrics__empty"
          >
            {{ lyrics.error || '这首歌还没有歌词' }}
          </div>
          <div v-else class="lt-lyrics__list" ref="lyricsList">
            <div
              v-for="(line, li) in lyrics.lines"
              :key="'lyric-' + li"
              class="lt-lyrics__line"
              :class="{ 'is-active': li === lyricsActiveIndex }"
            >
              <span>{{ line.text || '··' }}</span>
              <span v-if="line.translation" class="lt-lyrics__trans"
                >{{ line.translation }}</span
              >
            </div>
          </div>
        </div>
      </section>

      <section class="lt-roominfo">
        <div class="lt-roominfo__row">
          <span class="lt-roominfo__label">房间</span>
          <span class="lt-roominfo__value" :title="roomInfo.roomId">{{ roomInfo.roomId }}</span>
          <button
            class="lt-btn lt-btn--sm lt-btn--ghost"
            @click="copyText(roomInfo.roomId, '房间 ID')"
          >
            复制
          </button>
          <span class="lt-roominfo__label">{{ memberCount }} 人</span>
          <span class="lt-roominfo__spacer"></span>
          <button
            class="lt-icon-btn lt-icon-btn--sm"
            title="分享房间"
            @click="shareOpen = true"
          >
            <i class="lt-icon fa-solid fa-share-nodes" aria-hidden="true"></i>
          </button>
          <button
            class="lt-icon-btn lt-icon-btn--sm"
            title="刷新房间状态"
            :disabled="refreshing"
            @click="refreshRoom()"
          >
            <i
              class="lt-icon fa-solid fa-rotate-right"
              :class="{ 'fa-spin': refreshing }"
              aria-hidden="true"
            ></i>
          </button>
        </div>
        <div class="lt-roominfo__row">
          <span class="lt-chip" :class="roomInfo.permission.addSong ? 'is-ok' : 'is-warn'"
            >加歌{{ roomInfo.permission.addSong ? '✓' : '✗' }}</span
          >
          <span
            class="lt-chip"
            :class="roomInfo.permission.switchSong ? 'is-ok' : 'is-warn'"
            >切歌{{ roomInfo.permission.switchSong ? '✓' : '✗' }}</span
          >
          <span
            class="lt-chip"
            :class="roomInfo.permission.topSong ? 'is-ok' : 'is-warn'"
            >顶歌{{ roomInfo.permission.topSong ? '✓' : '✗' }}</span
          >
          <button
            class="lt-btn lt-btn--sm lt-btn--ghost"
            :disabled="!currentSongUrl"
            @click="copyText(currentSongUrl, '歌曲链接')"
          >
            复制歌曲链接
          </button>
          <span
            v-for="(t, ti) in roomInfo.roomTags"
            :key="'roomtag-' + ti"
            class="lt-chip"
            >{{ t }}</span
          >
          <span v-if="roomInfo.hintText" class="lt-roominfo__note-inline">{{
            roomInfo.hintText
          }}</span>
        </div>
      </section>
</template>
