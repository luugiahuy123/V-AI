import type {
  AIRequestLogItem,
  AuditLogItem,
  BudgetPolicy,
  Conversation,
  DailyMetricPoint,
  SourceCitation,
  SuggestedPromptItem,
  SystemAlertItem,
  SystemSettingsConfig,
} from '@/types';
import { APP_CONFIG } from '@/lib/config';

export const CHAT_SUGGESTED_PROMPTS: SuggestedPromptItem[] = [
  {
    id: 'sug-1',
    label: 'Kiểm tra ngày công của tôi',
    prompt: 'Kiểm tra ngày công của tôi trong tháng này và cho biết số giờ tăng ca hiện tại.',
    agentCode: 'VAI_HRM',
    category: 'V-HRM',
  },
  {
    id: 'sug-2',
    label: 'Tra cứu quy trình sản xuất',
    prompt: 'Tra cứu quy trình kiểm soát chất lượng công đoạn đóng gói thành phẩm xuất khẩu.',
    agentCode: 'VAI_PRODUCTION',
    category: 'V-Production',
  },
  {
    id: 'sug-3',
    label: 'Kiểm tra tiến độ đơn hàng',
    prompt: 'Kiểm tra tiến độ đơn hàng PO-VG-2026-118 hiện đang ở công đoạn nào và ngày dự kiến xuất kho.',
    agentCode: 'VAI_SALES',
    category: 'V-Sales',
  },
  {
    id: 'sug-4',
    label: 'Tổng hợp công việc quá hạn',
    prompt: 'Tổng hợp công việc quá hạn cần ưu tiên xử lý hôm nay trên WorkflowVG.',
    agentCode: 'VAI_WORKFLOW',
    category: 'WorkflowVG',
  },
  {
    id: 'sug-5',
    label: 'Tóm tắt tài liệu',
    prompt: 'Tóm tắt các quy định chính về thời giờ làm việc và nghỉ phép năm trong Nội quy công ty Vinh Gia.',
    agentCode: 'VAI_GENERAL',
    category: 'Kho tri thức',
  },
  {
    id: 'sug-6',
    label: 'Hỗ trợ xử lý sự cố IT',
    prompt: 'Hỗ trợ xử lý sự cố không kết nối được VPN nội bộ khi làm việc từ xa.',
    agentCode: 'VAI_IT_HELPDESK',
    category: 'V-IT',
  },
];

