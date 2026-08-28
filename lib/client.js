// dsh-uisketch client half — 浏览器插件包（dsh.client 双面包）：
// 侧栏底部开关 + 全屏 iframe 画板浮层。以 __ModuleLoader__ 包格式随
// /plugins/dsh-uisketch/client.js 加载，与 shell 内核共享 react 种子。
window.__ModuleLoader__.load({
  id: 'dsh-uisketch',
  factory: (require) => {
    'use strict'
    var module = { exports: {} }
    var exports = module.exports

    var React = require('react')

    var store = {
      open: false,
      listeners: new Set(),
      setOpen(value) {
        store.open = value
        store.listeners.forEach(function (fn) { fn(value) })
      },
      subscribe(fn) {
        store.listeners.add(fn)
        return function () { store.listeners.delete(fn) }
      },
    }

    function useOpen() {
      var state = React.useState(store.open)
      React.useEffect(function () { return store.subscribe(state[1]) }, [])
      return state[0]
    }

    var toggle = function () { store.setOpen(!store.open) }

    var overlayStyle = {
      position: 'fixed', inset: 0, zIndex: 99999,
      display: 'flex', flexDirection: 'column',
      background: '#1e1e24', pointerEvents: 'auto',
      fontFamily: 'system-ui, sans-serif',
    }
    var barStyle = {
      display: 'flex', alignItems: 'center', gap: 12,
      padding: '0 16px', height: 44, flex: 'none',
      background: '#26262e', color: '#e8e8f0',
      borderBottom: '1px solid #3a3a44', fontSize: 14,
    }
    var hintStyle = { fontSize: 12, color: '#9a9aa8' }
    var btnStyle = {
      border: '1px solid #4a4a58', background: '#33333d', color: '#e8e8f0',
      borderRadius: 6, padding: '4px 10px', fontSize: 12,
      cursor: 'pointer', whiteSpace: 'nowrap',
    }
    var frameStyle = { flex: 1, width: '100%', border: 0, background: '#fff' }

    function Overlay() {
      var open = useOpen()
      if (!open) return null
      return React.createElement('div', { style: overlayStyle },
        React.createElement('div', { style: barStyle },
          React.createElement('strong', null, 'UI Sketch to AI'),
          React.createElement('span', { style: hintStyle }, '画板编辑器（iframe）'),
          React.createElement('button', { style: Object.assign({ marginLeft: 'auto' }, btnStyle), onClick: toggle }, '✕ 关闭'),
        ),
        React.createElement('iframe', {
          src: '/ui-sketch-to-ai/',
          style: frameStyle,
          title: 'UI Sketch to AI 画板编辑器',
        }),
      )
    }

    exports.inject = ['slots']
    exports.apply = function (ctx) {
      ctx.slots.inject('sidebar.footer.action', function () {
        return ctx.slots.register(
          { name: 'sidebar.footer.action', id: 'dsh-uisketch', order: 30, label: 'UI 画板' },
          function (props) {
            var open = useOpen()
            var label = props.wide ? (open ? '关闭画板' : 'UI 画板') : '📐'
            return React.createElement('button', {
              style: btnStyle,
              onClick: toggle,
              title: '打开 / 关闭 UI Sketch to AI 画板编辑器',
            }, label)
          },
        )
      })

      ctx.slots.inject('shell.overlay', function () {
        return ctx.slots.register(
          { name: 'shell.overlay', id: 'dsh-uisketch', order: 10, label: 'UI Sketch to AI' },
          Overlay,
        )
      })
    }

    return module.exports
  },
})
