# FEATURE_COVERAGE — FitLife Hub

Bảng đối chiếu 27 Stored Procedure mà website gọi (24 bắt buộc, 3 hỗ trợ đã duyệt) với màn hình, endpoint, adapter và trạng thái kiểm chứng. Nguồn đối chiếu: `sql/06_procedures.sql` tại commit `4f9237a` của `thphuc06/fitlife-hub`; file này không đổi ở commit `68392e4`, commit mới nhất của `main` tại thời điểm bàn giao. Website không gọi Stored Procedure nào ngoài 27 mục này.

**Cập nhật v2 (12/12/2026):** thêm thao tác HLV hủy lịch bằng SP hiện có (dòng 8). Trạng thái kiểm thử cũ phản ánh bản Refined; v2 có 7 test service Preview mới đã chạy, còn kiểm thử HTTP và trình duyệt chờ chạy lại. Xem `FINAL_V2_REPORT.md`.

## 1. Cách đọc các cột trạng thái

| Cột | Giá trị | Ý nghĩa |
|---|---|---|
| Giao diện | Hoàn chỉnh | Có màn hình, đủ trạng thái đang tải, rỗng, lỗi và thử lại; đã mở bằng trình duyệt ở Preview Mode và chụp ảnh |
| Kiểm thử Preview | Đạt (n) | n bài kiểm thử tự động của tầng web liên quan trực tiếp, chạy trên dữ liệu minh họa và đều đạt. Đây không phải kiểm thử Stored Procedure |
| Đối chiếu mã nguồn SQL | Khớp | `npm run sql:check` tìm thấy định nghĩa, đủ tham số và đủ tên cột website dùng trong `06_procedures.sql`. Đối chiếu theo văn bản, không chạy SQL |
| Chạy trên SQL Server | Chưa chạy | Chưa có lần gọi nào tới SQL Server thật. Môi trường xây dựng không có SQL Server; việc này cần làm trên máy cá nhân bằng `npm run db:check` và thao tác trực tiếp |

Cả 27 dòng có cùng giá trị ở hai cột cuối: **Khớp** và **Chưa chạy**. Hai cột này không lặp lại trong bảng để bảng dễ đọc.

## 2. Hội viên (11 Stored Procedure)

Backend lấy `MaHV` từ phiên ở mọi endpoint của nhóm này. Adapter: `server/src/services/memberService.js`.

