// ==UserScript==
// @name         Selection → Google
// @name:zh-TW   選取文字 → Google 搜尋
// @namespace    https://github.com/GitBruced/userscripts
// @version      2.0.0
// @description  Select text to get a magnifier, then click it to search Google in a new tab.
// @description:zh-TW  選取文字後在選取右上方浮出放大鏡，點擊用 Google 搜尋；右鍵選單開啟或可編輯區不顯示。
// @author       Bruce Huang
// @homepageURL  https://github.com/GitBruced/userscripts/tree/main/scripts/selection-google
// @supportURL   https://github.com/GitBruced/userscripts/issues
// @updateURL    https://raw.githubusercontent.com/GitBruced/userscripts/main/scripts/selection-google/selection-google.user.js
// @downloadURL  https://raw.githubusercontent.com/GitBruced/userscripts/main/scripts/selection-google/selection-google.user.js
// @match        *://*/*
// @run-at       document-start
// @grant        GM_openInTab
// @noframes
// ==/UserScript==

/*
 * 為什麼需要 @grant：grant 為 none 時 Tampermonkey 會把腳本放進頁面主世界，
 * 而 Webapp 的 CSP 是 `script-src 'self' blob: <sha256…>`（沒有 'unsafe-inline'），
 * 主世界的程式碼會被擋掉。任何一個 grant（這裡用 GM_openInTab）都會強制走隔離世界，
 * 不受該頁 CSP 限制。
 */
(() => {
  const VERSION = '2.0.0'
  const MAX_QUERY = 512
  // 圖示貼在「選取範圍」右緣的斜上方；OFFSET_X 為負 = 往選取內側 4px。
  const OFFSET_X = -4
  const GAP_Y = 6
  // App 自己的選單容器（Radix）。任何一個開著，按鈕就讓位。
  const MENU_SELECTOR = [
    '[data-slot="dropdown-menu-content"]',
    '[data-slot="context-menu-content"]',
    '[data-slot="select-content"]',
    '[role="menu"][data-state="open"]'
  ].join(',')

  let btn = null
  let observer = null

  const menuOpen = () => Boolean(document.querySelector(MENU_SELECTOR))

  const editableFrom = node => {
    let el = node instanceof Element ? node : (node?.parentElement ?? null)
    if (el?.closest('input, textarea, select')) return true

    return Boolean(el?.closest('[contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"]'))
  }

  const selectedText = () => (window.getSelection()?.toString() ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_QUERY)

  const openSearch = query => {
    const url = 'https://www.google.com/search?q=' + encodeURIComponent(query)

    if (typeof GM_openInTab === 'function') GM_openInTab(url, { active: true, insert: true })
    else window.open(url, '_blank', 'noopener,noreferrer')
  }

  // Theme colours come from the app's own tokens (--dt-*), so the button follows
  // light/dark and any custom accent without a second code path.
  const mount = () => {
    if (btn?.isConnected) return btn
    if (!document.body) return null

    btn = document.createElement('button')
    btn.type = 'button'
    btn.textContent = '🔍'
    btn.title = '用 Google 搜尋選取文字'
    btn.setAttribute('aria-label', '用 Google 搜尋選取文字')
    btn.setAttribute('data-hermes-selection-google', '')
    btn.setAttribute('data-version', VERSION)
    Object.assign(btn.style, {
      position: 'fixed',
      left: '0',
      top: '0',
      zIndex: '2147483647',
      display: 'none',
      padding: '3px',
      borderRadius: '6px',
      border: '1px solid var(--dt-border, color-mix(in srgb, currentColor 22%, transparent))',
      background: 'var(--dt-popover, #1f1f22)',
      color: 'var(--dt-popover-foreground, #f5f5f5)',
      font: '13px/1 var(--dt-font-sans, system-ui, sans-serif)',
      boxShadow: '0 4px 14px rgb(0 0 0 / 28%)',
      cursor: 'pointer',
      userSelect: 'none',
      whiteSpace: 'nowrap'
    })
    btn.addEventListener('mouseenter', () => (btn.style.background = 'var(--dt-accent, #303034)'))
    btn.addEventListener('mouseleave', () => (btn.style.background = 'var(--dt-popover, #1f1f22)'))
    // Keep the selection alive: a plain mousedown would collapse it.
    btn.addEventListener('mousedown', event => event.preventDefault())
    btn.addEventListener('click', () => {
      const query = selectedText()
      hide()
      if (query) openSearch(query)
    })
    document.body.appendChild(btn)

    return btn
  }

  const hide = () => {
    if (btn) btn.style.display = 'none'
  }

  /** The line box the button anchors to: the FIRST visible line of the
   *  selection, so a multi-line selection parks it above the text instead of
   *  over the line above its last line. */
  const anchorRect = () => {
    const selection = window.getSelection()
    if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return null

    const range = selection.getRangeAt(selection.rangeCount - 1)
    const rects = Array.from(range.getClientRects())
    if (!rects.length) return range.getBoundingClientRect()

    const firstVisible = rects.find(rect => rect.bottom > 0 && rect.top < window.innerHeight)

    return firstVisible ?? rects[rects.length - 1]
  }

  /** Park the icon up-and-right of the selection's top-right corner: its left
   *  edge sits OFFSET_X from the right edge (-4 = 4px inside it), GAP_Y above
   *  the top edge. Flips below when there is no room above. */
  const place = rect => {
    const b = mount()
    if (!b) return null

    b.style.display = 'block'

    const w = b.offsetWidth
    const h = b.offsetHeight
    const above = rect.top - h - GAP_Y
    const top = above >= GAP_Y ? above : rect.bottom + GAP_Y
    const left = Math.max(4, Math.min(rect.right + OFFSET_X, window.innerWidth - w - 4))

    b.style.left = `${Math.round(left)}px`
    b.style.top = `${Math.round(top)}px`

    return b
  }

  /** Show only when there is a selection worth searching, it is not inside a
   *  field, and no app menu is on screen — the menu owns the spot then. */
  const refresh = () => {
    const selection = window.getSelection()
    if (!selection || selection.isCollapsed || !selectedText()) return hide()
    // Typing in the composer or any field: the browser's own selection UI is enough.
    if (editableFrom(selection.anchorNode) || editableFrom(selection.focusNode)) return hide()
    if (menuOpen()) return hide()

    const rect = anchorRect()
    if (!rect) return hide()

    place(rect)

    return undefined
  }

  const scheduleRefresh = () => window.setTimeout(refresh, 0)

  document.addEventListener('mouseup', event => {
    if (event.target === btn) return
    scheduleRefresh()
  }, true)

  document.addEventListener('mousedown', event => {
    if (event.target === btn) return
    hide()
  }, true)

  // Right-click (or Shift+F10) belongs to the app menu; the button steps aside.
  document.addEventListener('contextmenu', hide, true)

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') return hide()
    if (event.shiftKey || event.key.startsWith('Arrow')) scheduleRefresh()

    return undefined
  }, true)

  document.addEventListener('selectionchange', () => {
    if (!selectedText()) hide()
  })

  // The anchor is a screen position: scrolling moves the text out from under it.
  document.addEventListener('scroll', hide, true)

  // A menu can also open from a keybind or programmatically, with no
  // contextmenu event: watch for its container appearing.
  const watchMenus = () => {
    if (observer || !document.documentElement) return
    observer = new MutationObserver(() => {
      if (menuOpen()) hide()
    })
    observer.observe(document.documentElement, { childList: true, subtree: true })
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', watchMenus, { once: true })
  } else {
    watchMenus()
  }
})()