function daysAgoIso(daysAgo: number, hour = 9, minute = 30): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export const INITIAL_CONVERSATIONS: Conversation[] = [
  {
    id: 'conv-today-1',
    userId: 'usr-admin-01',
    title: 'Đối chiếu ngày công & phép năm tháng 11',
    agentId: 'ag-hrm',
    modelCode: 'auto',
    knowledgeBaseIds: ['kb-hrm', 'kb-policy'],
    isPinned: true,
    createdAt: daysAgoIso(0, 8, 5),
    updatedAt: daysAgoIso(0, 8, 12),
    messages: [
      {
        id: 'msg-101',
        conversationId: 'conv-today-1',
        role: 'user',
        content: 'Kiểm tra ngày công của tôi trong tháng này và số ngày phép năm còn lại.',
        createdAt: daysAgoIso(0, 8, 5),
      },
      {
        id: 'msg-102',
        conversationId: 'conv-today-1',
        role: 'assistant',
        agentId: 'ag-hrm',
        modelCode: 'gemini-flash-lite',
        toolCallName: 'get_my_attendance, get_leave_balance',
        createdAt: daysAgoIso(0, 8, 6),
        inputTokens: 310,
        outputTokens: 245,
        feedback: 'like',
        content: `Dưới đây là dữ liệu chấm công và quỹ phép năm **(Dữ liệu mô phỏng từ V-HRM)**:

| Chỉ tiêu | Giá trị ghi nhận | Ghi chú |
| :--- | :--- | :--- |
| Ngày công thực tế | **23.5 / 24 công** | Đã bao gồm 0.5 ngày công tác |
| Đi trễ / Về sớm | **0 lần** | Đạt chuẩn chuyên cần |
| Giờ làm thêm (OT) | **4.5 giờ** | Đã được Trưởng bộ phận duyệt |
| Quỹ phép năm còn lại | **5.5 / 14 ngày** | Hạn kết chuyển đến 31/03/2027 |

> **Lưu ý quy chế:** Bảng công tháng sẽ chốt đối soát vào **17:00 ngày 02 hàng tháng** trên hệ thống V-HRM.`,
        citations: [
          {
            id: 'cit-1',
            documentTitle: 'Quy chế chấm công, đăng ký tăng ca và nghỉ phép trên V-HRM',
            knowledgeBaseName: 'Tài liệu V-HRM',
            section: 'Điều 4.2 — Đối soát bảng công tháng',
            snippet: 'Nhân viên kiểm tra dữ liệu chấm công trực tuyến và gửi phiếu giải trình trước 17:00 ngày 02 của tháng kế tiếp.',
            relevanceScore: 0.94,
          },
        ],
      },
    ],
  },
  {
    id: 'conv-yesterday-1',
    userId: 'usr-admin-01',
    title: 'Tiến độ đơn hàng xuất khẩu PO-VG-2026-118',
    agentId: 'ag-sales',
    modelCode: 'openai-gpt',
    knowledgeBaseIds: ['kb-sales', 'kb-prod'],
    isPinned: false,
    createdAt: daysAgoIso(1, 14, 15),
    updatedAt: daysAgoIso(1, 14, 20),
    messages: [
      {
        id: 'msg-201',
        conversationId: 'conv-yesterday-1',
        role: 'user',
        content: 'Kiểm tra tiến độ đơn hàng PO-VG-2026-118 giúp tôi.',
        createdAt: daysAgoIso(1, 14, 15),
      },
      {
        id: 'msg-202',
        conversationId: 'conv-yesterday-1',
        role: 'assistant',
        agentId: 'ag-sales',
        modelCode: 'openai-gpt',
        toolCallName: 'get_order_status',
        createdAt: daysAgoIso(1, 14, 16),
        inputTokens: 280,
        outputTokens: 210,
        content: `Thông tin cập nhật đơn hàng **PO-VG-2026-118** *(Dữ liệu mô phỏng V-Sales & V-Production)*:

- **Trạng thái hiện tại:** Đang kiểm định chất lượng cuối chuyền (Final QC) & đóng kiện xuất khẩu.
- **Tỷ lệ hoàn thành:** \`88%\` (4.400 / 5.000 đơn vị sản phẩm đã nhập kho thành phẩm).
- **Ngày dự kiến xuất kho (ETD):** **06/12/2026** — Đúng tiến độ cam kết.
- **Cảnh báo liên quan:** Cần theo dõi lô thùng carton 5 lớp bổ sung trước ngày 03/12/2026.`,
        citations: [
          {
            id: 'cit-2',
            documentTitle: 'SOP Kiểm soát chất lượng dây chuyền đóng gói xuất khẩu',
            knowledgeBaseName: 'Tài liệu V-Production',
            section: 'Mục 3.1 — Nghiệm thu Final QC',
            snippet: 'Mọi lô hàng xuất khẩu phải hoàn tất biên bản kiểm tra độ ẩm và quy cách đóng kiện tối thiểu 24 giờ trước giờ đóng container.',
            relevanceScore: 0.91,
          },
        ],
      },
    ],
  },
  {
    id: 'conv-week-1',
    userId: 'usr-admin-01',
    title: 'Rà soát tờ trình nâng cấp NAS lưu trữ',
    agentId: 'ag-esign',
    modelCode: 'claude',
    knowledgeBaseIds: ['kb-esign', 'kb-sop'],
    isPinned: false,
    createdAt: daysAgoIso(4, 10, 0),
    updatedAt: daysAgoIso(4, 10, 12),
    messages: [
      {
        id: 'msg-301',
        conversationId: 'conv-week-1',
        role: 'user',
        content: 'Hướng dẫn cấu trúc tờ trình đề xuất mở rộng dung lượng lưu trữ trên V-eSign.',
        createdAt: daysAgoIso(4, 10, 0),
      },
      {
        id: 'msg-302',
        conversationId: 'conv-week-1',
        role: 'assistant',
        agentId: 'ag-esign',
        modelCode: 'claude',
        createdAt: daysAgoIso(4, 10, 1),
        content: `Theo quy định thể thức văn bản trên **V-eSign**, tờ trình mua sắm/nâng cấp hạ tầng CNTT cần đảm bảo 4 phần chính:

1. **Căn cứ đề xuất:** Nêu hiện trạng sử dụng (ví dụ: dung lượng NAS đạt 84%) và nhu cầu nghiệp vụ.
2. **Phương án kỹ thuật & Khái toán chi phí:** So sánh tối thiểu 02 báo giá nhà cung cấp theo quy trình ISO.
3. **Nguồn ngân sách & Tiến độ triển khai:** Đối chiếu hạn mức ngân sách CNTT quý hiện tại.
4. **Luồng trình ký:** Trưởng phòng CNTT → Phòng Tài chính Kế toán thẩm định → Ban Giám đốc phê duyệt.`,
      },
    ],
  },
  {
    id: 'conv-month-1',
    userId: 'usr-admin-01',
    title: 'Hướng dẫn khắc phục lỗi kết nối VPN nội bộ',
    agentId: 'ag-it',
    modelCode: 'gemini-flash-lite',
    knowledgeBaseIds: ['kb-it'],
    isPinned: false,
    createdAt: daysAgoIso(18, 16, 10),
    updatedAt: daysAgoIso(18, 16, 15),
    messages: [
      {
        id: 'msg-401',
        conversationId: 'conv-month-1',
        role: 'user',
        content: 'Máy tính báo lỗi chứng chỉ khi bật VPN làm việc từ xa thì xử lý thế nào?',
        createdAt: daysAgoIso(18, 16, 10),
      },
      {
        id: 'msg-402',
        conversationId: 'conv-month-1',
        role: 'assistant',
        agentId: 'ag-it',
        modelCode: 'gemini-flash-lite',
        createdAt: daysAgoIso(18, 16, 11),
        content: `Bạn vui lòng kiểm tra theo 3 bước xử lý chuẩn từ **Tài liệu kỹ thuật V-IT**:

\`\`\`powershell
# Bước 1: Kiểm tra đồng bộ múi giờ hệ thống Windows
w32tm /query /status

# Bước 2: Làm mới DNS cache trước khi kết nối lại VPN Client
ipconfig /flushdns
\`\`\`

Nếu thông báo *Certificate Expired* vẫn xuất hiện, vui lòng tạo yêu cầu cấp lại chứng chỉ trên cổng **V-IT Helpdesk** (mục *Hạ tầng mạng & Truy cập từ xa*).`,
      },
    ],
  },
  {
    id: 'conv-older-1',
    userId: 'usr-admin-01',
    title: 'Tóm tắt Nội quy lao động Vinh Gia 2026',
    agentId: 'ag-general',
    modelCode: 'gemini-pro',
    knowledgeBaseIds: ['kb-policy'],
    isPinned: false,
    createdAt: daysAgoIso(42, 9, 0),
    updatedAt: daysAgoIso(42, 9, 10),
    messages: [
      {
        id: 'msg-501',
        conversationId: 'conv-older-1',
        role: 'user',
        content: 'Tóm tắt các quy định bảo mật thông tin nội bộ trong Nội quy công ty.',
        createdAt: daysAgoIso(42, 9, 0),
      },
      {
        id: 'msg-502',
        conversationId: 'conv-older-1',
        role: 'assistant',
        agentId: 'ag-general',
        modelCode: 'gemini-pro',
        createdAt: daysAgoIso(42, 9, 1),
        content: `Theo **Chương VI — Bảo mật thông tin & Tài sản dữ liệu** trong Nội quy lao động Vinh Gia:
- Không tải tài liệu định mức sản xuất, danh sách khách hàng hoặc hợp đồng lên các công cụ AI công cộng bên ngoài chưa được phê duyệt.
- Chỉ sử dụng nền tảng tập trung **V-AI (Vinh Gia AI Hub)** để đảm bảo phân quyền truy cập và nhật ký kiểm toán.`,
      },
    ],
  },
];

