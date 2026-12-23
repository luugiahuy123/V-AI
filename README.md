# V-AI — Vinh Gia AI Hub (Frontend Phase 01)

Nền tảng trí tuệ nhân tạo tập trung doanh nghiệp (**Enterprise AI Platform**) dành cho **Công ty Vinh Gia**, cung cấp không gian làm việc AI thống nhất và dịch vụ AI dùng chung cho hệ sinh thái phần mềm nội bộ: **V-HRM, V-Production, V-Sales, V-eSign, WorkflowVG, V-IT**.

> **Phạm vi hiện tại:** Phase 01 — Project Initialization & Frontend Foundation (Sử dụng Mock Data & Service Layer chuẩn hóa, chưa kết nối AI Cloud hoặc Backend thật).

---

## 1. Công nghệ sử dụng

- **Core:** React 18, Vite 6, TypeScript 5 (Strict Mode)
- **Styling & Design System:** Tailwind CSS 3 + CSS Variables (Light & Dark Mode, Primary `#0E6481`)
- **Routing:** React Router DOM v6 (Lazy-loaded Feature Routes, Route Guard, Permission Guard)
- **State & Data Fetching:** Zustand (Persist client state & conversations), TanStack Query v5, Axios
- **Forms & Validation:** React Hook Form + Zod
- **Visualization & Content:** Recharts, React Markdown + Remark GFM, DOMPurify, Lucide React
- **Code Quality:** ESLint 9, Prettier 3

---

## 2. Yêu cầu môi trường & Cài đặt

- **Node.js:** >= 18.x (đã kiểm thử trên Node `v26.4.0`)
- **npm:** >= 9.x

```bash
cd frontend
cp .env.example .env
npm install
```

### Biến môi trường (`.env`)

```env
VITE_APP_NAME=V-AI
VITE_USE_MOCK_API=true
VITE_API_BASE_URL=http://localhost:5000/api
```

---

## 3. Các lệnh vận hành

```bash
# Chạy máy chủ phát triển (mặc định tại http://localhost:5173)
npm run dev

# Kiểm tra kiểu dữ liệu TypeScript Strict Mode
npm run typecheck

# Kiểm tra quy chuẩn mã nguồn ESLint
npm run lint

# Đóng gói Production Build
npm run build

# Xem trước bản Production Build
npm run preview
```

---

## 4. Tài khoản thử nghiệm (Chỉ dành cho môi trường phát triển Phase 01)

| Vai trò | Username | Mật khẩu | Mã OTP thử nghiệm | Phạm vi truy cập |
| :--- | :--- | :--- | :--- | :--- |
| **Admin** | `admin` | `Admin@123` | `123456` | AI Workspace + Admin Portal |
| **Employee** | `employee` | `Employee@123` | `123456` | Chỉ AI Workspace (`/admin/*` trả về `403`) |

> **Lưu ý bảo mật:** Cơ chế Mock Authentication chỉ phục vụ phát triển và kiểm thử giao diện ở Phase 01. Phải thay thế hoàn toàn bằng Backend Identity / JWT / SSO khi triển khai Phase 02.

---

## 5. Tài liệu kỹ thuật bàn giao

Xem đầy đủ bộ tài liệu kiến trúc và bàn giao tại thư mục `../docs/`:
- `PROJECT_OVERVIEW.md`
- `FRONTEND_ARCHITECTURE.md`
- `DESIGN_SYSTEM.md`
- `ROUTES.md`
- `MOCK_API_CONTRACTS.md`
- `IMPLEMENTATION_STATUS.md`
- `TEST_REPORT.md`
- `NEXT_PHASE.md`
