# FitLife Hub — Final v2: Brand & Trainer Cancellation

Ngày: 12/12/2026. Nền tảng: `FitLifeHub_Web_Final_Refined.zip` (bản Claude bàn giao). Phạm vi: chỉ `web/`; 27 Stored Procedure riêng biệt, không sửa SQL, không commit/push, không triển khai Partition.

## 1. Thay đổi đã thực hiện

| Hạng mục | Thay đổi |
|---|---|
| Slogan | Mỗi chuyển động, một bước tiến. Đồng bộ hero, document title, footer; giữ font, logo, dải đỏ 12°, bộ ba thẻ và GSAP. |
| Mô tả hero | Gym, Yoga, Spa và huấn luyện cá nhân. Tìm nhịp tập luyện phù hợp với bạn tại FitLife Hub. |
| Bố cục | Giảm kích thước tiêu đề desktop, điều chỉnh line-height và cỡ chữ theo viewport; hai dòng ở desktop, cho phép ngắt dòng trên màn hình hẹp. Chưa xác nhận bằng trình duyệt. |
| HLV | Nút Hủy lịch ở lịch ngày/tuần, dialog xác nhận ngày/giờ/hội viên/chi nhánh, cảnh báo hủy muộn, thông báo kết quả, làm mới dữ liệu. |
| API | POST `/api/trainer/appointments/:id/cancel`, body `{date: 'YYYY-MM-DD'}`; vai trò trainer và CSRF hiện có. Xác minh lịch chính chủ với `usp_LichDayHLV`, gán `BenHuy = 'HLV'`, gọi `usp_HuyLichPT`. |
| Cache | Invalidate cache quyền sở hữu gói của hội viên khi hủy thành công; frontend làm mới truy vấn lịch, hội viên và quản lý. Phiên khác cập nhật khi truy vấn lại, không có push. |
| Preview | Ghi thời điểm hủy nội bộ; trả buổi và giữ chỗ theo fixture hiện có; báo cáo hiệu suất cộng số hủy/hủy muộn mới vào baseline minh họa. |
| Hội viên | Lịch sử hiển thị rõ Huấn luyện viên hủy khi SP trả `BenHuy = HLV`. Không tự dựng thời điểm hủy hoặc notification. |
| Tài liệu | API Contract, Feature Coverage, Design System, Demo Guide, README được đồng bộ. Báo cáo các phiên bản trước giữ làm lịch sử. |

## 2. Căn cứ và giới hạn nghiệp vụ