export function generateMockAssistantResponse(params: {
  prompt: string;
  agentId: string;
  modelCode: string;
  attachmentNames?: string[];
}): {
  content: string;
  citations: SourceCitation[];
  toolCallName?: string;
} {
  const lower = params.prompt.toLowerCase();
  const attachmentNote =
    params.attachmentNames && params.attachmentNames.length > 0
      ? `\n\n> **Tệp đính kèm đã nhận (Mô phỏng giao diện):** \`${params.attachmentNames.join(', ')}\` — Hệ thống không gửi tệp ra bên ngoài trong Phase 01.`
      : '';

  if (lower.includes('ngày công') || lower.includes('chấm công') || lower.includes('phép')) {
    return {
      toolCallName: 'get_my_attendance, get_leave_balance',
      content: `Tôi đã tra cứu thông tin nhân sự của bạn *(Dữ liệu mô phỏng V-HRM)*:

| Hạng mục | Kết quả | Trạng thái |
| :--- | :--- | :--- |
| Ngày công tính lương tháng hiện tại | **23.5 / 24 ngày** | Bình thường |
| Số giờ tăng ca đã duyệt | **4.5 giờ** | Đã xác nhận |
| Đi muộn / Về sớm | **0 lần** | Đạt chuẩn |
| Số ngày phép năm còn lại | **5.5 ngày** | Khả dụng |

### Hướng dẫn tiếp theo
- Nếu cần bổ sung công quên quét vân tay/khuôn mặt, bạn hãy lập phiếu **Giải trình chấm công** trên phần mềm **V-HRM** trước ngày 02 đầu tháng sau.${attachmentNote}`,
      citations: [
        {
          id: `cit-${Date.now()}-1`,
          documentTitle: 'Quy chế chấm công, đăng ký tăng ca và nghỉ phép trên V-HRM',
          knowledgeBaseName: 'Tài liệu V-HRM',
          section: 'Điều 4 — Quy định chốt công và nghỉ phép năm',
          snippet: 'Nhân viên đăng ký nghỉ phép trước tối thiểu 01 ngày làm việc đối với nghỉ dưới 02 ngày và trước 05 ngày làm việc đối với nghỉ dài ngày.',
          relevanceScore: 0.95,
        },
      ],
    };
  }

  if (lower.includes('sản xuất') || lower.includes('quy trình') || lower.includes('vật liệu') || lower.includes('sop')) {
    return {
      toolCallName: 'get_material_shortage',
      content: `Dưới đây là thông tin tổng hợp quy trình sản xuất & vật tư *(Dữ liệu mô phỏng V-Production)*:

1. **Tiêu chuẩn kiểm soát công đoạn (SOP):**
   - Kiểm tra ngoại quan, kích thước và độ bền mối ghép theo tần suất **2 giờ/lần** trên từng chuyền.
   - Đóng kiện theo quy cách chống ẩm xuất khẩu, dán nhãn truy xuất mã lô \`LOT-VG-YYYYMMDD\`.
2. **Cảnh báo nguyên vật liệu tuần tới:**
   - \`NVL-CARTON-5L\` (Thùng carton 5 lớp xuất khẩu): Thiếu hụt tạm tính **1.200 thùng**.
   - \`NVL-RESIN-A2\` (Hạt nhựa nguyên sinh A2): Thiếu hụt tạm tính **450 kg**.

\`\`\`json
{
  "plant": "FACTORY_01",
  "qcStandard": "ISO-9001:2015 / SOP-QC-03",
  "recommendedAction": "Phát hành yêu cầu bổ sung vật tư trên WorkflowVG"
}
\`\`\`${attachmentNote}`,
      citations: [
        {
          id: `cit-${Date.now()}-2`,
          documentTitle: 'SOP Kiểm soát chất lượng dây chuyền đóng gói xuất khẩu',
          knowledgeBaseName: 'Tài liệu V-Production',
          section: 'Mục 2.4 — Kiểm soát định mức & Bao bì',
          snippet: 'Bộ phận Kế hoạch - Vật tư cần phát cảnh báo sớm tối thiểu 05 ngày làm việc khi tồn kho an toàn giảm dưới 20%.',
          relevanceScore: 0.93,
        },
      ],
    };
  }

  if (lower.includes('đơn hàng') || lower.includes('doanh số') || lower.includes('kinh doanh') || lower.includes('po-')) {
    return {
      toolCallName: 'get_order_status',
      content: `Kết quả tra cứu tiến độ đơn hàng và kinh doanh *(Dữ liệu mô phỏng V-Sales)*:

| Mã đơn hàng | Công đoạn hiện tại | Tiến độ | Dự kiến giao (ETD) |
| :--- | :--- | :--- | :--- |
| **PO-VG-2026-118** | Kiểm định Final QC & Đóng kiện | **88%** | 06/12/2026 |
| **PO-VG-2026-121** | Đang chạy chuyền lắp ráp #2 | **62%** | 12/12/2026 |
| **PO-VG-2026-125** | Chuẩn bị nguyên vật liệu | **25%** | 19/12/2026 |

- **Tỷ lệ hoàn thành doanh số tháng:** Đạt **94.6%** kế hoạch (37 đơn hàng đang triển khai).${attachmentNote}`,
      citations: [
        {
          id: `cit-${Date.now()}-3`,
          documentTitle: 'Danh mục tiêu chuẩn đóng kiện và Incoterms đơn hàng 2026',
          knowledgeBaseName: 'Tài liệu V-Sales',
          section: 'Phụ lục B — SLA Phản hồi tiến độ khách hàng',
          snippet: 'Chuyên viên kinh doanh đối chiếu trạng thái thực tế từ V-Production trước khi xác nhận lịch đóng hàng với đối tác.',
          relevanceScore: 0.89,
        },
      ],
    };
  }

  if (lower.includes('quá hạn') || lower.includes('công việc') || lower.includes('nhiệm vụ') || lower.includes('trình ký')) {
    return {
      toolCallName: 'get_overdue_tasks, get_pending_documents',
      content: `Tôi đã tổng hợp các đầu việc và hồ sơ cần xử lý *(Dữ liệu mô phỏng WorkflowVG & V-eSign)*:

### 1. Công việc quá hạn trên WorkflowVG (02 mục)
- **[WF-892]** Đối chiếu biên bản nghiệm thu lô bao bì — *Quá hạn 14 giờ* (Mức ưu tiên: **Cao**).
- **[WF-904]** Cập nhật biểu mẫu đánh giá thử việc — *Quá hạn 05 giờ* (Mức ưu tiên: **Trung bình**).

### 2. Văn bản đang chờ duyệt trên V-eSign (03 mục)
- \`TTr-2026-412\`: Đề xuất bổ sung vật tư đóng gói Quý IV *(Khối Sản xuất)*.
- \`QĐ-2026-109\`: Phê duyệt lịch đào tạo an toàn lao động *(Phòng HCNS)*.
- \`HĐ-2026-088\`: Gia hạn bảo trì máy chủ lưu trữ *(Phòng CNTT)*.${attachmentNote}`,
      citations: [
        {
          id: `cit-${Date.now()}-4`,
          documentTitle: 'Lưu đồ phê duyệt mua sắm vật tư và thiết bị sản xuất',
          knowledgeBaseName: 'Quy trình nội bộ',
          section: 'Mục 5 — Cam kết SLA xử lý liên phòng ban',
          snippet: 'Các bước phê duyệt thông thường trên WorkflowVG và V-eSign có thời hạn phản hồi tiêu chuẩn là 24 giờ làm việc.',
          relevanceScore: 0.9,
        },
      ],
    };
  }

  if (lower.includes('it') || lower.includes('vpn') || lower.includes('mạng') || lower.includes('sự cố')) {
    return {
      toolCallName: 'get_system_alerts',
      content: `Hướng dẫn kiểm tra và xử lý sự cố kỹ thuật *(Dữ liệu mô phỏng V-IT)*:

1. **Kiểm tra nhanh tại máy trạm:**
   - Đảm bảo kết nối Internet ổn định và thời gian hệ thống đang đặt đúng múi giờ \`Asia/Ho_Chi_Minh (UTC+7)\`.
   - Thoát hoàn toàn trình khách VPN và đăng nhập lại bằng tài khoản miền nội bộ Vinh Gia.
2. **Thực thi lệnh làm mới kết nối mạng (Command Prompt / PowerShell):**
\`\`\`powershell
ipconfig /release
ipconfig /renew
ipconfig /flushdns
\`\`\`
3. **Trạng thái hạ tầng V-IT hiện tại:** Cổng VPN chính đang **Hoạt động bình thường**, có **02 cảnh báo nhẹ** về dung lượng phân vùng sao lưu NAS (84%).${attachmentNote}`,
      citations: [
        {
          id: `cit-${Date.now()}-5`,
          documentTitle: 'Hướng dẫn cài đặt VPN, chứng chỉ bảo mật và xử lý lỗi mạng nội bộ',
          knowledgeBaseName: 'Tài liệu kỹ thuật IT',
          section: 'Phần 2 — Khắc phục lỗi xác thực VPN',
          snippet: 'Trong trường hợp đổi mật khẩu tài khoản nội bộ, người dùng cần cập nhật lại phiên đăng nhập trên ứng dụng VPN Client.',
          relevanceScore: 0.96,
        },
      ],
    };
  }

  return {
    content: `Tôi đã ghi nhận yêu cầu của bạn trên nền tảng **V-AI — Vinh Gia AI Hub** *(Phản hồi mô phỏng Phase 01)*:

- **Nội dung yêu cầu:** "${params.prompt}"
- **Mô hình cấu hình đang chọn:** \`${params.modelCode}\`
- **Phạm vi tra cứu:** Kho tri thức nội bộ Vinh Gia (RAG) kết hợp phân quyền vai trò hiện tại.

### Tóm tắt hướng xử lý đề xuất
1. Đối chiếu quy định hiện hành trong **Nội quy công ty** và **Quy trình nội bộ ISO**.
2. Kiểm tra dữ liệu nghiệp vụ liên quan thông qua các ứng dụng tích hợp (**V-HRM, V-Production, V-Sales, V-eSign, WorkflowVG, V-IT**).
3. Chuẩn hóa kết quả đầu ra kèm trích dẫn nguồn minh bạch để phục vụ ra quyết định.${attachmentNote}`,
    citations: [
      {
        id: `cit-${Date.now()}-6`,
        documentTitle: 'Nội quy lao động Công ty Vinh Gia (Bản cập nhật 2026)',
        knowledgeBaseName: 'Nội quy công ty',
        section: 'Chương I — Quy định chung & Văn hóa số Vinh Gia',
        snippet: 'Mọi cán bộ nhân viên ứng dụng nền tảng V-AI tuân thủ nguyên tắc bảo mật dữ liệu, đúng phân quyền chức năng và kiểm chứng thông tin nghiệp vụ.',
        relevanceScore: 0.88,
      },
    ],
  };
}

