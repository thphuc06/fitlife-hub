# FitLife Hub — Final v5: Carbon Performance + Warm Off-white

Nền tảng: `FitLifeHub_Web_Final_v4.zip`. Phạm vi duy nhất: bảng màu khu vực quản lý theo phương án Carbon Performance đã được chọn, kết hợp nền Warm Off-white. Giữ nguyên toàn bộ bố cục, thuật ngữ, điều hướng, bảng, biểu đồ, bộ lọc, công thức, dữ liệu và chức năng v4.

## Màu sắc

| Vai trò | Màu |
|---|---|
| KPI dẫn đầu / điều hướng đang chọn | Carbon `#171717` |
| Đầu bảng / chuỗi biểu đồ chính | Graphite `#383838` |
| Màu nhận diện / chuỗi biểu đồ phụ / điểm nhấn | Crimson `#B32435` |
| Đường nhấn phụ | Titanium `#858589` |
| Viền | Silver `#DCDCDD` |
| Nền chính, tiêu đề và ghi chú panel | Warm Off-white `#F6F5F1` |
| Bề mặt nội dung | White `#FFFFFF` |
| Dòng xen kẽ | `#F1F1F2` |
| Cảnh báo | Chữ `#9A1E2D`, nền `#FBEAEC` |
| Đủ hàng / nhãn trung tính | Graphite trên xám nhạt, kèm nội dung chữ |

Loại bỏ lớp màu xanh navy, teal và amber dùng cho báo cáo quản lý ở v4; giữ các màu hạng Silver, Gold, Platinum vì mang ý nghĩa riêng. Biểu đồ doanh thu dùng graphite và crimson, giữ nguyên chú giải và bảng dữ liệu. Chú thích, nhãn phạm vi, tiêu đề nhóm sidebar được phối lại theo cùng hệ màu. Không đổi token toàn cục: các thay đổi CSS đều giới hạn trong `.management`. Hai thay đổi JSX chỉ là tham chiếu màu của biểu đồ sức chứa và nền vòng phân bổ hạng.

## Kiểm tra

- 78/78 bài kiểm thử độc lập (38 frontend + 40 backend không cần dependency ngoài) đạt.
- Kiểm tra cú pháp CSS bằng tinycss2, hai tệp JSX bằng TypeScript transpileModule: không lỗi.
- Tương phản tĩnh: chữ trắng/Graphite 11,73:1; trắng/Carbon 17,93:1; chữ phụ/nền Warm Off-white 5,60:1; chữ cảnh báo/nền cảnh báo 6,96:1; Crimson/nền biểu đồ 6,25:1. Không phải chứng nhận WCAG toàn bộ ứng dụng.
- `npm ci --offline` không thực hiện được do Vite 8.4.2 không có trong cache (ENOTCACHED). Không đổi dependency/lockfile. Chưa xác minh build toàn bộ, kiểm thử HTTP đầy đủ, trình duyệt thật, screenshot hoặc SQL Server thật.
- So sánh trực tiếp với ZIP v4: chỉ sửa `client/src/styles/reports.css`, `client/src/features/management/reports/OperationsPage.jsx`, `client/src/features/management/reports/MembersPage.jsx`; thêm báo cáo này. Không sửa các tệp khác.

Chạy tại thư mục web: `npm ci && npm test && npm run build && npm run dev:preview`. Kiểm tra giao diện quản lý trước khi sử dụng Database Mode. Không thực hiện Partition, không commit/push, không sửa SQL.
