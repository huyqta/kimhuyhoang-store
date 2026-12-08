const MAX_EDGE = 800
const JPEG_QUALITY = 0.8

/**
 * Thu nhỏ ảnh ngay trên trình duyệt: ảnh chụp điện thoại thường vượt giới hạn của API và làm danh
 * sách tải chậm. Xuất JPEG vì trình duyệt nào cũng ghi được; nền trong suốt thành nền trắng.
 * Ném lỗi khi trình duyệt không đọc được file.
 */
export async function resizeImage(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))

  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas 2D is not available')
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob)
        else reject(new Error('Cannot encode image'))
      },
      'image/jpeg',
      JPEG_QUALITY,
    )
  })
}