export const INITIAL_DAILY_METRICS: DailyMetricPoint[] = [
  { date: '18/11', requests: 268, costVnd: 21500, inputTokens: 162000, outputTokens: 78000 },
  { date: '19/11', requests: 312, costVnd: 24800, inputTokens: 188000, outputTokens: 91000 },
  { date: '20/11', requests: 295, costVnd: 23400, inputTokens: 175000, outputTokens: 84000 },
  { date: '21/11', requests: 340, costVnd: 27900, inputTokens: 205000, outputTokens: 98000 },
  { date: '22/11', requests: 190, costVnd: 14200, inputTokens: 112000, outputTokens: 51000 },
  { date: '23/11', requests: 145, costVnd: 10900, inputTokens: 86000, outputTokens: 39000 },
  { date: '24/11', requests: 356, costVnd: 29400, inputTokens: 218000, outputTokens: 105000 },
  { date: '25/11', requests: 382, costVnd: 31800, inputTokens: 236000, outputTokens: 114000 },
  { date: '26/11', requests: 410, costVnd: 34200, inputTokens: 254000, outputTokens: 121000 },
  { date: '27/11', requests: 394, costVnd: 32600, inputTokens: 241000, outputTokens: 116000 },
  { date: '28/11', requests: 428, costVnd: 35900, inputTokens: 269000, outputTokens: 129000 },
  { date: '29/11', requests: 225, costVnd: 17600, inputTokens: 134000, outputTokens: 64000 },
  { date: '30/11', requests: 260, costVnd: 20400, inputTokens: 158000, outputTokens: 73000 },
  { date: '01/12', requests: 318, costVnd: 26400, inputTokens: 194000, outputTokens: 92000 },
];

