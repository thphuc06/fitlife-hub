# API_CONTRACT — FitLife Hub

Hợp đồng giữa frontend và backend cho 24 Stored Procedure bắt buộc và 3 Stored Procedure hỗ trợ đã duyệt. Nguồn đối chiếu: `sql/06_procedures.sql` tại commit `4f9237a` của `thphuc06/fitlife-hub`. File này không đổi ở commit `68392e4` (11/12/2026, 21:01), là commit mới nhất của `main` tại thời điểm bàn giao.

Cả 27 Stored Procedure đều đã có endpoint và adapter. Các kiểm thử tầng web của bản Refined đã được báo cáo; v2 có thêm kiểm thử service hủy lịch, chưa chạy lại toàn bộ HTTP/UI (xem FINAL_V2_REPORT.md). Không endpoint nào còn ở trạng thái dự kiến và không route nào trả `501`.

Điều chưa được kiểm chứng là việc chạy trên SQL Server thật: môi trường xây dựng không có SQL Server. Tên tham số và tên cột đã được đối chiếu theo văn bản với `sql/06_procedures.sql` bằng `npm run sql:check` (27 trên 27 khớp). Việc chạy thật do `npm run db:check` và `npm run test:integration` đảm nhận trên máy có cơ sở dữ liệu; xem `FINAL_VERIFICATION_REPORT.md`.

## 1. Quy ước chung

### 1.1. Nguyên tắc

- Tiền tố `/api`. Route đặt theo ngữ nghĩa nghiệp vụ; không có endpoint nào nhận tên Stored Procedure hay câu lệnh SQL.
- Backend chỉ gọi Stored Procedure có trong danh mục `server/src/database/procedures.js` (27 mục). Tên ngoài danh mục, tham số thừa hoặc sai kiểu bị từ chối trước khi tới cơ sở dữ liệu.
- **Danh tính lấy từ phiên.** Không endpoint nghiệp vụ nào nhận mã hội viên, mã nhân viên, vai trò hay bên hủy lịch từ trình duyệt. Các trường như vậy trong body bị bỏ qua.
- Frontend và backend cùng nguồn (proxy của Vite khi phát triển, file tĩnh khi chạy bản build). Backend không bật CORS.

### 1.2. Phong bì phản hồi

```json
{
  "ok": true,
  "status": "success",
  "data": {},
  "message": null,
  "details": {},
  "meta": { "requestId": "8c30beca", "mode": "database", "inspector": {} }
}
```

Các giá trị trong mọi ví dụ JSON của tài liệu này là minh họa. `details` chỉ có khi lỗi. `meta.mode` là `database` hoặc `preview`. `meta.inspector` chỉ có khi backend đặt `INSPECTOR_ENABLED=true` và request gửi header `X-FLH-Inspector: 1` (mục 7).

| `status` | HTTP | Ý nghĩa |
|---|---|---|
| `success` | 200, 201 | Thành công. Result set rỗng vẫn là `success` với mảng rỗng |
| `validation_error` | 400 | Dữ liệu gửi lên sai định dạng. `details.fields[]` gồm `field`, `message` |
| `unauthorized` | 401 | Chưa đăng nhập hoặc phiên đã hết hạn |
| `forbidden` | 403 | Sai vai trò, sai nguồn request hoặc thiếu mã CSRF |
| `not_found` | 404 | Không có đối tượng, hoặc đối tượng không thuộc người đang dùng |
| `rejected` | 409 | Stored Procedure trả `RETURN 1`, hoặc vi phạm khóa duy nhất, ràng buộc CHECK |
| `business_error` | 422 | Stored Procedure hoặc trigger phát lỗi nghiệp vụ mã 50000 đến 51999 |
| `not_implemented` | 501 | Dự phòng cho trường hợp adapter Preview thiếu dữ liệu minh họa của một Stored Procedure. Hiện không endpoint nào trả mã này |
| `system_error` | 500, 503, 504 | Lỗi hệ thống: không kết nối được, quá thời gian chờ, deadlock, lỗi không lường trước |

### 1.3. Ngày giờ

Mọi giá trị ngày giờ là chuỗi không múi giờ, giữ nguyên giá trị trên đồng hồ của SQL Server:

| Kiểu SQL | Chuỗi trong JSON | Ví dụ |
|---|---|---|
| `DATE` | `YYYY-MM-DD` | `2026-12-13` |
| `TIME(0)` | `HH:mm` | `18:00` |
| `DATETIME2(0)` | `YYYY-MM-DDTHH:mm:ss` | `2026-12-08T08:24:00` |

Không tầng nào chuyển múi giờ. Driver chạy với `useUTC: true`; backend dựng tham số `DATE`, `TIME` từ các thành phần UTC và đọc kết quả bằng các thành phần UTC, nên giá trị trên đồng hồ không đổi dù máy chạy backend ở múi giờ nào.

Trường `clock` trong một số phản hồi có dạng `{ "now": "2026-12-11T18:05:00", "source": "sqlserver", "tzOffset": "+07:00" }`. `source` là `sqlserver` (đọc từ máy chủ cơ sở dữ liệu), `fixture` (Preview Mode) hoặc `backend` (không đọc được đồng hồ cơ sở dữ liệu; chỉ là ước lượng). Đồng hồ này chỉ phục vụ gợi ý trên giao diện; quy tắc thời gian do Stored Procedure quyết định.

### 1.4. Phiên và bảo vệ thao tác ghi

- Cookie phiên `flh.sid`: HttpOnly, SameSite=Lax, `Secure` theo `COOKIE_SECURE`. Mã phiên được cấp lại mỗi lần đăng nhập hoặc chuyển tài khoản.
- Request `POST`, `PUT`, `PATCH`, `DELETE` phải có header `X-CSRF-Token` khớp giá trị `csrfToken` do `GET /api/session` trả về. Nếu trình duyệt gửi header `Origin`, host của nó phải trùng host của request hoặc nằm trong `ALLOWED_ORIGINS`.
- Phiên hết hiệu lực sau `SESSION_MINUTES` phút không có request.

## 2. Ánh xạ lỗi

