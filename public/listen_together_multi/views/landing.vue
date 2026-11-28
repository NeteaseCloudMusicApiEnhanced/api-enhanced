<template>
  <div class="lt-overlay" @click.self="dismissLanding">
    <div class="lt-modal" role="dialog" aria-modal="true" aria-label="加入房间">
      <div class="lt-modal__head">
        <div class="lt-modal__title">邀请你一起听</div>
        <button class="lt-close" aria-label="关闭" @click="dismissLanding">
          <i class="lt-icon fa-solid fa-xmark" aria-hidden="true"></i>
        </button>
      </div>
      <div class="lt-modal__body">
        <div class="lt-landing__eyebrow">
          <span class="lt-landing__brand">一起听 · Demo</span>
          <span v-if="landingInfo.fromDemo" class="lt-chip is-ok"
            >来自演示链接</span
          >
        </div>
        <p class="lt-landing__lead">
          {{ landingInfo.inviterName || '好友' }}
          正在房间里等你，登录后即可一起听。
        </p>
        <div class="lt-picked">
          <img
            v-if="landingInfo.inviterAvatar"
            :src="img(landingInfo.inviterAvatar, 96)"
            alt=""
          />
          <div class="lt-picked__text">
            <div class="lt-picked__name">
              {{ landingInfo.inviterName || '好友' }} 邀请你加入
            </div>
            <div class="lt-picked__artist">
              {{ landingInfo.roomTypeLabel || '一起听房间' }}
            </div>
          </div>
        </div>

        <div v-if="landingInfo.songName" class="lt-picked">
          <img
            v-if="landingInfo.songCover"
            :src="img(landingInfo.songCover, 128)"
            alt=""
          />
          <div class="lt-picked__text">
            <div class="lt-picked__name">{{ landingInfo.songName }}</div>
            <div class="lt-picked__artist">
              {{ landingInfo.songArtist }}
            </div>
          </div>
        </div>

        <div
          v-if="
            landingInfo.roomStatus && landingInfo.roomStatus !== 'AVAILABLE'
          "
          class="lt-picker__hint is-error"
        >
          房间已结束或不可加入
        </div>

        <div class="lt-roominfo__row">
          <span class="lt-roominfo__label">房间</span>
          <span class="lt-roominfo__value">{{ landingInfo.roomId }}</span>
          <span class="lt-roominfo__label">成员</span>
          <span class="lt-roominfo__value">{{ landingInfo.members }} 人</span>
        </div>

        <div v-if="landingInfo.memberList.length" class="lt-invite">
          <div
            v-for="(m, mi) in landingInfo.memberList.slice(0, 6)"
            :key="'lm-' + mi"
            class="lt-invite__row"
            style="cursor: default"
          >
            <img
              v-if="m.avatar"
              :src="img(m.avatar, 96)"
              class="lt-avatar lt-avatar--sm"
              alt=""
            />
            <span v-else class="lt-avatar lt-avatar--sm lt-avatar-fallback">{{
              initialOf(m.nickname)
            }}</span>
            <span class="lt-invite__text"
              ><span class="lt-invite__name">{{ m.nickname }}</span></span
            >
          </div>
        </div>
        <div v-if="landingOfficialUrl" class="lt-roominfo__actions">
          <a
            class="lt-btn lt-btn--soft lt-btn--sm"
            :href="landingOfficialUrl"
            target="_blank"
            rel="noopener"
          >
            在网易云 App 打开官方房间
          </a>
        </div>
      </div>
      <div class="lt-modal__foot">
        <button class="lt-btn lt-btn--ghost" @click="dismissLanding">
          取消
        </button>
        <button
          class="lt-btn lt-btn--primary"
          :disabled="
            landingInfo.roomStatus && landingInfo.roomStatus !== 'AVAILABLE'
          "
          @click="joinLandingRoom"
        >
          {{ account.login ? '加入房间' : '登录后加入' }}
        </button>
      </div>
    </div>
  </div>
</template>