export const INITIAL_BUDGETS: BudgetPolicy[] = [
  {
    id: 'bdg-system',
    name: 'Ngân sách AI toàn hệ thống Vinh Gia',
    scope: 'system',
    targetName: 'Toàn hệ thống V-AI',
    monthlyLimitVnd: APP_CONFIG.defaultMonthlyBudgetVnd,
    usedAmountVnd: 351000,
    warningThresholdPercent: 80,
    hardLimitPercent: 100,
    overrunAction: 'fallback_lite_model',
    status: 'healthy',
    enabled: true,
    updatedAt: '2026-12-01T08:00:00+07:00',
  },
  {
    id: 'bdg-dept-prod',
    name: 'Hạn mức Khối Sản xuất',
    scope: 'department',
    targetName: 'Khối Sản xuất',
    monthlyLimitVnd: 150000,
    usedAmountVnd: 126000,
    warningThresholdPercent: 80,
    hardLimitPercent: 100,
    overrunAction: 'notify_only',
    status: 'warning',
    enabled: true,
    updatedAt: '2026-11-30T18:00:00+07:00',
  },
  {
    id: 'bdg-dept-sales',
    name: 'Hạn mức Phòng Kinh doanh',
    scope: 'department',
    targetName: 'Phòng Kinh doanh',
    monthlyLimitVnd: 120000,
    usedAmountVnd: 88500,
    warningThresholdPercent: 80,
    hardLimitPercent: 100,
    overrunAction: 'fallback_lite_model',
    status: 'healthy',
    enabled: true,
    updatedAt: '2026-11-30T18:00:00+07:00',
  },
  {
    id: 'bdg-app-vhrm',
    name: 'Ngân sách tích hợp ứng dụng V-HRM',
    scope: 'application',
    targetName: 'V-HRM',
    monthlyLimitVnd: 90000,
    usedAmountVnd: 54000,
    warningThresholdPercent: 85,
    hardLimitPercent: 100,
    overrunAction: 'notify_only',
    status: 'healthy',
    enabled: true,
    updatedAt: '2026-11-29T09:00:00+07:00',
  },
  {
    id: 'bdg-user-exec',
    name: 'Định mức người dùng Chuyên sâu / Quản lý',
    scope: 'user',
    targetName: 'Nhóm Trưởng bộ phận',
    monthlyLimitVnd: 50000,
    usedAmountVnd: 51200,
    warningThresholdPercent: 80,
    hardLimitPercent: 100,
    overrunAction: 'require_approval',
    status: 'exceeded',
    enabled: true,
    updatedAt: '2026-11-30T21:15:00+07:00',
  },
];