| Tín hiệu từ cơ sở dữ liệu | `status` | HTTP | Thông điệp cho người dùng |
|---|---|---|---|
| `RETURN 1` của SP ghi | `rejected` | 409 | Nêu rằng hệ thống không trả lý do, kèm `details.conditions[]` là các điều kiện cần kiểm tra lại và `details.nextStep`. Không khẳng định một nguyên nhân |
| Lỗi 50000 đến 51999 từ SP hoặc trigger | `business_error` | 422 | Nguyên văn thông điệp tiếng Việt trong source; `details.code` là mã lỗi |
| 2601 hoặc 2627 trên `UX_LICH_HEN_PT_HLV_GiuCho` | `rejected` | 409 | "Suất này vừa có người khác đặt." `details.reason = "slot_taken"` |
| 2601 hoặc 2627 trên `UX_LICH_HEN_PT_HV_Slot` | `rejected` | 409 | "Bạn đã có một lịch khác trùng ngày giờ này." `details.reason = "member_conflict"` |
| 2601 hoặc 2627 trên chỉ mục khác | `rejected` | 409 | Thông điệp chung về trùng dữ liệu, không gán nguyên nhân |
| 547 trên `CK_LHPT_HanDat` | `rejected` | 409 | "Giờ tập phải cách thời điểm đặt từ 2 giờ đến 14 ngày." |
| 547 trên `CK_LHPT_DanhGia` | `rejected` | 409 | Nêu điều kiện của ràng buộc đánh giá |
| 547 trên ràng buộc khác | `rejected` | 409 | Thông điệp chung về ràng buộc, không gán nguyên nhân |
| 1205 (deadlock) | `system_error` | 503 | Đề nghị thử lại |
| Quá thời gian chờ | `system_error` | 504 | Đề nghị thử lại |
| Không kết nối được, sai thông tin đăng nhập | `system_error` | 503 | Hướng dẫn kiểm tra SQL Server và `.env`, không lộ thông tin kết nối |
| Database Mode thiếu cấu hình | `system_error` | 503 | Nêu tên biến còn thiếu |
| Lỗi khác | `system_error` | 500 | Thông điệp chung; `details.code` là mã lỗi SQL nếu có |

Tên chỉ mục và tên ràng buộc được đọc từ thông báo lỗi của SQL Server. Lỗi trigger nằm trong chuỗi lỗi đi trước (`precedingErrors`) cũng được nhận diện. Phản hồi không bao giờ chứa stack trace, chuỗi kết nối hay thông báo gốc của SQL Server.

## 3. Bảng tổng hợp 27 Stored Procedure

| # | Stored Procedure | Endpoint | Vai trò | Tầng web |
|---|---|---|---|---|
| 1 | `usp_XemHangVaGoi` | `GET /api/member/profile`; `POST /api/session/member` | Hội viên | Đã triển khai |
| 2 | `usp_LichPTSapToi` | `GET /api/member/pt/appointments` | Hội viên | Đã triển khai |
| 3 | `usp_XemSuatTrong` | `GET /api/member/pt/slots`; `GET /api/member/pt/appointments/:id/reschedule-options` | Hội viên | Đã triển khai |
| 4 | `usp_DatLichPT` | `POST /api/member/pt/appointments` | Hội viên | Đã triển khai |
| 5 | `usp_HuyLichPT` | `POST /api/member/pt/appointments/:id/cancel`; `POST /api/trainer/appointments/:id/cancel` | Hội viên, HLV | Đã triển khai (v2: API test chờ chạy) |
| 6 | `usp_DoiLichPT` | `POST /api/member/pt/appointments/:id/reschedule` | Hội viên | Đã triển khai |
| 7 | `usp_LichSuBuoiPT` | `GET /api/member/pt/history` | Hội viên | Đã triển khai |
| 8 | `usp_DanhGiaBuoiPT` | `POST /api/member/pt/appointments/:id/review` | Hội viên | Đã triển khai |
| 9 | `usp_LichSuCheckIn` | `GET /api/member/check-ins` | Hội viên | Đã triển khai |
| 10 | `usp_TraCuuHoaDon` | `GET /api/member/invoices` | Hội viên | Đã triển khai |
| 11 | `usp_XemChiTietHoaDon` (hỗ trợ) | `GET /api/member/invoices/:id` | Hội viên | Đã triển khai |
| 12 | `usp_LichDayHLV` | `GET /api/trainer/schedule`; `GET /api/trainer/schedule/week` | Huấn luyện viên | Đã triển khai |
| 13 | `usp_GhiKetQuaBuoiPT` | `POST /api/trainer/appointments/:id/result` | Huấn luyện viên | Đã triển khai |
| 14 | `usp_CheckInTrongNgay` | `GET /api/management/operations/check-ins` | Quản lý | Đã triển khai |
| 15 | `usp_TyLeLapDay` | `GET /api/management/operations/occupancy` | Quản lý | Đã triển khai |
| 16 | `usp_DoanhThuChiNhanh` | `GET /api/management/revenue/branch` | Quản lý | Đã triển khai |
| 17 | `usp_SoSanhDoanhThu` | `GET /api/management/revenue/comparison`; `GET /api/session/branches` (danh bạ chi nhánh) | Quản lý | Đã triển khai |
| 18 | `usp_SanPhamBanChay` | `GET /api/management/sales/top-products` | Quản lý | Đã triển khai |
| 19 | `usp_GoiDoanhThuCao` | `GET /api/management/sales/top-packages` | Quản lý | Đã triển khai |
| 20 | `usp_PhanBoHang` | `GET /api/management/members/tier-distribution` | Quản lý | Đã triển khai |
| 21 | `usp_NhacGiaHan` | `GET /api/management/members/renewal-reminders` | Quản lý | Đã triển khai |
| 22 | `usp_BaoCaoTonKho` | `GET /api/management/inventory` | Quản lý | Đã triển khai |
| 23 | `usp_HoaHongPT` | `GET /api/management/pt/commission`; `GET /api/trainer/earnings` | Quản lý, HLV | Đã triển khai (v3: service test đạt; HTTP chờ chạy) |
| 24 | `usp_HieuSuatHLV` | `GET /api/management/pt/trainer-performance`; `POST /api/session/trainer` (kiểm tra mã) | Quản lý | Đã triển khai |
| 25 | `usp_BaoCaoDieuChuyen` | `GET /api/management/staff/transfers` | Quản lý | Đã triển khai |
| 26 | `usp_CheckIn` (hỗ trợ) | `POST /api/demo/gate/check-in` | Công cụ mô phỏng | Đã triển khai |
| 27 | `usp_CheckOut` (hỗ trợ) | `POST /api/demo/gate/check-out` | Công cụ mô phỏng | Đã triển khai |

## 4. Phiên và hệ thống (đã triển khai)

### `GET /api/session`

Không cần phiên. Trả trạng thái phiên và mã CSRF.

