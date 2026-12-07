# FitLife Hub

Đồ án môn Cơ sở dữ liệu nâng cao (HCMUS): hệ thống quản lý phòng gym/fitness **FitLife Hub**, dùng **MS SQL Server** làm CSDL và một web đơn giản để demo.

## Thứ tự chạy script

Chạy trong SQL Server (SSMS / Azure Data Studio) theo đúng thứ tự:

| Bước | File | Nội dung |
|------|------|----------|
| 1 | `sql/01_create.sql` | Tạo database, bảng |
| 2 | `sql/02_constraints.sql` | Ràng buộc (PK, FK, CHECK, ...) |
| 3 | `sql/03_triggers.sql` | Trigger |
| 4 | `sql/04_views.sql` | View |
| 5 | `sql/05_seed/` | Dữ liệu mẫu |
| 6 | `sql/06_procedures/` | Stored procedure |
| 7 | `sql/07_indexes.sql` | Index |
| 8 | `sql/08_partition.sql` | Partition |

`sql/09_measure.sql` dùng để đo hiệu năng (`SET STATISTICS IO, TIME ON`, gọi SP từng kịch bản). Chạy **trước** và **sau** `07_indexes.sql` để so sánh.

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
│   ├── 05_seed/
│   ├── 06_procedures/
│   ├── 07_indexes.sql
│   ├── 08_partition.sql
│   └── 09_measure.sql
└── web/                 # xem web/README.md
```

## Phân công

| Phần | Người phụ trách |
|------|-----------------|
| `sql/` (01 – 07, 09_measure) | Phúc |
| `sql/08_partition.sql` | Nguyên |
| `web/` | Nguyên |