export const INITIAL_SYSTEM_ALERTS: SystemAlertItem[] = [
  {
    id: 'alt-01',
    severity: 'warning',
    title: 'Hạn mức Khối Sản xuất đã đạt 84% ngân sách tháng (126.000 / 150.000 ₫)',
    source: 'Quản lý Ngân sách',
    createdAt: '2026-12-01T07:50:00+07:00',
    resolved: false,
  },
  {
    id: 'alt-02',
    severity: 'warning',
    title: 'Chứng thực kết nối HMAC của V-eSign sẽ đến kỳ luân chuyển khóa sau 7 ngày',
    source: 'Tích hợp Hệ thống',
    createdAt: '2026-12-01T06:30:00+07:00',
    resolved: false,
  },
  {
    id: 'alt-03',
    severity: 'critical',
    title: '01 tài liệu trong Kho tri thức V-eSign lập chỉ mục thất bại (Scan_Phu_Luc_Cu_2023.pdf)',
    source: 'Kho tri thức RAG',
    createdAt: '2026-11-30T16:20:00+07:00',
    resolved: false,
  },
  {
    id: 'alt-04',
    severity: 'info',
    title: 'Độ trễ trung bình của Anthropic Claude tăng nhẹ (1.9s) trong khung giờ cao điểm',
    source: 'AI Providers',
    createdAt: '2026-11-30T14:05:00+07:00',
    resolved: true,
  },
];

