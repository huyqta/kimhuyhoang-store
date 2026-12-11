/**
 * R13: chứng từ đã bấm gửi mà chưa biết kết quả. Giữ ngoài component để đóng hộp thoại hay chuyển
 * trang vẫn gửi lại được đúng ID; nhập lại bằng ID mới sẽ ghi hai lần. Chỉ nằm trong bộ nhớ: tải lại
 * trang thì mất, nên còn chứng từ nào thì trình duyệt hỏi trước khi rời.
 */
export function unsentDocs<Input>() {
  const held = new Map<string, Input>()
  const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
    event.preventDefault()
  }
  return {
    get: (key: string) => held.get(key),
    /** `undefined`: đã biết kết quả, thôi giữ. */
    hold: (key: string, input: Input | undefined) => {
      if (input) held.set(key, input)
      else held.delete(key)
      // Gắn ở đây chứ không ở form: đóng hộp thoại thì chứng từ vẫn còn dở.
      if (held.size > 0) window.addEventListener('beforeunload', warnBeforeLeaving)
      else window.removeEventListener('beforeunload', warnBeforeLeaving)
    },
  }
}