| # | Stored Procedure | Màn hình | Endpoint | Hàm adapter | Giao diện | Kiểm thử Preview | Giới hạn đã biết |
|---|---|---|---|---|---|---|---|
| 1 | `usp_XemHangVaGoi` | Tổng quan (thẻ thành viên, tiến trình hạng), Gói tập; kiểm tra mã ở trang Đăng nhập | `GET /api/member/profile`; `POST /api/session/member` | `loadProfile`, `authService.verifyMember` | Hoàn chỉnh | Đạt | Không trả tên huấn luyện viên phụ trách gói PT |
| 2 | `usp_LichPTSapToi` | Lịch PT, Tổng quan | `GET /api/member/pt/appointments` | `getUpcoming` | Hoàn chỉnh | Đạt | Không trả `MaHD`, `STT` của gói: đổi lịch phải suy ra gói (dòng 6) |
| 3 | `usp_LichSuBuoiPT` | Lịch sử, tab Buổi PT | `GET /api/member/pt/history` | `getHistory` | Hoàn chỉnh | Đạt | Có bên hủy, không có thời điểm hủy; v2 diễn đạt rõ HLV hủy |
| 4 | `usp_LichSuCheckIn` | Lịch sử, tab Check-in | `GET /api/member/check-ins` | `getCheckIns` | Hoàn chỉnh | Đạt | |
| 5 | `usp_TraCuuHoaDon` | Hóa đơn | `GET /api/member/invoices` | `getInvoices`, `getInvoiceDetail` | Hoàn chỉnh | Đạt | `@MaHV` luôn do backend gán; các bộ lọc theo chi nhánh và nhân viên của SP không được mở cho hội viên |
| 6 | `usp_XemSuatTrong` | Đặt lịch, Đổi lịch | `GET /api/member/pt/slots`; `GET /api/member/pt/appointments/:id/reschedule-options` | `getSlots`, `getRescheduleOptions` | Hoàn chỉnh | Đạt | Hội viên có nhiều gói PT cùng lúc: đổi lịch ở chế độ "chưa xác định được gói", không hiển thị suất trống |
| 7 | `usp_DatLichPT` | Đặt lịch | `POST /api/member/pt/appointments` | `book` | Hoàn chỉnh | Đạt | Lời từ chối không kèm lý do cụ thể |
| 8 | `usp_HuyLichPT` | Lịch PT hội viên; lịch dạy HLV và hộp thoại hủy | `POST /api/member/pt/appointments/:id/cancel`; `POST /api/trainer/appointments/:id/cancel` | `member.cancel`, `trainer.cancel` | Đã cài đặt | Member: Đạt ở Refined; HLV: test service Preview đạt, HTTP/UI chờ chạy | `@BenHuy` do backend gán cứng theo endpoint. HLV kiểm tra lịch chính chủ qua `usp_LichDayHLV` |
| 9 | `usp_DoiLichPT` | Đổi lịch | `POST /api/member/pt/appointments/:id/reschedule` | `reschedule` | Hoàn chỉnh | Đạt | Đúng một lời gọi cho mỗi lần đổi; không tách thành hủy rồi đặt |
| 10 | `usp_DanhGiaBuoiPT` | Lịch sử, hộp thoại đánh giá | `POST /api/member/pt/appointments/:id/review` | `review` | Hoàn chỉnh | Đạt | |
| 11 | `usp_XemChiTietHoaDon` (hỗ trợ) | Chi tiết hóa đơn | `GET /api/member/invoices/:id` | `getInvoiceDetail` | Hoàn chỉnh | Đạt | SP không kiểm tra chủ hóa đơn: backend xác nhận quyền sở hữu qua `usp_TraCuuHoaDon` trước khi gọi |

Kiểm thử liên quan: `server/test/member.api.test.js` (17 bài, gồm phiên, CSRF, quyền sở hữu, đặt, hủy, đổi, đánh giá, tách vai trò, và lỗi trùng khóa khi hai yêu cầu cùng đặt một suất).

## 3. Huấn luyện viên (2 Stored Procedure riêng + 1 SP dùng chung)

Backend lấy `MaHLV` từ phiên. Adapter: `server/src/services/trainerService.js`.

| # | Stored Procedure | Màn hình | Endpoint | Hàm adapter | Giao diện | Kiểm thử Preview | Giới hạn đã biết |
|---|---|---|---|---|---|---|---|
| 12 | `usp_LichDayHLV` | Lịch dạy, chế độ Ngày và Tuần | `GET /api/trainer/schedule`; `GET /api/trainer/schedule/week` | `getDay`, `getWeek` | Hoàn chỉnh | Đạt | SP trả một ngày mỗi lần: lịch tuần là bảy lời gọi. SP không trả thông tin check-in của hội viên |
| 13 | `usp_GhiKetQuaBuoiPT` | Lịch dạy, hộp thoại ghi kết quả | `POST /api/trainer/appointments/:id/result` | `recordResult` | Hoàn chỉnh | Đạt | Lời từ chối không kèm lý do: giao diện liệt kê toàn bộ điều kiện |

Thu nhập PT (v3) dùng lại dòng 23, căn cứ CN-CN-08; không tăng số SP. Thao tác hủy lịch dùng lại dòng 8 (không tăng số lượng SP riêng biệt). `server/test/trainer-cancel.test.js` kiểm tra 7 trường hợp ở tầng service.