- [Báo cáo giai đoạn 2](https://docs.google.com/document/d/1r3LEn-n0nfwkDGGlegiyoCOH-bdMZgS1/edit): QT-PT-03, CN-PT-04, BR-PT-15/20/21/22/32/35/37. HLV hủy lịch Đã đặt trước giờ bắt đầu. Dưới 12 giờ là hủy muộn; đúng 12 giờ không tính muộn. Gói được trả buổi nhưng khung giờ vẫn giữ chỗ.
- [SQL chính thức](https://github.com/thphuc06/fitlife-hub/blob/68392e4120260aa761f0e98ed9f56f8d3f9d9ee3/sql/06_procedures.sql): `usp_HuyLichPT` xác nhận trạng thái và thời gian, cập nhật `BenHuy`, `ThoiDiemHuy`, `GiuChoHLV`. SP không kiểm tra người gọi nên service đọc `usp_LichDayHLV` theo MaHLV của phiên và ngày tập trước khi ghi. `usp_LichDayHLV` loại lịch đã hủy. `usp_LichSuBuoiPT` trả `BenHuy`, không trả `ThoiDiemHuy`. `usp_HieuSuatHLV` thống kê theo tháng ngày tập và mốc dưới 12 giờ.
- Gợi ý hủy/hủy muộn dựa trên đồng hồ ở thời điểm tải lịch; SQL Server vẫn là nơi quyết định cuối cùng, nhất là khi dữ liệu thay đổi hoặc người dùng giữ dialog lâu. Không có xác thực thương mại: chỉ chạy trong môi trường demo tin cậy.
- Thông báo chủ động tới hội viên khi bị HLV/hệ thống hủy là yêu cầu nghiệp vụ, nhưng chưa có cơ chế thông báo/SP thích hợp. Lịch sử chỉ hỗ trợ nhận biết sau khi tải lại.

## 3. Phạm vi giữ nguyên ngoài v2

| Nghiệp vụ | Kết luận |
|---|---|
| CN-CN-08: HLV xem hoa hồng riêng | `usp_HoaHongPT(Nam, Thang)` trả MaHLV, MaCN, SoBuoiHoanThanh, HoaHong. Có thể tái sử dụng; backend phải lọc theo MaHLV phiên trước khi gửi. Chỉ phân tích, chưa triển khai theo phạm vi được duyệt. |
| QT-PT-03: Quản lý hủy hộ HLV | Có thể dùng SP lịch dạy để xác minh lịch, chi nhánh, rồi SP hủy với BenHuy=HLV; cần cơ chế xác thực đúng chi nhánh quản lý. Chưa triển khai. |
| QT-PT-02: HLV đặt hộ | Cần luồng tra cứu gói/hội viên và kiểm soát phân quyền; chưa triển khai. |
| Đăng ký hội viên; quản trị ca/gói/chi nhánh/kho/nhân sự; bán hàng/thanh toán | Thuộc phạm vi hệ thống rộng hơn. Không mở rộng website ngoài handoff 27 SP. |
| Tác vụ nền | Đã đọc cây thư mục, README và các script SQL của commit 68392e4. Không thấy cấu hình SQL Server Agent/job/cron cho `usp_ChotLichPTCuoiNgay`, `usp_XetHangDauNgay`, `usp_NapThongKeLapDay`, `usp_NapThongKeDoanhThu`. Có thể nhóm cấu hình ngoài repo; cần hỏi Phúc, không tự thêm scheduler. |

## 4. Kiểm thử thực hiện trong v2

Môi trường Linux, Node v22.16.0, npm 10.9.2. Không có SQL Server. Registry npm không phân giải được DNS (EAI_AGAIN); `npm ci` không hoàn thành. Không thay đổi dependency hoặc lockfile để tránh gây lệch bản gốc.

| Kiểm tra | Kết quả |
|---|---|
| Frontend unit test (node --test) | 35/35 đạt. Không cần React runtime cho những test này. |
| Backend độc lập | 34/34 đạt (27 test cũ có thể chạy không cần dependency và 7 test mới HLV hủy). |
| Test HLV hủy | Trên/đúng/dưới 12 giờ, quyền sở hữu và sai ngày, đã đến giờ, trạng thái không hợp lệ, RETURN 1, hoàn lại buổi, giữ chỗ, báo cáo hủy muộn, hủy hội viên, đổi lịch thất bại giữ lịch cũ và ghi kết quả. |
| HTTP test | Đã bổ sung test route hủy: role, CSRF, ngày, chống giả mạo BenHuy, quyền sở hữu. Chưa chạy được do thiếu supertest/express. |
| `npm test` | Chưa đạt điều kiện chạy toàn bộ: 34 test backend chạy đạt, 4 file HTTP test lỗi nạp module supertest. Frontend được chạy riêng và đạt 35/35. |
| Cú pháp JS/JSX | 112 file được phân tích bằng TypeScript parser: 0 lỗi cú pháp. Không phải build/typecheck toàn bộ. |
| SQL source check | 27/27 tên SP/tham số/tên cột khớp, dùng cùng quy tắc đối chiếu văn bản như `sql:check` với nội dung lấy từ GitHub ở commit 68392e4. Không chạy chính lệnh npm run sql:check trong container vì thiếu dotenv và không có SQL checkout local. |
| `npm run build` | Chưa chạy được: vite không được cài. |
| `npm audit` | Chỉ thử offline; kết quả 0 không phải kết quả audit trực tuyến đáng tin cậy. Cần chạy lại. |
| Screenshot/visual | Chưa thể render bản v2 vì dependency chưa cài được. Không dùng ảnh cũ hoặc ảnh mockup để giả làm screenshot v2. Đã thêm scenario `trainer-cancel` trong script chụp ảnh. |
| SQL Server thật / Safari / iPad / iPhone | Chưa kiểm chứng. |

**Tổng test độc lập thực sự đã chạy và đạt: 69 (35 frontend + 34 backend).** Không cộng kết quả test cũ do Claude báo cáo vào số này. Không coi test Preview là bằng chứng SQL Server thực thi đúng.

## 5. Chạy trên Mac và nghiệm thu

Giải nén ZIP mới vào một thư mục riêng, tránh chạy nhầm bản Refined. Trong Finder kéo đúng thư mục `web` chứa `package.json` vào Terminal sau lệnh `cd `.

```bash
npm ci && npm test && npm run build && npm run dev:preview
```

Mở http://localhost:5173. Kiểm tra slogan mới và đăng nhập HLV NV0003, chế độ Tuần, chọn lịch chưa đến giờ. Ví dụ fixture 1001 có lịch sau ngày khởi tạo 2 ngày lúc 07:00. Hủy và đối chiếu hội viên 1001, gói còn buổi, lịch sử và báo cáo hiệu suất. Với Database Mode, chỉ chạy trên CSDL cá nhân; làm theo README, `npm run db:check` trước khi thử thao tác ghi. Nếu đã có bản web khác đang chạy thì Ctrl+C ở Terminal cũ trước.

Để lấy ảnh bản v2, sau khi cài dependency và build:

```bash
node tests/visual/preview-server.mjs
# terminal thứ hai, cùng thư mục web
ONLY=landing,trainer-cancel npm run shots
```

Ảnh ở `tests/visual/output/`. Server chụp dùng đồng hồ cố định 10:30 để có cả lịch sắp tới và lịch hủy muộn. Chrome cần có trên máy. Không sử dụng ảnh Refined làm bằng chứng v2.

## 6. Kết luận

Đã cài đặt các thay đổi bắt buộc của prompt v2 trong source, giữ nguyên 27 SP và các chức năng cũ. Chưa thể kết luận bản v2 build/chạy giao diện thành công trên máy người dùng cho tới khi cài dependency và thực hiện smoke test; tích hợp SQL Server vẫn chờ kiểm chứng. Không thay đổi source SQL hoặc repository nhóm.
