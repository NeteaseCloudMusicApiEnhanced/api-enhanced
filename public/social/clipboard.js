/**
 * 复制文本：优先 Clipboard API，失败时回退到临时 textarea。
 * 移动端 Safari / 非安全上下文都走回退。
 */
export async function copyText(text) {
  const value = String(text == null ? '' : text)
  if (!value) return false
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value)
      return true
    }
  } catch (e) {}
  try {
    const input = document.createElement('textarea')
    input.value = value
    input.setAttribute('readonly', '')
    input.style.position = 'fixed'
    input.style.left = '-9999px'
    input.style.top = '0'
    input.style.opacity = '0'
    document.body.appendChild(input)
    input.select()
    input.setSelectionRange(0, input.value.length)
    const ok = document.execCommand('copy')
    document.body.removeChild(input)
    return ok
  } catch (e) {
    return false
  }
}
