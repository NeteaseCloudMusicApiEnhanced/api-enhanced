/**
 * 一个刻意保持简陋的有限状态机。
 *
 * 设计目标只有两个：
 * 1. 状态、事件、守卫、动作集中写在一张表里，方便对照接口流程；
 * 2. 状态直接写回 petite-vue 的 reactive store，界面不需要额外订阅。
 *
 * states 结构：
 *   {
 *     idle: {
 *       title: '空闲',
 *       hint: '...',
 *       entry: ['startSomething'],       // 进入状态时执行
 *       exit: ['stopSomething'],         // 离开状态时执行
 *       on: {
 *         START: {
 *           target: 'running',
 *           label: '开始',               // 状态面板按钮文案
 *           guard: (ctx) => !!ctx.ready, // 返回 false 时不转移
 *           actions: ['requestStart'],   // 转移时执行
 *         },
 *       },
 *     },
 *   }
 *
 * actions / entry / exit 可以是函数，也可以是 config.actions 里的名字。
 * 动作是“发射后不管”的：异步动作自己通过 ctx.send(...) 回报结果。
 */
;(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory()
  } else {
    root.LTFSM = root.LTFSM || {}
    root.LTFSM.fsm = factory()
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict'

  function normalize(transition) {
    if (typeof transition === 'string') return { target: transition }
    return Object.assign({}, transition || {})
  }

  function createMachine(config) {
    const context = config.context
    const states = config.states || {}
    const actions = config.actions || {}
    const initial = config.initial
    let sequence = 0

    context.phase = initial

    function stateAt(name) {
      return states[name || context.phase] || {}
    }

    function transitionFor(type) {
      const handler = (stateAt().on || {})[type]
      if (!handler) return null
      const transition = normalize(handler)
      if (transition.target === undefined) transition.target = context.phase
      return transition
    }

    function run(handlers, event) {
      const list = Array.isArray(handlers)
        ? handlers
        : handlers
          ? [handlers]
          : []
      list.forEach(function (handler) {
        const fn =
          typeof handler === 'function' ? handler : actions[String(handler)]
        if (!fn) {
          if (config.onError) {
            config.onError(new Error('未定义的动作: ' + handler), event)
          }
          return
        }
        try {
          const result = fn(context, event)
          if (result && typeof result.catch === 'function') {
            result.catch(function (error) {
              if (config.onError) config.onError(error, event)
            })
          }
        } catch (error) {
          if (config.onError) config.onError(error, event)
        }
      })
    }

    function can(type, payload) {
      const transition = transitionFor(type)
      if (!transition) return false
      return !transition.guard || !!transition.guard(context, payload)
    }

    function events() {
      const on = stateAt().on || {}
      return Object.keys(on)
        .filter(function (type) {
          return !normalize(on[type]).hidden
        })
        .map(function (type) {
          const transition = normalize(on[type])
          return {
            type: type,
            label: transition.label || type,
            target: transition.target || context.phase,
            enabled: !transition.guard || !!transition.guard(context),
          }
        })
    }

    function send(type, payload) {
      const transition = transitionFor(type)
      const event = {
        type: type,
        payload: payload,
        at: Date.now(),
        seq: ++sequence,
      }

      if (!transition) {
        if (config.onIgnored) config.onIgnored(event)
        return false
      }
      if (transition.guard && !transition.guard(context, payload)) {
        if (config.onBlocked) config.onBlocked(event)
        return false
      }

      const from = context.phase
      const fromState = stateAt(from)
      const to = transition.target || from
      const internal = transition.internal === true || to === from

      if (!internal) run(fromState.exit, event)
      if (transition.assign) {
        const patch =
          typeof transition.assign === 'function'
            ? transition.assign(context, payload)
            : transition.assign
        if (patch && typeof patch === 'object') Object.assign(context, patch)
      }

      context.phase = to
      event.from = from
      event.to = to
      if (config.onTransition) config.onTransition(event)

      if (!internal) run(stateAt(to).entry, event)
      run(transition.actions, event)

      return true
    }

    return {
      send: send,
      can: can,
      events: events,
      get phase() {
        return context.phase
      },
    }
  }

  return { createMachine: createMachine }
})
