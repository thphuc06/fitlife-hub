# FitLife Hub – Web

Người phụ trách: Nguyên.

Web đơn giản kết nối SQL Server để demo các chức năng của đồ án.

## Kết nối SQL Server

- Web đọc thông tin kết nối từ **biến môi trường**, không hard-code trong source.
- Chuỗi kết nối đặt trong file `.env` (đã được `.gitignore`, **không commit**).
- Sao chép `.env.example` thành `.env` rồi điền giá trị thật:

```
cp .env.example .env
```

Các biến cần có xem trong `.env.example`.