export const INITIAL_AI_LOGS: AIRequestLogItem[] = [
  {
    id: 'ailog-01',
    timestamp: '2026-12-01T08:21:15+07:00',
    userFullName: 'Trần Thu Hà',
    department: 'Hành chính Nhân sự',
    agentName: 'Trợ lý nhân sự',
    providerName: 'Google Gemini',
    modelName: 'Gemini Flash-Lite',
    applicationName: 'V-HRM',
    inputTokens: 412,
    outputTokens: 268,
    latencyMs: 640,
    estimatedCostVnd: 5,
    status: 'success',
  },
  {
    id: 'ailog-02',
    timestamp: '2026-12-01T08:16:05+07:00',
    userFullName: 'Võ Thanh Thảo',
    department: 'Phòng Kinh doanh',
    agentName: 'Trợ lý kinh doanh',
    providerName: 'OpenAI',
    modelName: 'OpenAI GPT',
    applicationName: 'V-Sales',
    inputTokens: 890,
    outputTokens: 420,
    latencyMs: 1320,
    estimatedCostVnd: 65,
    status: 'success',
  },
  {
    id: 'ailog-03',
    timestamp: '2026-12-01T08:02:40+07:00',
    userFullName: 'Phạm Quốc Bảo',
    department: 'Khối Sản xuất',
    agentName: 'Trợ lý sản xuất',
    providerName: 'Google Gemini',
    modelName: 'Gemini Pro',
    applicationName: 'V-Production',
    inputTokens: 1540,
    outputTokens: 610,
    latencyMs: 1780,
    estimatedCostVnd: 84,
    status: 'success',
  },
  {
    id: 'ailog-04',
    timestamp: '2026-11-30T17:19:12+07:00',
    userFullName: 'Lê Hoàng Nam',
    department: 'Ban Giám đốc',
    agentName: 'Trợ lý ban giám đốc',
    providerName: 'OpenAI',
    modelName: 'OpenAI GPT',
    applicationName: 'V-eSign',
    inputTokens: 2150,
    outputTokens: 780,
    latencyMs: 2140,
    estimatedCostVnd: 135,
    status: 'success',
  },
  {
    id: 'ailog-05',
    timestamp: '2026-11-30T16:40:09+07:00',
    userFullName: 'Đặng Minh Tuấn',
    department: 'Quản lý Chất lượng & ISO',
    agentName: 'Trợ lý văn bản',
    providerName: 'Anthropic Claude',
    modelName: 'Claude',
    applicationName: 'V-eSign',
    inputTokens: 1280,
    outputTokens: 890,
    latencyMs: 2490,
    estimatedCostVnd: 125,
    status: 'success',
  },
  {
    id: 'ailog-06',
    timestamp: '2026-11-30T15:12:33+07:00',
    userFullName: 'Hoàng Gia Huy',
    department: 'Công nghệ thông tin',
    agentName: 'Trợ lý IT',
    providerName: 'Custom AI Provider',
    modelName: 'Multilingual RAG Embedding',
    applicationName: 'V-IT',
    inputTokens: 520,
    outputTokens: 0,
    latencyMs: 5000,
    estimatedCostVnd: 0,
    status: 'error',
  },
  {
    id: 'ailog-07',
    timestamp: '2026-11-30T11:25:18+07:00',
    userFullName: 'Ngô Bích Ngọc',
    department: 'Tài chính Kế toán',
    agentName: 'Trợ lý ban giám đốc',
    providerName: 'OpenAI',
    modelName: 'OpenAI GPT',
    applicationName: 'V-AI Workspace',
    inputTokens: 180,
    outputTokens: 0,
    latencyMs: 45,
    estimatedCostVnd: 0,
    status: 'blocked',
  },
];