```json
{
  "user": { "role": "member", "memberId": 1001, "name": "…" },
  "csrfToken": "…",
  "mode": "database",
  "inspectorAvailable": false,
  "profileLabel": null,
  "sessionMinutes": 120,
  "sampleAccounts": { "members": [{ "id": "1001", "note": "Silver, có gói PT" }], "trainers": [{ "id": "NV0003", "note": "Nhiều buổi dạy hôm nay" }] },
  "demoTools": { "gate": false }
}
```

`user` là `null` khi chưa đăng nhập.

`sampleAccounts` là danh sách gợi ý cho mục "Tài khoản mẫu" của trang đăng nhập. Ở Preview Mode đó là bốn hội viên và hai huấn luyện viên của bộ dữ liệu mẫu. Ở Database Mode đó là nội dung của `DEMO_SAMPLE_MEMBERS` và `DEMO_SAMPLE_TRAINERS` (mặc định rỗng); backend không kiểm tra các mã này có tồn tại hay không và không gọi Stored Procedure nào để lập danh sách. Trang đăng nhập nhận mọi mã hợp lệ, không giới hạn trong danh sách này.

`demoTools.gate` là `true` khi phiên hiện tại được mở công cụ mô phỏng cửa kiểm soát: cấu hình `DEMO_TOOLS_ENABLED` bật (mặc định bật ở Preview Mode, tắt ở Database Mode) và vai trò của phiên là huấn luyện viên hoặc quản lý. Giao diện dựa vào trường này để hiện liên kết; quyền thật sự do backend kiểm tra lại ở từng endpoint (mục 6.3).

### `POST /api/session/member`

| Mục | Nội dung |
|---|---|
| Body | `{ "memberId": 1001 }`: số nguyên từ 1 đến 2147483647 |
| SP | `usp_XemHangVaGoi @MaHV INT` |
| Thành công | Result set 1 có một dòng. Phiên lưu `{ role: "member", memberId, name }`; phản hồi như `GET /api/session` |
| Không tìm thấy | Result set 1 rỗng: `404 not_found` |

### `POST /api/session/trainer`

| Mục | Nội dung |
|---|---|
| Body | `{ "employeeId": "NV0003" }`: đúng mẫu `NV` và 4 chữ số |
| SP | `usp_HieuSuatHLV @Nam SMALLINT, @Thang TINYINT`, gọi lần lượt cho tháng hiện tại và hai tháng trước, dừng khi thấy mã |
| Thành công | Phiên lưu `{ role: "trainer", employeeId, name, branchIds[], verifiedBy }`. `verifiedBy` là `usp_HieuSuatHLV` hoặc `config` (mã nằm trong `DEMO_TRAINER_IDS`; khi đó `name` là `null`) |
| Không xác minh được | `404 not_found`. Thông điệp nói rõ: mã không xuất hiện trong báo cáo 3 tháng gần nhất, và điều đó không khẳng định mã không tồn tại |

Ghi chú: không có Stored Procedure tra cứu nhân viên theo mã trong phạm vi được duyệt. Cách kiểm tra này là giải pháp tạm và tốn tới 3 lời gọi báo cáo.

### `POST /api/session/manager`

| Mục | Nội dung |
|---|---|
| Body | `{ "branchId": "CN01" }`: đúng mẫu `CN` và 2 chữ số |
| SP | `usp_SoSanhDoanhThu` qua danh bạ chi nhánh (lưu tạm 10 phút) |
| Thành công | Phiên lưu `{ role: "manager", branchId, branchName }`. Gọi lại endpoint này để chuyển chi nhánh |
| Không tìm thấy | `404 not_found` |

Không Stored Procedure nào nhận định danh của người quản lý, nên tài khoản quản lý của bản demo được xác định bằng chi nhánh được chọn.

### `GET /api/session/branches`

Không cần phiên (dùng ở Cổng truy cập demo). SP: `usp_SoSanhDoanhThu @Nam SMALLINT, @ThangTu TINYINT, @ThangDen TINYINT` với năm hiện tại, tháng 1 đến 12. Backend chỉ giữ `MaCN` và `TenCN`, bỏ các cột doanh thu.

```json
{ "branches": [ { "id": "CN01", "name": "…" } ] }
```

### `DELETE /api/session`

Kết thúc phiên đăng nhập, cấp phiên mới. Phản hồi như `GET /api/session` với `user: null`.

### `GET /api/meta/health`

Không cần phiên. `data.database` là `fixture`, `not_configured`, `configured`; thêm `?deep=1` để thử kết nối, khi đó là `reachable` (kèm `serverClock`) hoặc `unreachable`. Không trả thông tin kết nối.

### `GET /api/meta/clock`

Cần phiên bất kỳ. Trả đối tượng `clock` (mục 1.3).

## 5. Hội viên (đã triển khai)

Mọi route dưới đây yêu cầu vai trò `member`. `@MaHV` luôn là `memberId` của phiên.

### 5.1. `GET /api/member/profile`

| Mục | Nội dung |
|---|---|
| SP | `usp_XemHangVaGoi @MaHV INT`. Một lời gọi, đọc cả hai result set |
| Result set 1 | `MaHV`, `HoTen`, `TenHang`, `DiemLoyaltyHienCo`, `TongChiTieu12Thang`, `HangKeTiep` (NULL được), `CanChiTieuThem` (NULL được) |
| Result set 2 | `MaHD`, `STT`, `TenGoi`, `LoaiGoi`, `NgayBatDau` DATE, `NgayHetHan` DATE, `SoBuoiConLai` (NULL với gói không phải PT) |
| Return code | Luôn 0 |
| Lỗi | Result set 1 rỗng: `404 not_found` |

```json
{
  "member": {
    "id": 1001, "name": "…", "tier": "Silver", "loyaltyPoints": 74,
    "spend12m": 7425000, "nextTier": "Gold", "amountToNextTier": 2575000, "nextTierThreshold": 10000000
  },
  "packages": [
    { "key": "90001-1", "name": "…", "type": "PT 1-1", "isPT": true,
      "startDate": "2026-10-12", "endDate": "2027-01-10", "status": "active", "daysLeft": 30, "bookableSessions": 3 }
  ],
  "clock": { "now": "…", "source": "sqlserver", "tzOffset": "+07:00" }
}
```