Kiểm thử liên quan: `server/test/trainer.api.test.js` (11 bài ban đầu: mã HLV từ phiên, ngày rỗng, nhiều ngày, bảy lời gọi của tuần, ghi thành công, bị từ chối, lịch của HLV khác, giá trị sai, vai trò khác bị chặn).

## 4. Quản lý (12 Stored Procedure)

`MaCN` luôn là chi nhánh của phiên. Adapter: `server/src/services/managementService.js`. Tất cả là báo cáo chỉ đọc.

| # | Stored Procedure | Màn hình | Endpoint | Hàm adapter | Giao diện | Kiểm thử Preview | Giới hạn đã biết |
|---|---|---|---|---|---|---|---|
| 14 | `usp_CheckInTrongNgay` | Vận hành | `GET /api/management/operations/check-ins` | `getCheckIns` | Hoàn chỉnh | Đạt | Đếm lượt vào theo giờ, không phải số người đang có mặt |
| 15 | `usp_TyLeLapDay` | Vận hành; Tổng quan | `GET /api/management/operations/occupancy` | `getOccupancy` | Hoàn chỉnh | Đạt | Phụ thuộc bảng tổng hợp theo giờ; ngày chưa tổng hợp cho kết quả rỗng. Giá trị trên 100% được giữ nguyên |
| 16 | `usp_DoanhThuChiNhanh` | Doanh thu; Tổng quan | `GET /api/management/revenue/branch` | `getBranchRevenue` | Hoàn chỉnh | Đạt | Ba cấp tháng, quý, năm trộn trong một result set và không có thứ tự: backend tách và sắp xếp |
| 17 | `usp_SoSanhDoanhThu` | Doanh thu; danh bạ chi nhánh | `GET /api/management/revenue/comparison`; `GET /api/session/branches` | `getRevenueComparison`, `branchDirectory.load` | Hoàn chỉnh | Đạt | Được dùng thêm làm danh bạ chi nhánh vì chưa có SP tra cứu chi nhánh |
| 18 | `usp_SanPhamBanChay` | Hiệu quả bán hàng | `GET /api/management/sales/top-products` | `getTopProducts` | Hoàn chỉnh | Đạt | Tối đa 10 dòng, xếp theo số lượng bán; cận trên của SP không bao gồm |
| 19 | `usp_GoiDoanhThuCao` | Hiệu quả bán hàng | `GET /api/management/sales/top-packages` | `getTopPackages` | Hoàn chỉnh | Đạt | Tối đa 5 dòng, 6 tháng, toàn hệ thống; không có tham số để đổi |
| 20 | `usp_PhanBoHang` | Hội viên và Loyalty | `GET /api/management/members/tier-distribution` | `getTierDistribution` | Hoàn chỉnh | Đạt | Toàn hệ thống, không lọc theo chi nhánh |
| 21 | `usp_NhacGiaHan` | Hội viên và Loyalty | `GET /api/management/members/renewal-reminders` | `getRenewalReminders` | Hoàn chỉnh | Đạt | Hai result set không có thứ tự; có số điện thoại. Website không gửi tin nhắn và không gia hạn |
| 22 | `usp_BaoCaoTonKho` | Tồn kho; Tổng quan | `GET /api/management/inventory` | `getInventory` | Hoàn chỉnh | Đạt | Tìm và lọc chỉ trên các dòng đã tải |
| 23 | `usp_HoaHongPT` | Dịch vụ PT (quản lý); Thu nhập PT (HLV) | `GET /api/management/pt/commission`; `GET /api/trainer/earnings` | `management.getCommission`, `trainer.getEarnings` | Hoàn chỉnh | Quản lý: đạt ở Refined; HLV: service Preview đạt, HTTP/UI chờ chạy | SP trả toàn hệ thống; HLV chỉ nhận dòng chính chủ qua backend. Một dòng mỗi cặp HLV và chi nhánh. Không tính lương |
| 24 | `usp_HieuSuatHLV` | Dịch vụ PT; kiểm tra mã HLV | `GET /api/management/pt/trainer-performance`; `POST /api/session/trainer` | `getTrainerPerformance`, `authService.verifyTrainer` | Hoàn chỉnh | Đạt | Được dùng thêm để kiểm tra mã HLV khi chọn danh tính. Website không xếp loại huấn luyện viên |
| 25 | `usp_BaoCaoDieuChuyen` | Nhân sự | `GET /api/management/staff/transfers` | `getTransfers` | Hoàn chỉnh | Đạt | Chỉ liệt kê điều chuyển giữa hai chi nhánh có hiệu lực trong tháng. Website không duyệt và không thực hiện điều chuyển |

