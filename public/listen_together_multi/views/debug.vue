<template>
      <div class="lt-overlay" @click.self="debugOpen = false">
        <div
          class="lt-modal lt-modal--wide"
          role="dialog"
          aria-modal="true"
          aria-label="调试面板"
        >
          <div class="lt-modal__head">
            <div class="lt-modal__title">调试与诊断</div>
            <button
              class="lt-close"
              aria-label="关闭"
              @click="debugOpen = false"
            >
              <i class="lt-icon fa-solid fa-xmark" aria-hidden="true"></i>
            </button>
          </div>
          <div class="lt-modal__body">
            <div class="lt-roominfo__row">
              <span
                class="lt-chip"
                :class="'is-' + (syncState === 'live' ? 'ok' : syncState === 'offline' ? 'warn' : 'info')"
                >同步 {{ syncLabel }}</span
              >
              <span class="lt-chip">SSE {{ sync.sse }}</span>
              <span class="lt-chip"
                >IM {{ imConnected ? '已连接' : imConnecting ? '连接中' : '未连接' }}</span
              >
              <span class="lt-chip"
                >音频 {{ playingInfo.actualLevel || '未加载' }}</span
              >
              <span
                class="lt-chip"
                :class="debugCapture ? 'is-ok' : ''"
                >调试日志 {{ debugCapture ? '开' : '关' }}</span
              >
            </div>
            <div class="lt-roominfo__row">
              <span class="lt-roominfo__label">Room</span>
              <span class="lt-roominfo__value"
                >{{ roomInfo.roomId || '—' }}</span
              >
              <span class="lt-roominfo__label">Chat</span>
              <span class="lt-roominfo__value"
                >{{ roomInfo.chatRoomId || '—' }}</span
              >
            </div>
            <div class="lt-roominfo__row">
              <span class="lt-roominfo__label">Song</span>
              <span class="lt-roominfo__value"
                >{{ playingInfo.songId || '—' }}</span
              >
              <span class="lt-roominfo__label">Biz</span>
              <span class="lt-roominfo__value"
                >{{ playingInfo.bizId || '—' }}</span
              >
              <span class="lt-roominfo__label">Version</span>
              <span class="lt-roominfo__value"
                >{{ playingInfo.version || '—' }}</span
              >
            </div>
            <div class="lt-roominfo__actions">
              <button class="lt-btn lt-btn--sm" @click="exportDiagnostics">
                导出诊断 JSON
              </button>
              <button class="lt-btn lt-btn--sm" @click="forceExitAndReset">
                强制重置本地状态
              </button>
              <button class="lt-btn lt-btn--sm" @click="clearLogs">
                清空日志
              </button>
              <button
                class="lt-btn lt-btn--sm"
                :class="{ 'lt-btn--primary': debugCapture }"
                @click="toggleDebugCapture"
              >
                调试日志：{{ debugCapture ? '开' : '关' }}
              </button>
            </div>
            <p class="lt-hint">
              调试日志默认关闭；开启后 HTTP 请求/响应与 IM 广播会进入工作日志，
              带 JSON 查看器，Cookie/token 等字段已脱敏。
            </p>

            <div class="lt-logbar lt-logbar--compact">
              <div class="lt-logbar__levels">
                <button
                  v-for="opt in logLevelOptions"
                  :key="'dbg-lvl-' + opt.key"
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
                <option
                  v-for="m in logModuleOptions"
                  :key="'dbg-mod-' + m"
                  :value="m"
                >
                  {{ m }}
                </option>
              </select>
            </div>
            <div
              id="debugLogList"
              class="lt-logs"
              style="
                max-height: 260px;
                border: 1px solid var(--lt-line);
                border-radius: var(--lt-r-sm);
                padding: 8px;
              "
            >
              <template
                v-for="(entry, li) in filteredLogEntries"
                :key="'dbg-' + li"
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
                <div
                  v-if="entry.payload && entry.payloadOpen"
                  class="lt-log__json"
                >
                  <lt-json-view :value="entry.payload"></lt-json-view>
                </div>
              </template>
              <div v-if="!filteredLogEntries.length" class="lt-empty">
                <div class="lt-empty__title">暂无匹配日志</div>
              </div>
            </div>
          </div>
        </div>
      </div>
</template>
