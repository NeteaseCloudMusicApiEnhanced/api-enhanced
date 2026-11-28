<template>
      <div class="lt-emoji">
        <div class="lt-emoji__tabs">
          <button
            class="lt-emoji__tab"
            :class="{ 'is-active': emojiTab === 'pack' }"
            @click="setEmojiTab('pack')"
          >
            表情包
          </button>
          <button
            class="lt-emoji__tab"
            :class="{ 'is-active': emojiTab === 'unicode' }"
            @click="setEmojiTab('unicode')"
          >
            表情
          </button>
          <button
            class="lt-emoji__tab"
            :class="{ 'is-active': emojiTab === 'kaomoji' }"
            @click="setEmojiTab('kaomoji')"
          >
            颜文字
          </button>
        </div>

        <template v-if="emojiTab === 'pack'">
          <div class="lt-emoji__grid" @scroll="onEmojiScroll">
            <div
              v-for="emoji in myStickers"
              :key="'pack-' + emoji.emojiImgUrl"
              class="lt-emoji__cell"
            >
              <button
                type="button"
                :title="emoji.emojiName"
                :disabled="chatSending"
                @click="sendSticker(emoji)"
              >
                <img :src="mediaUrl(emoji.emojiImgUrl)" :alt="emoji.emojiName" />
              </button>
              <button
                v-if="canDeleteSticker(emoji)"
                type="button"
                class="lt-emoji__remove"
                title="删除这个表情"
                @click.stop="requestRemoveSticker(emoji)"
              >
                ×
              </button>
            </div>
            <div
              v-for="n in (cloudLoading ? 8 : 0)"
              :key="'emoji-sk-' + n"
              class="lt-emoji__cell"
            >
              <div
                class="lt-skeleton"
                style="width: 80%; height: 80%; border-radius: 8px"
              ></div>
            </div>
          </div>
          <div class="lt-emoji__foot">
            <span
              >{{ cloudError || (cloudGroups.length ? cloudGroups[0].name : '网易云自定义表情') }}</span
            >
            <button
              class="lt-btn lt-btn--sm"
              :disabled="cloudLoading"
              @click="refreshCloudStickers"
            >
              {{ cloudLoading ? '读取中' : '刷新' }}
            </button>
          </div>
          <button
            v-if="cloudMore"
            class="lt-btn lt-btn--sm"
            :disabled="cloudLoading"
            @click="loadMoreCloud"
          >
            加载更多
          </button>
          <div class="lt-emoji__url">
            <input
              v-model="emojiUrlInput"
              class="lt-input"
              type="text"
              placeholder="粘贴表情图片 URL"
              @keyup.enter="addStickerUrl"
            />
            <button class="lt-btn lt-btn--sm" @click="addStickerUrl">
              存到本地
            </button>
          </div>
        </template>

        <div v-else-if="emojiTab === 'unicode'" class="lt-emoji__grid">
          <button
            v-for="char in unicodeEmojis"
            :key="'u-' + char"
            class="lt-emoji__cell is-char"
            :disabled="chatSending"
            @click="insertEmojiText(char)"
          >
            {{ char }}
          </button>
        </div>

        <div v-else class="lt-emoji__grid">
          <button
            v-for="face in kaomojiList"
            :key="'k-' + face"
            class="lt-emoji__cell is-kaomoji"
            :disabled="chatSending"
            @click="insertEmojiText(face)"
          >
            {{ face }}
          </button>
        </div>
      </div>
</template>