- `nextTierThreshold = spend12m + amountToNextTier`; cả ba trường hạng kế tiếp là `null` ở hạng cao nhất.
- `key` là `MaHD-STT`, dùng làm định danh gói ở phía trình duyệt; hội viên không nhập `MaHD` hay `STT`.
- `status`: `upcoming` khi `NgayBatDau` sau ngày hiện tại của `clock`, ngược lại `active`. Gói hết hạn không có trong kết quả của SP.
- `bookableSessions` là `SoBuoiConLai`: số buổi còn có thể đặt (tổng số buổi trừ các lịch chưa hủy), không phải số buổi chưa tập. Giá trị `null` được giữ nguyên, không đổi thành 0.

Kết quả này cũng là nguồn kiểm tra quyền sở hữu gói; backend dùng lại trong 20 giây để không gọi SP hai lần liên tiếp.

### 5.2. `GET /api/member/pt/appointments`

| Mục | Nội dung |
|---|---|
| SP | `usp_LichPTSapToi @MaHV INT` |
| Result set | `MaLichHen`, `NgayTap` DATE, `GioBatDau` TIME(0), `TenCN`, `HLV`, `TrangThai` |
| Return code | Luôn 0 |

```json
{
  "appointments": [
    { "id": 5001, "date": "2026-12-13", "time": "07:00", "startsAt": "2026-12-13T07:00:00",
      "branchName": "…", "trainerName": "…", "status": "Đã đặt",
      "hint": { "started": false, "changeWindowOpen": true, "hoursUntilStart": 36.9 } }
  ],
  "clock": {}
}
```

`hint` là gợi ý tính từ `clock`; `changeWindowOpen` là "còn ít nhất 12 giờ". SP không trả gói của lịch hẹn, giờ kết thúc hay mã HLV, nên phản hồi không có các trường đó.

### 5.3. `GET /api/member/pt/slots?package=<MaHD-STT>`

| Mục | Nội dung |
|---|---|
| Kiểm tra | `package` đúng mẫu `số-số` |
| Quyền sở hữu | Gói phải nằm trong `packages` của chính hội viên và là gói PT. Sai: `404 not_found`, **không gọi** `usp_XemSuatTrong` |
| SP | `usp_XemSuatTrong @MaHD INT, @STT TINYINT` |
| Result set | `NgayTap` DATE, `GioBatDau` TIME(0), `GioKetThuc` TIME(0), `MaCN` |
| Return code | Luôn 0 |

```json
{
  "package": { "key": "90001-1", "name": "…", "bookableSessions": 3 },
  "slots": [ { "date": "2026-12-14", "startTime": "07:00", "endTime": "08:00", "branchId": "CN01", "branchName": "…" } ]
}
```

`package` là đối tượng gói như ở 5.1 (ví dụ đã lược bớt trường). `branchName` lấy từ danh bạ chi nhánh; là `null` nếu không tra được. SP không trả tên HLV, nên giao diện ghi "huấn luyện viên phụ trách gói" và không lấy tên HLV từ buổi tập khác.

### 5.4. `POST /api/member/pt/appointments`

| Mục | Nội dung |
|---|---|
| Body | `{ "package": "90001-1", "date": "YYYY-MM-DD", "time": "HH:mm" }` |
| Quyền sở hữu | Do SP kiểm tra: gói phải thuộc `@MaHV`, và `@MaHV` lấy từ phiên |
| SP | `usp_DatLichPT @MaHD INT, @STT TINYINT, @MaHV INT, @NgayTap DATE, @GioBatDau TIME(0), @MaLichHen INT OUTPUT` |
| Thành công | `RETURN 0` và `@MaLichHen` khác NULL: `201`, `{ "appointmentId": 5010 }` |
| Bị từ chối | `RETURN 1`: `409 rejected` kèm danh sách điều kiện |
| Lỗi khác | Trigger 51023: `422`. Trùng khóa và `CK_LHPT_HanDat`: theo mục 2 |

Frontend khóa nút khi đang gửi, chỉ báo thành công sau khi nhận phản hồi, rồi tải lại lịch, hồ sơ và suất trống.

### 5.5. `POST /api/member/pt/appointments/:id/cancel`

| Mục | Nội dung |
|---|---|
| Body | Không có. Trường `BenHuy` hay tương tự nếu gửi lên bị bỏ qua |
| Quyền sở hữu | `usp_HuyLichPT` không kiểm tra người gọi. Backend gọi `usp_LichPTSapToi` của phiên ngay trước đó; `:id` không có trong kết quả: `404 not_found`, **không gọi** `usp_HuyLichPT` |
| SP | `usp_HuyLichPT @MaLichHen INT, @BenHuy NVARCHAR(10)`. `@BenHuy` do backend gán cứng là `N'Hội viên'` |
| Thành công | `RETURN 0`: `{ "appointmentId": 5001 }` |
| Bị từ chối | `RETURN 1`: `409 rejected`, điều kiện: lịch đang "Đã đặt", còn ít nhất 12 giờ |
| Lỗi khác | Trigger 51024: `422` |

### 5.6. `GET /api/member/pt/appointments/:id/reschedule-options`

| Mục | Nội dung |
|---|---|
| Quyền sở hữu | Như 5.5 |
| SP | `usp_LichPTSapToi`, `usp_XemHangVaGoi`, và `usp_XemSuatTrong` chỉ ở chế độ `verified` |

`usp_DoiLichPT` luôn dùng gói của lịch cũ, nhưng không SP nào trả gói của một lịch hẹn. Backend lập tập ứng viên: các gói PT còn hạn của hội viên có khoảng hiệu lực chứa ngày tập.

Cả hai chế độ đều trả `appointment` (như ở 5.2) và `clock`.

- Đúng **một** ứng viên: `mode: "verified"`, kèm `package` và `slots` của gói đó.
- Không có hoặc có nhiều ứng viên: `mode: "unverified"`, kèm `reason` (`no_candidate_package` hoặc `multiple_candidate_packages`), `candidateCount` và `dateRange { min, max }`. Không trả suất của bất kỳ gói nào. Hội viên gửi ngày giờ mong muốn; giao diện ghi rõ suất chưa được kiểm tra trước.

### 5.7. `POST /api/member/pt/appointments/:id/reschedule`

| Mục | Nội dung |
|---|---|
| Body | `{ "date": "YYYY-MM-DD", "time": "HH:mm" }` |
| Quyền sở hữu | Như 5.5 |
| SP | Một lời gọi duy nhất: `usp_DoiLichPT @MaLichCu INT, @NgayTapMoi DATE, @GioMoi TIME(0), @MaLichMoi INT OUTPUT`. Backend không ghép hủy với đặt |
| Thành công | `RETURN 0` và `@MaLichMoi` khác NULL: `{ "previousAppointmentId": 5001, "appointmentId": 5011 }` |
| Bị từ chối | `RETURN 1`: `409 rejected`; thông điệp khẳng định lịch hiện tại được giữ nguyên |
| Lỗi khác | Như 5.4 |

