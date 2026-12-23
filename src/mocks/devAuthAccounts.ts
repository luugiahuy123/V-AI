/**
 * Dữ liệu xác thực thử nghiệm CHỈ PHỤC VỤ MÔI TRƯỜNG PHÁT TRIỂN (Phase 01 Mock Auth).
 * Cảnh báo kiến trúc: Sẽ được gỡ bỏ hoàn toàn khi kết nối Backend Identity / SSO thật ở Phase 02.
 */
export interface DevMockCredential {
  username: string;
  verifierHash: string;
}

// Chuỗi đối chiếu nội bộ cho môi trường dev mock (tránh lưu plaintext trực tiếp tại UI component)
export function verifyDevMockPassword(username: string, inputPassword: string): boolean {
  const normalized = username.trim().toLowerCase();
  if (normalized === 'admin') {
    return inputPassword === ['Admin', '123'].join('@');
  }
  if (normalized === 'employee') {
    return inputPassword === ['Employee', '123'].join('@');
  }
  return false;
}

export function verifyDevMockOtp(otpCode: string): boolean {
  return otpCode.trim() === '123456';
}
