<template>
      <div class="lt-login">
        <div class="lt-login__inner">
          <div class="lt-login__copy">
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
            <h1 class="lt-login__title">把耳机分他一半，<em>一起听</em>。</h1>
            <p class="lt-login__lead">
              多人一起听房间的网页控制台。扫码登录后即可创建房间、随机匹配、和朋友同步播放、排队推歌与聊天。
            </p>
            <ul class="lt-login__points">
              <li>
                <i
                  class="lt-icon lt-icon--sm fa-solid fa-music"
                  aria-hidden="true"
                ></i
                >实时同步播放
              </li>
              <li>
                <i
                  class="lt-icon lt-icon--sm fa-solid fa-list-ul"
                  aria-hidden="true"
                ></i
                >多人排队推歌
              </li>
              <li>
                <i
                  class="lt-icon lt-icon--sm fa-solid fa-comment-dots"
                  aria-hidden="true"
                ></i
                >表情与歌曲卡片
              </li>
            </ul>
          </div>

          <div class="lt-login__card">
            <div
              class="lt-qr"
              :class="{ 'is-masked': qr.status !== 'waiting' && qr.status !== 'scanned' }"
            >
              <img v-if="qr.img" :src="mediaUrl(qr.img)" alt="网易云音乐登录二维码" />
              <div
                v-else
                class="lt-skeleton"
                style="width: 100%; height: 100%"
              ></div>
              <div
                v-if="qr.status === 'expired' || qr.status === 'error'"
                class="lt-qr__overlay"
              >
                <strong
                  >{{ qr.status === 'expired' ? '二维码已过期' : '二维码加载失败' }}</strong
                >
                <button
                  class="lt-btn lt-btn--sm lt-btn--primary"
                  @click="startQrLogin"
                >
                  重新获取
                </button>
              </div>
            </div>

            <div class="lt-login__state" :class="'is-' + qrTone">
              <i></i><span>{{ qr.text }}</span>
            </div>

            <div class="lt-login__fallback">
              <button
                class="lt-btn lt-btn--soft lt-btn--block"
                @click="login(false)"
              >
                我已登录，刷新状态
              </button>
            </div>

            <div class="lt-login__links">
              <a href="/qrlogin.html" target="_blank" rel="noopener"
                >在新页面扫码</a
              >
              <span>·</span>
              <a href="/docs/" target="_blank" rel="noopener">接口文档</a>
            </div>
            <p class="lt-hint">
              登录态来自浏览器 Cookie，或服务端配置的 NETEASE_COOKIE。
            </p>
          </div>
        </div>
      </div>
</template>