### 5.8. `GET /api/member/pt/history`

| Mục | Nội dung |
|---|---|
| SP | `usp_LichSuBuoiPT @MaHV INT` |
| Result set | `MaLichHen`, `NgayTap` DATE, `GioBatDau` TIME(0), `TenCN`, `HLV`, `TrangThai`, `BenHuy` (NULL được), `DiemDanhGia` (NULL được) |

```json
{
  "sessions": [
    { "id": 4990, "date": "2026-12-10", "time": "08:00", "branchName": "…", "trainerName": "…",
      "status": "Đã hoàn thành", "cancelledBy": null, "rating": null, "reviewHint": true }
  ],
  "clock": {}
}
```

`reviewHint` là điều kiện sơ bộ để hiện nút đánh giá: "Đã hoàn thành", chưa có điểm, ngày tập trong 7 ngày gần nhất theo `clock`. SP không trả nội dung nhận xét đã gửi; giao diện không hiển thị lại nhận xét.

### 5.9. `POST /api/member/pt/appointments/:id/review`

| Mục | Nội dung |
|---|---|
| Body | `{ "score": 1..5, "comment": "tối đa 500 ký tự, có thể bỏ trống" }` |
| Quyền sở hữu | Do SP kiểm tra: lịch phải thuộc `@MaHV` của phiên |
| SP | `usp_DanhGiaBuoiPT @MaLichHen INT, @MaHV INT, @Diem TINYINT, @NhanXet NVARCHAR(500)` |
| Thành công | `RETURN 0`: `{ "appointmentId": 4990, "score": 4 }` |
| Bị từ chối | `RETURN 1`: `409 rejected`, điều kiện: "Đã hoàn thành", chưa đánh giá, trong 7 ngày |
| Lỗi khác | Trigger 51026: `422`. `CK_LHPT_DanhGia`: `409` |

### 5.10. `GET /api/member/check-ins`

| Mục | Nội dung |
|---|---|
| SP | `usp_LichSuCheckIn @MaHV INT` |
| Result set | `ThoiGianVao` DATETIME2(0), `ThoiGianRa` DATETIME2(0) (NULL được), `TenCN`, `Khu`. SP giới hạn 50 dòng |

```json
{ "visits": [ { "enteredAt": "2026-12-11T17:12:00", "leftAt": null, "branchName": "…", "zone": "Gym" } ], "limit": 50 }
```

`leftAt: null` nghĩa là lượt chưa ghi giờ ra. Member Portal không có thao tác check-in hay check-out.

### 5.11. `GET /api/member/invoices?from=&to=&method=`

| Mục | Nội dung |
|---|---|
| Kiểm tra | `from`, `to` bắt buộc, dạng `YYYY-MM-DD`, `from` không sau `to`. `method` tùy chọn: `Tiền mặt`, `VNPay`, `Thẻ` |
| SP | `usp_TraCuuHoaDon @TuNgay DATE, @DenNgay DATE, @MaHV INT, @MaCN CHAR(4), @MaNV CHAR(6), @PhuongThuc NVARCHAR(10)`. `@MaHV` luôn là mã của phiên; `@MaCN`, `@MaNV` để NULL |
| Result set | `MaHD`, `ThoiDiemLap` DATETIME2(0), `MaCN`, `TyLeGiamGia`, `TongTienThanhToan`, `PhuongThucThanhToan`. SP giới hạn 100 dòng |

```json
{
  "invoices": [ { "id": 91002, "issuedAt": "2026-12-08T08:24:00", "branchId": "CN01", "branchName": "…",
                  "discountRate": 0, "total": 20000, "paymentMethod": "VNPay" } ],
  "range": { "from": "2026-09-12", "to": "2026-12-11" },
  "limit": 100,
  "mayHaveMore": false
}
```

Truyền `@MaHV = NULL` sẽ khiến SP trả hóa đơn của mọi hội viên; backend không có đường nào làm điều đó trong Member Portal. SP không trả tổng số dòng, nên không có phân trang: `mayHaveMore` là `true` khi kết quả đủ 100 dòng.

### 5.12. `GET /api/member/invoices/:id?date=YYYY-MM-DD`

| Mục | Nội dung |
|---|---|
| Tham số | `date` là ngày lập hóa đơn, lấy từ danh sách ở 5.11 |
| Quyền sở hữu | `usp_XemChiTietHoaDon` không kiểm tra chủ hóa đơn. Backend gọi `usp_TraCuuHoaDon` với `@TuNgay = @DenNgay = date` và `@MaHV` của phiên; `:id` không có trong kết quả: `404 not_found`, **không gọi** `usp_XemChiTietHoaDon` |
| SP | `usp_XemChiTietHoaDon @MaHD INT` |
| Result set | `STT`, `LoaiDong`, `Ten`, `DonGia`, `SoLuong`, `GiaTriThucTra` |

```json
{
  "invoice": { "id": 91002, "issuedAt": "…", "branchId": "CN01", "branchName": "…", "discountRate": 0, "total": 20000, "paymentMethod": "VNPay" },
  "lines": [ { "line": 1, "kind": "Sản phẩm", "name": "…", "unitPrice": 20000, "quantity": 1, "amountPaid": 20000 } ],
  "listTotal": 20000
}
```

`listTotal` là tổng `đơn giá × số lượng` của các dòng đã trả về, cộng ở backend để trình bày; không phải số liệu lấy thêm từ cơ sở dữ liệu. Không có hoàn tiền, thanh toán hay tải hóa đơn chính thức.

## 6. Huấn luyện viên, Quản lý và Cửa kiểm soát (đã triển khai)

### 6.1. Huấn luyện viên (vai trò `trainer`)

`@MaHLV` luôn lấy từ phiên. Không endpoint nào nhận mã huấn luyện viên từ trình duyệt.

#### `GET /api/trainer/schedule?date=YYYY-MM-DD`

`usp_LichDayHLV @MaHLV CHAR(6), @Ngay DATE`. Thiếu `date` thì dùng ngày hiện tại theo đồng hồ của cơ sở dữ liệu. Stored Procedure trả lịch của đúng một ngày và không trả lịch đã hủy.