Kiểm thử liên quan: `server/test/management.api.test.js` (14 bài: cả 12 báo cáo, kết quả rỗng, tham số sai, hai result set, tỷ lệ trên 100%, tách ba cấp doanh thu, phân quyền).

## 5. Cửa kiểm soát (2 Stored Procedure hỗ trợ)

Công cụ mô phỏng tại `/cong-cu-mo-phong/cua-kiem-soat` (đường dẫn cũ `/demo/cua-kiem-soat` tự chuyển sang), đóng vai thiết bị quẹt thẻ tại cửa. Chỉ mở được khi backend bật `DEMO_TOOLS_ENABLED` (mặc định bật ở Preview Mode, tắt ở Database Mode) và phiên là huấn luyện viên hoặc quản lý; hội viên không mở được và khu vực Hội viên không có chức năng tự check-in. Lối vào: menu tài khoản và bảng Performance Inspector. Adapter: `server/src/services/gateService.js`.

| # | Stored Procedure | Màn hình | Endpoint | Hàm adapter | Giao diện | Kiểm thử Preview | Giới hạn đã biết |
|---|---|---|---|---|---|---|---|
| 26 | `usp_CheckIn` | Mô phỏng cửa kiểm soát | `POST /api/demo/gate/check-in` | `checkIn` | Hoàn chỉnh | Đạt | Mã cửa ghép theo mẫu của seed vì không SP nào trả danh sách cửa. Ghi thật vào `LUOT_CHECK_IN` ở Database Mode |
| 27 | `usp_CheckOut` | Mô phỏng cửa kiểm soát | `POST /api/demo/gate/check-out` | `checkOut` | Hoàn chỉnh | Đạt | Đóng lượt đang mở gần nhất; không chọn được lượt cụ thể |

Kiểm thử liên quan: `server/test/gate.api.test.js` (10 bài: không truy cập ẩn danh, hội viên bị từ chối ở cả ba endpoint, công cụ tắt bằng cấu hình backend, mặc định theo chế độ dữ liệu, mã cửa sai định dạng, cửa ngừng hoạt động, sai khu, chấp nhận, check-out khi không có lượt mở).

## 6. Tổng hợp

| Nhóm | Số Stored Procedure | Giao diện hoàn chỉnh | Có kiểm thử Preview đạt | Khớp mã nguồn SQL | Đã chạy trên SQL Server |
|---|---|---|---|---|---|
| Hội viên | 11 | 11 | 11 | 11 | 0 |
| Huấn luyện viên | 2 | 2 | 2 | 2 | 0 |
| Quản lý | 12 | 12 | 12 | 12 | 0 |
| Cửa kiểm soát | 2 | 2 | 2 | 2 | 0 |
| Cộng | 27 | 27 | 27 | 27 | 0 |

Không endpoint nào trả `501`. Tổng số bài kiểm thử tự động: 115 (80 backend, 35 frontend), tất cả đạt ở lần chạy cuối của đợt tinh chỉnh giao diện.

## 7. Ngoài phạm vi

21 Stored Procedure còn lại trong `06_procedures.sql` (báo giá, thanh toán, xét hạng, nhập hàng, kiểm kê, lương, ca làm việc, cấu hình chi nhánh và các SP khác) không có màn hình, không có endpoint và không nằm trong danh mục được phép gọi của backend. Phân vùng (`sql/08_partition.sql`) không thuộc phần web.
