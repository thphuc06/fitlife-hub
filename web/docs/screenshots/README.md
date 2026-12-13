# Ảnh chụp giao diện

Thư mục này cố ý không chứa ảnh, để gói mã nguồn nhẹ. Bộ ảnh đại diện của bản đã tinh chỉnh giao diện (Preview Mode, dữ liệu mẫu) được giao riêng trong `FitLifeHub_Web_Refined_Screenshots.zip`, kèm bảng mô tả từng ảnh.

Để tự chụp lại toàn bộ màn hình ở 9 viewport:

```bash
npm run build
node tests/visual/preview-server.mjs
# ở một terminal khác
npm run shots
```

`tests/visual/preview-server.mjs` chạy Preview Mode với đồng hồ của dữ liệu mẫu giữ ở 10:30 hôm nay, để ảnh luôn có buổi cần ghi kết quả và buổi sắp tới dù chạy lệnh vào giờ nào. Ảnh được lưu vào `tests/visual/output/` (thư mục này nằm trong `.gitignore`).

Đây là ảnh chụp trang thật do Chromium dựng với viewport mô phỏng, không phải mockup, và không phải Safari hay thiết bị thật. Ảnh cả trang được chụp bằng cách kéo dài viewport tới hết chiều cao tài liệu thay cho chế độ `fullPage` của Playwright, vì chế độ đó dựng sai cỡ chữ tính theo bề rộng viewport.

Bản v2 chưa có ảnh mới do không cài được dependency trong môi trường chỉnh sửa. Để chụp riêng slogan và hộp thoại hủy HLV, chạy `ONLY=landing,trainer-cancel npm run shots` với preview-server đang chạy.