```json
{
  "date": "2026-12-11",
  "sessions": [
    { "id": 70001, "date": "2026-12-11", "startTime": "07:00", "endTime": "08:00",
      "branchId": "CN01", "branchName": "FitLife Quận 1", "memberId": 1101, "memberName": "Đỗ Thu Hà",
      "status": "Đã đặt", "hint": { "awaitingResult": true, "started": true, "absentWindowOpen": true, "canCancel": false, "lateCancellation": false } }
  ],
  "clock": { "now": "2026-12-11T21:23:57", "source": "sqlserver", "tzOffset": "+07:00" }
}
```

Chỉ có các cột Stored Procedure trả về, cộng tên chi nhánh tra từ danh bạ. `hint` là gợi ý do backend tính từ đồng hồ (đã tới giờ, đã qua 15 phút, có thể hủy, hủy muộn dưới 12 giờ); nó không thay cho kiểm tra của Stored Procedure. Website không biết hội viên đã check-in hay chưa.

#### `GET /api/trainer/schedule/week?start=YYYY-MM-DD`

Bảy lời gọi `usp_LichDayHLV` tuần tự, mỗi ngày một lời gọi, vì Stored Procedure chỉ nhận một ngày. `start` là bắt buộc (thiếu thì `400 validation_error`); backend trả bảy ngày liên tiếp tính từ `start`, giao diện luôn gửi ngày thứ Hai của tuần. Phản hồi: `{ start, end, days: [{ date, sessions, failed }], spCalls: 7, clock }`. Một ngày lỗi được đánh dấu `failed: true` và các ngày còn lại vẫn hiển thị; cả bảy ngày lỗi thì trả lỗi. Inspector ghi đủ bảy lời gọi.

#### `POST /api/trainer/appointments/:id/result`

Body `{ "result": "completed" | "absent" }`. Backend đổi thành `N'Đã hoàn thành'` hoặc `N'Vắng mặt'` rồi gọi `usp_GhiKetQuaBuoiPT @MaLichHen INT, @MaHLV CHAR(6), @TrangThaiMoi NVARCHAR(30)`.

| Tình huống | Phản hồi |
|---|---|
| `RETURN 0` | `200`, `{ "appointmentId": 70001, "status": "Đã hoàn thành" }` |
| `RETURN 1` | `409 rejected`, `details.conditions` liệt kê các điều kiện của Stored Procedure, `details.nextStep` nêu việc nên làm. Stored Procedure không cho biết điều kiện nào sai |
| `result` khác hai giá trị trên | `400 validation_error`, không gọi Stored Procedure |

Quyền sở hữu do chính Stored Procedure kiểm tra bằng `@MaHLV` của phiên: lịch của huấn luyện viên khác cho `RETURN 1`. Điều kiện của "Đã hoàn thành": lịch đang "Đã đặt", đã tới giờ bắt đầu, hội viên có lượt check-in tại đúng chi nhánh trong ngày với giờ vào không muộn hơn 15 phút sau giờ bắt đầu, và lượt đó chưa có giờ ra hoặc giờ ra không sớm hơn giờ kết thúc. Điều kiện của "Vắng mặt": lịch đang "Đã đặt" và đã qua giờ bắt đầu 15 phút.

#### `GET /api/trainer/earnings?year=2026&month=12` (v3)

Vai trò `trainer`; mã HLV lấy từ session, mọi mã HLV gửi thêm từ client không được sử dụng. Năm 2000–2100, tháng 1–12, bắt buộc. Gọi `usp_HoaHongPT @Nam, @Thang`; backend lọc `MaHLV` trước khi ánh xạ và tổng hợp các dòng. Danh bạ chi nhánh hiện có cung cấp tên nếu tra được, nếu không dùng mã.

`data: { year, month, rows: [{ branchId, branchName, completedSessions, commission }], totals: { completedSessions, commission } }`. Tổng tính từ các dòng của chính HLV, giữ hai chữ số thập phân. Không có dòng thì mảng rỗng và tổng 0; lỗi SP vẫn là lỗi, không giả làm dữ liệu rỗng. Không bao gồm lương cơ bản, không phải tiền tip hay tiền thưởng. Query key phía client chứa mã HLV và kỳ báo cáo. SP không đổi, kết quả của người khác không được đưa vào response.

#### `POST /api/trainer/appointments/:id/cancel` (v2)

Body `{ "date": "YYYY-MM-DD" }`. `:id` là mã lịch hẹn. Backend chỉ nhận ngày để tra cứu và mã lịch; mã HLV luôn lấy từ session, bên hủy luôn là `N'HLV'`. CSRF và phân quyền `trainer` như các API ghi khác. Các trường `BenHuy`, `MaHLV`, `employeeId`, `MaHV` do client gửi bị bỏ qua.

Backend gọi `usp_LichDayHLV` với ngày đã kiểm tra và HLV của phiên, tìm đúng lịch rồi xác nhận trạng thái Đã đặt. Sau đó gọi `usp_HuyLichPT @MaLichHen, @BenHuy`. SQL Server quyết định điều kiện thời gian (trước giờ bắt đầu, không áp dụng hạn 12 giờ của hội viên). Hủy đúng 12 giờ không phải hủy muộn; dưới 12 giờ là hủy muộn. Quy tắc giữ chỗ do SP xử lý. Không sửa SQL. Thành công xóa cache quyền sở hữu gói của hội viên liên quan; frontend invalidate các truy vấn lịch, gói và báo cáo. Phiên/tab khác sẽ thấy dữ liệu mới khi tải lại; không có push realtime.

| Tình huống | Phản hồi |
|---|---|
| Thành công | `200`, `{ "appointmentId": 70001, "status": "Đã hủy" }` |
| Mã/ngày sai định dạng hoặc thiếu ngày | `400 validation_error` |
| Không thấy lịch của HLV tại ngày đó (kể cả lịch đã hủy bị loại khỏi result set) | `404 not_found`, không gọi SP hủy |
| Lịch không ở trạng thái Đã đặt hoặc SP trả RETURN 1 | `409 rejected` |
| Phiên không hợp lệ hoặc sai vai trò/CSRF | `401` hoặc `403` |

`hint.canCancel` và `hint.lateCancellation` chỉ là gợi ý ở thời điểm tải lịch, không thay thế đồng hồ SQL Server. `usp_LichSuBuoiPT` có `BenHuy`, không có `ThoiDiemHuy`; hội viên xem bên hủy trong lịch sử. Không có thông báo tự động. Đã kiểm thử service với Preview Driver; API HTTP và SQL Server thật của v2 chưa được chạy lại (xem báo cáo v2).

