# Quy Chuẩn Phát Triển Frontend V-AI (Vinh Gia Enterprise AI Hub)

## 1. Kiến trúc kết nối Backend (3 hệ thống độc lập)
- **User Service** (`VITE_USER_API_URL`, dev proxy `/user-api` → `http://172.23.13.54:5133/api`): Đăng nhập (`applicationCode: "AI"`), OTP, Passkey, SSO, Refresh Token (`HttpOnly Cookie`), Đăng xuất.
- **HRM Service** (`VITE_HR_PROFILE_API_URL`, dev proxy `/hr-api` → `http://172.23.13.54:5111/api`): Hồ sơ nhân sự cá nhân (chỉ tích hợp khi Backend bàn giao API chính thức).
- **V-AI Backend** (`VITE_VAI_API_URL`, dev proxy `/api` → `http://172.23.13.54:3333/api`): Health check (`GET /api/health`), nhận diện phiên (`GET /api/auth/me`), và các chức năng AI được bàn giao theo từng giai đoạn.
- Sử dụng 3 HTTP Client độc lập (`userHttpClient`, `hrHttpClient`, `vaiHttpClient`) trong `src/lib/axios.ts` với `withCredentials: true`. Tuyệt đối không hardcode IP trong component, không đọc/lưu JWT vào `localStorage`.

## 2. Quy định Design System & UI/UX bắt buộc lâu dài
1. **Sử dụng Design System dùng chung** (`src/components/ui/*` và `src/components/common/*`): không viết lại cùng một component ở nhiều màn hình; dùng Design Tokens trong `src/styles/index.css` và `tailwind.config.js` (hỗ trợ đầy đủ Light Mode & Dark Mode).
2. **Không sử dụng giao diện mặc định của trình duyệt**: không dùng `<select>` thô, checkbox/radio mặc định, tooltip `title` mặc định hay file input mặc định — luôn dùng Custom Component theo Design System V-AI.
3. **Không dùng dialog mặc định của trình duyệt**: tuyệt đối cấm `window.alert()`, `window.confirm()`, `window.prompt()`; thay thế bằng `Modal`, `ConfirmDialog`, hoặc `Toast`.
4. **Component tương tác phải có phản hồi trực quan**: mọi button/dropdown/modal/drawer/sidebar đều có transition mượt (`120–250ms`), trạng thái hover/active/focus/disabled/loading rõ ràng, hỗ trợ điều hướng bàn phím (`ESC`, phím mũi tên, `Enter`) và `prefers-reduced-motion`.
5. **Mọi chức năng phải hỗ trợ responsive**: kiểm tra từ `320px` (Mobile Drawer, vùng bấm tối thiểu `44x44px`, bố cục 1 cột, không cuộn ngang toàn trang) đến `1920px` (Desktop).
6. **Không dùng dữ liệu giả để thay thế API thật**: không mock dữ liệu nhân sự, hội thoại hay thống kê trên giao diện chính.
7. **Không hiển thị chức năng chưa triển khai**: làm chức năng nào hoàn thiện chức năng đó; Backend bàn giao đến đâu tích hợp đến đó.
8. **Không tạo nút bấm không hoạt động**: không để nút trang trí, nút disabled hàng loạt hay nhãn "Coming Soon".
9. **Không tự thay đổi API contract của Backend**: mọi DTO/endpoint phải khớp đúng tài liệu bàn giao & Swagger thực tế.
10. **Không tự ý phát triển nghiệp vụ chưa thống nhất**: không tự dựng luồng AI, phân quyền hay màn hình ngoài phạm vi Backend đã bàn giao.
11. **Không can thiệp source Backend**.
