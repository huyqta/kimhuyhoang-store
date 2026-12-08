// Dữ liệu của D1 local dùng cho E2E (scripts/e2e-seed.ts tạo ra). Không phải tài khoản thật.
export const E2E_PASSWORD = 'mat-khau-e2e'

export const STORES = {
  first: { code: 'CH01', name: 'Cửa hàng 1' },
  second: { code: 'CH02', name: 'Cửa hàng 2' },
}

export const ACCOUNTS = {
  admin: { username: 'admin', fullName: 'Quản trị' },
  oneStore: { username: 'nhanvien', fullName: 'Nhân viên một cửa hàng', stores: ['CH01'] },
  twoStores: { username: 'haicuahang', fullName: 'Nhân viên hai cửa hàng', stores: ['CH01', 'CH02'] },
  noStore: { username: 'chuagan', fullName: 'Nhân viên chưa gán', stores: [] },
}