### 6.2. Quản lý (vai trò `manager`)

Cả 12 endpoint là `GET`, gọi Stored Procedure đọc. `@MaCN` luôn là `branchId` của phiên. Mỗi phản hồi có `scope`: `{ "type": "branch", "branchId", "branchName" }` hoặc `{ "type": "system" }`, để giao diện ghi đúng phạm vi thật của số liệu. Không endpoint nào phân trang ở máy chủ: Stored Procedure trả toàn bộ kết quả, giao diện chỉ chia trang trên các dòng đã tải.

| Endpoint | Stored Procedure | Phạm vi | `data` |
|---|---|---|---|
| `GET /api/management/operations/check-ins?date=` | `usp_CheckInTrongNgay @MaCN, @Ngay` | Chi nhánh, một ngày | `date`, `byHour: [{ hour, visits, members }]`, `totals: { visits, members }`, `rows: [{ hour, memberId, memberName, visits }]` |
| `GET /api/management/operations/occupancy?date=` | `usp_TyLeLapDay @MaCN, @Ngay` | Chi nhánh, một ngày | `date`, `hours: [{ hour, present, ratePercent }]`, `peak`, `clock` |
| `GET /api/management/revenue/branch?year=` | `usp_DoanhThuChiNhanh @MaCN, @Nam` | Chi nhánh, một năm | `year`, `months[]`, `quarters[]`, `total`; mỗi phần tử `{ quarter, month, invoices, revenue, packageRevenue, productRevenue }` |
| `GET /api/management/revenue/comparison?year=&fromMonth=&toMonth=` | `usp_SoSanhDoanhThu @Nam, @ThangTu, @ThangDen` | Toàn hệ thống | `systemTotal`, `branches: [{ branchId, branchName, revenue, rank, sharePercent }]`, `currentBranchId` |
| `GET /api/management/sales/top-products?from=&to=` | `usp_SanPhamBanChay @MaCN, @Tu, @Den` | Chi nhánh | `from`, `to`, `limit: 10`, `rankedBy: "quantity"`, `products: [{ productId, name, quantity, revenue }]` |
| `GET /api/management/sales/top-packages` | `usp_GoiDoanhThuCao` | Toàn hệ thống, 6 tháng | `limit: 5`, `rankedBy: "revenue"`, `windowMonths: 6`, `packages: [{ packageId, name, type, sales, revenue }]` |
| `GET /api/management/members/tier-distribution` | `usp_PhanBoHang` | Toàn hệ thống | `tiers: [{ tier, members, sharePercent }]`, `totalMembers` |
| `GET /api/management/members/renewal-reminders` | `usp_NhacGiaHan` | Toàn hệ thống | `expiring: [{ memberId, name, phone, packageType, endDate, daysLeft }]`, `inactive: [{ memberId, name, phone }]`, `clock` |
| `GET /api/management/inventory` | `usp_BaoCaoTonKho @MaCN` | Chi nhánh | `items: [{ productId, name, stock, minStock, belowMin }]`, `belowMinCount` |
| `GET /api/management/pt/commission?year=&month=` | `usp_HoaHongPT @Nam, @Thang` | Toàn hệ thống | `rows: [{ trainerId, trainerName, branchId, branchName, completedSessions, commission }]`, `currentBranchId` |
| `GET /api/management/pt/trainer-performance?year=&month=` | `usp_HieuSuatHLV @Nam, @Thang` | Toàn hệ thống | `rows: [{ branchId, branchName, trainerId, trainerName, completed, absent, trainerCancelled, lateCancelled, avgRating }]`, `currentBranchId` |
| `GET /api/management/staff/transfers?year=&month=` | `usp_BaoCaoDieuChuyen @Nam, @Thang` | Toàn hệ thống | `rows: [{ employeeId, name, effectiveDate, fromBranchId, fromBranchName, toBranchId, toBranchName }]` |

Kiểm tra tham số trước khi gọi Stored Procedure: `date`, `from`, `to` dạng `YYYY-MM-DD` và là ngày có thật; `year` từ 2000 đến 2100; `month`, `fromMonth`, `toMonth` từ 1 đến 12; `fromMonth` không lớn hơn `toMonth`; `from` không sau `to`. Tham số sai cho `400 validation_error` và không có lời gọi cơ sở dữ liệu. Thiếu tham số thì backend dùng ngày, tháng, năm hiện tại theo đồng hồ của cơ sở dữ liệu.

Ý nghĩa cần giữ đúng khi đọc số liệu:

- `usp_CheckInTrongNgay` đếm lượt vào theo giờ của thời điểm vào. Đây không phải số người đang có mặt. `totals.members` là số mã hội viên khác nhau trong kết quả.
- `usp_TyLeLapDay` trả `ratePercent` đã ở đơn vị phần trăm và có thể lớn hơn 100; backend và giao diện không cắt về 100. Số liệu các giờ đã qua đến từ bảng tổng hợp do một job nạp; ngày chưa được tổng hợp thì kết quả rỗng và giao diện ghi "chưa có số liệu", không hiển thị 0.
- `usp_DoanhThuChiNhanh` trộn ba cấp tổng hợp trong một result set. Backend tách theo giá trị NULL của `Quy` và `Thang`: dòng có `Thang` là cấp tháng, dòng chỉ có `Quy` là cấp quý, dòng không có cả hai là cấp năm. Ba cấp không được cộng vào nhau.
- `usp_SoSanhDoanhThu` trả `TyTrong` NULL khi tổng hệ thống bằng 0; `sharePercent` khi đó là `null`.
- `usp_SanPhamBanChay` dùng `@Den` làm cận trên không bao gồm. Endpoint nhận `to` là ngày cuối có tính, nên backend cộng một ngày trước khi gọi.
- `usp_HoaHongPT` trả một dòng cho mỗi cặp huấn luyện viên và chi nhánh: huấn luyện viên điều chuyển giữa tháng có hai dòng. Website không tính lương.
- `usp_NhacGiaHan` trả số điện thoại. Dữ liệu này chỉ hiển thị trong khu vực Quản lý, không ghi vào log và không vào Inspector. `daysLeft` do backend tính từ `NgayHetHan` và đồng hồ.

### 6.3. Công cụ mô phỏng cửa kiểm soát

Công cụ đóng vai thiết bị quẹt thẻ tại cửa và ghi dữ liệu, nên mỗi endpoint kiểm tra hai điều kiện ở backend theo thứ tự: `DEMO_TOOLS_ENABLED` đang bật (tắt thì trả `403 forbidden`, không gọi Stored Procedure), rồi phiên là huấn luyện viên hoặc quản lý (`401` khi chưa đăng nhập, `403` với phiên hội viên). Session, CSRF, kiểm tra dữ liệu và xử lý lỗi giữ nguyên như các endpoint ghi khác.

