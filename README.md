# FitLife Hub

Đồ án môn Cơ sở dữ liệu nâng cao (HCMUS): hệ thống quản lý phòng gym/fitness **FitLife Hub**, dùng **MS SQL Server** làm CSDL và một web đơn giản để demo.

## Thứ tự chạy script

Chạy trong SQL Server (SSMS) theo đúng thứ tự. Đo baseline **trước** khi cài ràng buộc Nhóm 2, 3 và chỉ mục, sau đó đo lại để so sánh.

| Bước | File                            | Nội dung                                                                                                                       |
| ---- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| 1    | `sql/01_create.sql`             | Database, kiểu miền giá trị (domain), 27 bảng, PK, FK, CHECK, UNIQUE, DEFAULT (ràng buộc Nhóm 1)                               |
| 2    | `sql/04_views.sql`              | View báo cáo                                                                                                                   |
| 3    | `sql/05_seed/seed.sql`          | Sinh dữ liệu "sau 1 năm"; kiểm tra bằng `sql/05_seed/kiem_tra_seed.sql`                                                        |
| 4    | `sql/06_procedures.sql`         | Stored procedure cho 8 kịch bản và ràng buộc Nhóm 4                                                                            |
| 5    | `sql/09_measure.sql`            | Đo baseline (`@GiaiDoan = N'Baseline'`)                                                                                        |
| 6    | `sql/02_constraints.sql`        | Filtered Unique Index (ràng buộc Nhóm 2)                                                                                       |
| 7    | `sql/03_triggers.sql`           | Trigger (ràng buộc Nhóm 3)                                                                                                     |
| 8    | `sql/07_indexes.sql`            | Chỉ mục tối ưu truy vấn                                                                                                        |
| 9    | `sql/09_measure.sql`            | Đo lại (`@GiaiDoan = N'Sau tối ưu'`), so sánh với baseline                                                                     |
| 10   | `sql/10_kiem_chung.sql`         | Kiểm chứng tính đúng (VĐ1–VĐ5 và các trigger tiêu biểu TC-xx); mọi thao tác ghi đều ROLLBACK                                   |
| 11   | `sql/11_test_dat_dong_thoi.sql` | VĐ2: hai cửa sổ SSMS đặt cùng một suất PT cùng lúc (chạy tay theo hướng dẫn đầu file)                                          |
| 12   | `sql/08_partition.sql`          | Phân vùng `LUOT_CHECK_IN`; đo lại `sql/09_measure.sql` với các nhãn `N'Chỉ index'`, `N'Chỉ partition'`, `N'Index + Partition'` |

`sql/09_measure.sql` gọi các stored procedure của từng kịch bản, xóa bộ đệm trước mỗi lần đo, chạy thao tác ghi trong giao dịch rồi ROLLBACK, và lưu logical reads, CPU, thời gian vào bảng `KQ_DO_HIEU_NANG`.

## Chạy web demo

Web gọi các Stored Procedure trong `sql/06_procedures.sql`, nên cần tạo database theo bảng trên (ít nhất bước 1–4; nên chạy cả 6–8). Cần Node.js 20.19+ hoặc 22.12+.

```powershell
cd web
npm ci
Copy-Item .env.example .env    # điền DB_PASSWORD, giữ DATA_MODE=database
npm run db:check               # chỉ đọc; không được còn dòng LỆCH hoặc LỖI
npm run dev                    # mở http://localhost:5173
```

Web đăng nhập SQL Server bằng SQL login qua TCP cổng 1433. SQL Server cài trên Windows mặc định chỉ bật Windows Authentication và tắt TCP: cách bật xem `web/README.md`, mục 3.0. Không có SQL Server thì chạy `npm run dev:preview` để xem giao diện bằng dữ liệu mẫu (có nhãn "Dữ liệu mẫu", không gọi CSDL).

## Cấu trúc thư mục

```
fitlife-hub/
├── README.md
├── .gitignore
├── sql/
│   ├── 01_create.sql
│   ├── 02_constraints.sql
│   ├── 03_triggers.sql
│   ├── 04_views.sql
│   ├── 05_seed/         # seed.sql, kiem_tra_seed.sql
│   ├── 06_procedures.sql
│   ├── 07_indexes.sql
│   ├── 08_partition.sql
│   ├── 09_measure.sql
│   ├── 10_kiem_chung.sql
│   └── 11_test_dat_dong_thoi.sql
└── web/                 # xem web/README.md
```

## Phân công

| Phần                      | Người phụ trách |
| ------------------------- | --------------- |
| `sql/` (01 – 07, 09 – 11) | Phúc            |
| `sql/08_partition.sql`    | Nguyên          |
| `web/`                    | Nguyên          |