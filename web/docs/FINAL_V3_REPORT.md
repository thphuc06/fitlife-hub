# FitLife Hub — Final v3

## Phạm vi
Kế thừa nguyên bản `FitLifeHub_Web_Final_v2.zip`. Chỉ sửa phần Thu nhập PT của HLV và điều hướng Quản lý, cùng tài liệu/test liên quan. Giữ nguyên SQL, 27 SP riêng biệt, package.json, lockfile, slogan, các portal, quyền truy cập demo, chức năng hủy lịch v2. Không Partition, không commit/push.

## Thu nhập PT (CN-CN-08, QT-CN-05)
- Menu `Thu nhập PT`, route `/hlv/thu-nhap`, tiêu đề `Thu nhập từ PT`.
- Chọn tháng/năm, mặc định theo đồng hồ hệ thống. Hiển thị thu nhập tháng, số buổi đã hoàn thành, bảng theo chi nhánh; biểu đồ chỉ hiện khi có nhiều chi nhánh.
- Thu nhập ở đây là khoản hoa hồng theo buổi PT hoàn thành, không phải lương cơ bản, tip hay tiền thưởng. Không thay đổi công thức SQL.
- GET `/api/trainer/earnings?year=&month=` chỉ cho role trainer; backend lấy mã HLV từ session, gọi `usp_HoaHongPT` và lọc trước khi trả dữ liệu. Tổng gộp các dòng đã lọc. Không trả mã, tên hoặc thu nhập của HLV khác. Query key chứa mã HLV và kỳ. Danh bạ chi nhánh dùng cơ chế hiện có, fallback mã nếu không tra được tên.
- Preview dùng chính báo cáo minh họa hiện có của quản lý (số liệu tổng hợp fixture chưa liên động đầy đủ với thao tác ghi buổi). Database Mode sử dụng SP thật, chưa xác minh runtime. Demo Access vẫn không phải xác thực bằng mật khẩu; chỉ dùng local/mạng tin cậy.

## Sidebar quản lý
- Giữ đủ 7 báo cáo và Tổng quan; ba nhóm Kinh doanh, Vận hành, Con người có nền beige, chữ đậm, khoảng cách và liên kết con thụt lề. Mục đang chọn có nền mực/vạch đỏ.
- Mục con `Vận hành` đổi nhãn điều hướng thành `Ra vào và lấp đầy` để không trùng tên nhóm; route và nội dung báo cáo giữ nguyên.
- Dưới 1024px, dùng select với optgroup thay dải cuộn ngang. Không tạo thêm chức năng báo cáo hoặc SP.

## Kiểm thử thực tế
- Node 22.16.0: 35/35 frontend unit tests; 40/40 backend tests không cần dependency ngoài, gồm 6 test v3 (lọc chính chủ, nhiều chi nhánh, đổi HLV, dữ liệu rỗng, lỗi SP, fixture/gateway, validation và middleware). Tổng 75/75.
- TypeScript parser: 114 tệp JS/JSX/MJS, không lỗi cú pháp; PostCSS parse hai tệp CSS sửa đổi thành công.
- Thêm HTTP test cho endpoint earnings và visual/tap test cho trang mới. Chưa chạy các test này vì dependency không có sẵn; `npm ci --offline` trả ENOTCACHED đối với Vite 8.4.2. Chưa chạy full npm test/build/audit, browser, Safari hoặc SQL Server thật. Không tuyên bố đã render screenshot.
- Trên Mac: chạy `npm ci && npm test && npm run build && npm run dev:preview` trong thư mục web, đăng nhập NV0003/NV0008; thử đổi kỳ, đổi tài khoản, kiểm tra sidebar quản lý trên laptop và mobile. NV0010 là tài khoản trong fixture báo cáo có hai chi nhánh; có thể dùng để test phân bổ nếu đăng nhập được. Đối chiếu Database Mode với EXEC usp_HoaHongPT lọc đúng mã HLV.