| Endpoint | Body | Stored Procedure | Kết quả |
|---|---|---|---|
| `GET /api/demo/gate/options` | | Không gọi Stored Procedure riêng; dùng danh bạ chi nhánh | `defaultBranchId`, `branches: [{ id, name, gates: [{ key, zone, number }] }]`, `zones: [{ letter, name, gates, branches }]`, `gateIdSource: "seed_pattern"` |
| `POST /api/demo/gate/check-in` | `{ "memberId": 1004, "gateId": "CN04S1" }` | `usp_CheckIn @MaHV INT, @MaCua CHAR(6)` | `RETURN 0`: `201`, `{ memberId, gateId, opened: true }`. `RETURN 1`: `409 rejected` kèm `details.conditions` |
| `POST /api/demo/gate/check-out` | `{ "memberId": 1004 }` | `usp_CheckOut @MaHV INT` | `RETURN 0`: `200`, `{ memberId, closed: true }`. `RETURN 1`: `409 rejected` |

- Hội viên là đối tượng được ghi nhận, không phải người thực hiện: huấn luyện viên hoặc quản lý đóng vai người vận hành thiết bị và nhập mã hội viên trong body. Phiên hội viên không gọi được các endpoint này, và khu vực Hội viên không có chức năng tự check-in.
- `gateId` phải khớp `^CN\d{2}[A-Z]\d$`. Website không đọc danh sách cửa từ cơ sở dữ liệu vì không có Stored Procedure nào trả danh sách này. Giao diện ghép mã theo mẫu của `sql/05_seed/seed.sql`: mã chi nhánh, chữ cái đầu của tiện ích (G, Y, S), số thứ tự (Gym có hai cửa, Yoga và Spa có một). Theo seed, chỉ chi nhánh số chẵn có cửa Spa: `branches[].gates` của chi nhánh số lẻ không có `S1` và `zones[].branches` của Spa là `"even"`. Danh sách này chỉ là gợi ý; mã cửa không tồn tại hoặc cửa ngừng hoạt động vẫn được gửi tới `usp_CheckIn` và bị từ chối.
- Hai Stored Procedure ghi thật vào `LUOT_CHECK_IN` và không hoàn tác được: chỉ dùng trên cơ sở dữ liệu cá nhân. Không có nhật ký thành công nào được tạo khi Stored Procedure từ chối.

## 7. Số đo hiệu năng trong phản hồi

Khi Inspector được bật ở backend và request có header `X-FLH-Inspector: 1`:

```json
"inspector": {
  "profileLabel": "Thiết kế vật lý, có index",
  "source": "sqlserver",
  "serverMs": 12.4,
  "calls": [
    { "sp": "usp_LichPTSapToi", "kind": "read", "source": "sqlserver", "durationMs": 3.1,
      "resultSets": 1, "rows": [4], "returnValue": 0, "status": "success", "errorCode": null }
  ]
}
```

| Trường | Ý nghĩa |
|---|---|
| `calls[].durationMs` | Thời gian quanh lời gọi SP, đo tại backend. Gồm thời gian SQL Server xử lý và thời gian truyền dữ liệu |
| `serverMs` | Thời gian backend xử lý cả request |
| `rows` | Số dòng của từng result set |
| `source` | `sqlserver`, hoặc `fixture` ở Preview Mode |
| `profileLabel` | Giá trị `DB_PROFILE_LABEL`; nhãn do người chạy đặt |

Trình duyệt tự đo thêm API latency. Không số nào là thời gian thực thi nội bộ của SQL Server. `calls[]` không chứa tham số, giá trị OUTPUT hay dữ liệu của result set. Trình duyệt che mã số trong đường dẫn (`/appointments/:id`) trước khi lưu vào nhật ký Inspector. Ở Preview Mode, `source` là `fixture` và giao diện ghi rõ không có phép đo SQL Server.

## 8. Giới hạn của hợp đồng hiện tại

| Giới hạn | Nguyên nhân | Hướng xử lý |
|---|---|---|
| Lịch hẹn không có thông tin gói | `usp_LichPTSapToi` không trả `MaHD`, `STT` | Quy tắc ứng viên duy nhất ở 5.6; nếu SP được bổ sung hai cột này thì bỏ chế độ `unverified` |
| Gói không có tên HLV phụ trách | `usp_XemHangVaGoi` và `usp_XemSuatTrong` không trả | Giao diện không hiển thị tên HLV của gói |
| Danh bạ chi nhánh lấy từ một báo cáo doanh thu | Chưa có SP tra cứu chi nhánh trong phạm vi được duyệt | Thay thân hàm `load()` trong `branchDirectory.js` khi có SP |
| Kiểm tra mã HLV bằng báo cáo hiệu suất | Chưa có SP tra cứu nhân viên trong phạm vi được duyệt | Thay `verifyTrainer()` khi có SP; trước mắt dùng `DEMO_TRAINER_IDS` |
| Đồng hồ máy chủ đọc bằng một câu `SELECT` | Không SP nào trả thời điểm hiện tại | Tắt bằng `DB_CLOCK_QUERY=false`; khi đó gợi ý thời gian dùng đồng hồ backend và được ghi là ước lượng |
| Lịch dạy theo tuần cần bảy lời gọi | `usp_LichDayHLV` chỉ nhận một ngày | Giữ bảy lời gọi tuần tự; nếu có Stored Procedure nhận khoảng ngày thì thay `getWeek()` trong `trainerService.js` |
| Huấn luyện viên không thấy hội viên đã check-in hay chưa | `usp_LichDayHLV` không trả thông tin check-in | Giao diện nêu điều kiện trước khi ghi "Đã hoàn thành" và hiển thị nguyên trạng lời từ chối |
| Danh sách cửa không đọc được từ cơ sở dữ liệu | Không Stored Procedure nào trả `CUA_KIEM_SOAT` | Ghép mã theo mẫu của seed, cho phép sửa tay; thay `getOptions()` trong `gateService.js` khi có Stored Procedure |
| Lời từ chối không có lý do cụ thể | Các Stored Procedure ghi chỉ trả `RETURN 1` | Giao diện liệt kê toàn bộ điều kiện; nếu Stored Procedure trả mã lý do thì ánh xạ trong service tương ứng |
