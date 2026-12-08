// Next chạy file này trước mọi code của ứng dụng, tức là trước khi có schema Zod nào được tạo.
import { config } from 'zod'

// Zod thử `new Function` để tăng tốc; CSP của trang cấm eval và ghi nhận phép thử đó là vi phạm.
config({ jitless: true })