export const INITIAL_AUDIT_LOGS: AuditLogItem[] = [
  {
    id: 'aud-01',
    timestamp: '2026-12-01T08:15:02+07:00',
    actorName: 'Nguyễn Minh Quản Trị',
    actorUsername: 'admin',
    actorRole: 'System Administrator',
    module: 'Xác thực',
    action: 'LOGIN_OTP_SUCCESS',
    targetName: 'Cổng quản trị V-AI',
    ipAddress: '10.10.12.25',
    status: 'success',
    details: 'Đăng nhập xác thực 2 lớp OTP thành công (Mô phỏng môi trường phát triển).',
  },
  {
    id: 'aud-02',
    timestamp: '2026-11-30T19:10:44+07:00',
    actorName: 'Hoàng Gia Huy',
    actorUsername: 'kythuat.it',
    actorRole: 'AI Administrator',
    module: 'Kho tri thức',
    action: 'REINDEX_KNOWLEDGE_BASE',
    targetName: 'Tài liệu kỹ thuật IT (KB_IT_TECH)',
    ipAddress: '10.10.12.48',
    status: 'success',
    details: 'Thực hiện lập chỉ mục lại 31 tài liệu (1.510 chunks).',
  },
  {
    id: 'aud-03',
    timestamp: '2026-11-30T16:45:19+07:00',
    actorName: 'Hoàng Gia Huy',
    actorUsername: 'kythuat.it',
    actorRole: 'AI Administrator',
    module: 'AI Providers',
    action: 'TEST_PROVIDER_CONNECTION',
    targetName: 'Anthropic Claude',
    ipAddress: '10.10.12.48',
    status: 'warning',
    details: 'Kiểm tra kết nối thành công nhưng độ trễ cao (1.920ms).',
  },
  {
    id: 'aud-04',
    timestamp: '2026-11-30T11:25:18+07:00',
    actorName: 'Ngô Bích Ngọc',
    actorUsername: 'ketoan.vien',
    actorRole: 'Employee',
    module: 'Phân quyền RBAC',
    action: 'ACCESS_DENIED_AGENT',
    targetName: 'Trợ lý ban giám đốc (VAI_EXECUTIVE)',
    ipAddress: '10.10.24.109',
    status: 'denied',
    details: 'Từ chối truy cập do vai trò Employee không nằm trong danh sách Allowed Roles.',
  },
  {
    id: 'aud-05',
    timestamp: '2026-11-29T15:08:11+07:00',
    actorName: 'Đặng Minh Tuấn',
    actorUsername: 'chuyenvien.qa',
    actorRole: 'Knowledge Manager',
    module: 'Prompts',
    action: 'UPDATE_PROMPT_TEMPLATE',
    targetName: 'ESIGN_PROPOSAL_DRAFT (v1.5)',
    ipAddress: '10.10.18.62',
    status: 'success',
    details: 'Cập nhật biến ngân sách dự kiến trong mẫu tờ trình V-eSign.',
  },
  {
    id: 'aud-06',
    timestamp: '2026-11-28T09:05:30+07:00',
    actorName: 'Nguyễn Minh Quản Trị',
    actorUsername: 'admin',
    actorRole: 'System Administrator',
    module: 'Ngân sách',
    action: 'UPDATE_BUDGET_POLICY',
    targetName: 'Ngân sách AI toàn hệ thống Vinh Gia',
    ipAddress: '10.10.12.25',
    status: 'success',
    details: 'Thiết lập hạn mức mặc định 500.000 VNĐ/tháng và chế độ tự động chuyển Flash-Lite khi vượt ngưỡng.',
  },
];

export const INITIAL_SYSTEM_SETTINGS: SystemSettingsConfig = {
  organizationName: 'Công ty Cổ phần Vinh Gia',
  platformName: 'Vinh Gia AI Hub',
  shortName: 'V-AI',
  defaultLanguage: 'vi-VN',
  timezone: 'Asia/Ho_Chi_Minh',
  defaultModelSelector: 'auto',
  defaultAgentCode: 'VAI_GENERAL',
  sessionTimeoutMinutes: 60,
  requireOtpOnLogin: true,
  enableRagCitations: true,
  enableFileAttachments: true,
  maxAttachmentSizeMb: 15,
  retentionDays: 180,
  allowFeedbackCollection: true,
  maintenanceMode: false,
  updatedAt: '2026-11-28T08:00:00+07:00',
};
