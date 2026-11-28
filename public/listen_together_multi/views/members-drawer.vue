<template>
      <div class="lt-overlay" @click.self="membersOpen = false">
        <div
          class="lt-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="在线成员"
        >
          <div class="lt-colhead">
            <div class="lt-colhead__title">
              在线成员 <small>{{ roomInfo.roomUsers.length }}</small>
            </div>
            <button
              class="lt-close"
              aria-label="关闭"
              @click="membersOpen = false"
            >
              <i class="lt-icon fa-solid fa-xmark" aria-hidden="true"></i>
            </button>
          </div>
          <lt-members flat></lt-members>
        </div>
      </div>
</template>
