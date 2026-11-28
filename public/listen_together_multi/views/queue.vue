<template>
      <div class="lt-colhead">
        <div class="lt-colhead__title">
          播放队列
          <small
            >{{ queueTab === 'wait' ? playingInfo.nextSongs.length : playedSongs.length }}</small
          >
        </div>
        <div class="lt-colhead__actions">
          <button class="lt-icon-btn" title="刷新队列" @click="refreshQueue">
            <i class="lt-icon fa-solid fa-rotate-right" aria-hidden="true"></i>
          </button>
        </div>
      </div>

      <div class="lt-queue__tabs">
        <div class="lt-tabs">
          <button
            class="lt-tab"
            :class="{ 'is-active': queueTab === 'wait' }"
            @click="queueTab = 'wait'"
          >
            待播
            <span class="lt-tab__count"
              >{{ playingInfo.nextSongs.length }}</span
            >
          </button>
          <button
            class="lt-tab"
            :class="{ 'is-active': queueTab === 'played' }"
            @click="setQueueTab('played')"
          >
            已播 <span class="lt-tab__count">{{ playedSongs.length }}</span>
          </button>
        </div>
      </div>

      <div v-show="queueTab === 'wait'" class="lt-queue__list">
        <div
          v-for="(song, idx) in playingInfo.nextSongs"
          :key="'song-' + song.songId + '-' + song.bizId + '-' + idx"
          class="lt-track"
          :class="{ 'is-next': idx === 0 }"
        >
          <img
            v-if="song.cover"
            :src="img(song.cover, 96)"
            class="lt-track__cover"
            alt=""
          />
          <div v-else class="lt-track__cover lt-skeleton"></div>
          <div class="lt-track__main">
            <div class="lt-track__title" :title="song.name">
              {{ song.name }}
            </div>
            <div class="lt-track__sub" :title="song.artist">
              {{ song.artist }}
            </div>
            <div class="lt-track__meta">
              <span v-if="idx === 0" class="lt-chip is-accent">下一首</span>
              <span
                class="lt-chip"
                :class="song.isMine ? 'is-mine' : song.songRcmdUid ? '' : 'is-info'"
                >{{ songSource(song).label }}</span
              >
              <span
                v-if="upCntMap[String(song.bizId)] && upCntMap[String(song.bizId)].uped"
                class="lt-chip is-ok"
                >我顶过</span
              >
            </div>
          </div>
          <div class="lt-track__actions">
            <button
              class="lt-track__up"
              :class="{ 'is-on': upCntMap[String(song.bizId)] && upCntMap[String(song.bizId)].uped }"
              title="UP 顶歌"
              @click.stop="operateSong(2, song.songId, song.bizId)"
            >
              <i class="lt-icon fa-solid fa-arrow-up" aria-hidden="true"></i>{{ (upCntMap[String(song.bizId)] && upCntMap[String(song.bizId)].upCnt) || 0 }}
            </button>
            <button
              v-if="song.isMine"
              class="lt-icon-btn lt-track__del"
              title="删除我的推荐"
              @click.stop="operateSong(7, song.songId, song.bizId)"
            >
              <i
                class="lt-icon lt-icon--sm fa-solid fa-trash-can"
                aria-hidden="true"
              ></i>
            </button>
          </div>
        </div>

        <div v-if="!playingInfo.nextSongs.length" class="lt-empty">
          <div class="lt-empty__art">
            <i class="lt-icon fa-solid fa-list-ul" aria-hidden="true"></i>
          </div>
          <div class="lt-empty__title">还没有待播歌曲</div>
          <div>点右上角「添加歌曲」往里推一首</div>
        </div>
      </div>

      <div v-show="queueTab === 'played'" class="lt-queue__list">
        <div
          v-if="playedLoading && !playedSongs.length"
          class="lt-queue__list"
          style="padding: 8px 4px"
        >
          <div v-for="n in 4" :key="'played-sk-' + n" class="lt-track">
            <div class="lt-track__cover lt-skeleton"></div>
            <div class="lt-track__main">
              <div class="lt-skeleton" style="height: 12px; width: 70%"></div>
              <div
                class="lt-skeleton"
                style="height: 10px; width: 42%; margin-top: 5px"
              ></div>
            </div>
          </div>
        </div>

        <div
          v-for="(song, pi) in playedSongs"
          :key="'played-' + song.bizId + '-' + pi"
          class="lt-track"
        >
          <img
            v-if="song.cover"
            :src="img(song.cover, 96)"
            class="lt-track__cover"
            alt=""
          />
          <div v-else class="lt-track__cover lt-skeleton"></div>
          <div class="lt-track__main">
            <div class="lt-track__title" :title="song.name">
              {{ song.name }}
            </div>
            <div class="lt-track__sub">{{ song.artist }}</div>
            <div class="lt-track__meta">
              <span class="lt-chip" :class="song.isMine ? 'is-mine' : ''"
                >{{ songSource(song).label }}</span
              >
              <span v-if="song.playTime" class="lt-track__time"
                >{{ formatRelativeTime(song.playTime) }}</span
              >
            </div>
          </div>
        </div>

        <div v-if="playedMore" class="lt-empty" style="padding: 10px">
          <button
            class="lt-btn lt-btn--sm"
            :disabled="playedLoading"
            @click="loadMorePlayed"
          >
            {{ playedLoading ? '加载中…' : '加载更早的已播' }}
          </button>
        </div>

        <div v-if="!playedLoading && !playedSongs.length" class="lt-empty">
          <div class="lt-empty__art">
            <i class="lt-icon fa-solid fa-clock" aria-hidden="true"></i>
          </div>
          <div class="lt-empty__title">还没有已播记录</div>
          <div>房间播放过的歌会出现在这里</div>
        </div>
      </div>

      <div class="lt-queue__foot">
        <span
          >{{ queueTab === 'wait' ? '顺序由房间同步' : '来自官方已播记录' }}</span
        >
        <button class="lt-btn lt-btn--sm" @click="openSongDialog('add')">
          <i class="lt-icon lt-icon--sm fa-solid fa-plus" aria-hidden="true"></i
          >推歌
        </button>
      </div>
</template>
