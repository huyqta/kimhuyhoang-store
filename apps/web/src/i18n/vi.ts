export const t = {
  appName: 'Kim Huy Hoàng',
  appDescription: 'Quản lý kho và bán hàng',
  apiStatus: {
    loading: 'Đang kết nối máy chủ…',
    error: 'Không kết nối được máy chủ. Hãy tải lại trang.',
    connected: (version: string) => `Đã kết nối máy chủ (phiên bản ${version})`,
  },
  notFound: {
    title: 'Không tìm thấy trang',
    backHome: 'Về trang chủ',
  },
} as const
