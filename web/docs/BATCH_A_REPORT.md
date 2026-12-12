# BATCH_A_REPORT — FitLife Hub Web

> Tài liệu lịch sử của đợt bàn giao trước (Batch A), giữ nguyên nội dung tại thời điểm đó. Trạng thái hiện tại của sản phẩm nằm trong `FINAL_VERIFICATION_REPORT.md`. Các ảnh mà tài liệu này nhắc tới trong `docs/screenshots/` đã được thay bằng bộ ảnh của bản cuối, giao riêng trong `FitLifeHub_Web_Screenshots.zip`.

| Mục | Giá trị |
|---|---|
| Phạm vi | Phase 01 (Art Direction và Design System), 02 (UX Architecture và API Contract), 03 (Technical Foundation và Shared UI), 04 (Public Website và Member Portal) |
| Ngày hoàn thành | 11/12/2026 |
| Repository đối chiếu | `thphuc06/fitlife-hub`, nhánh `main`, commit `4f9237a41e183d56b17ae64d7fc0788c5f93dfa4`. Đã kiểm tra lại trước khi triển khai: `main` không có commit mới |
| Thư mục thay đổi | Chỉ `web/`. Không file nào trong `sql/` bị sửa |
| Git | Chưa commit, chưa push |

## 1. Kết luận ngắn

Website chạy được ở Preview Mode với đầy đủ Brand Website, Demo Access và Member Portal; kiến trúc backend và 11 adapter Stored Procedure của hội viên đã hoàn chỉnh và có kiểm thử tầng web.

**Database Integration còn chờ runtime verification.** Môi trường xây dựng không chạy được SQL Server (không tải được image), nên chưa lời gọi Stored Procedure nào được thực thi trên SQL Server thật. Mọi kết quả kiểm thử dưới đây thuộc tầng web: driver giả, dữ liệu minh họa và trình duyệt Chromium.

## 2. Hạng mục đã triển khai

| Hạng mục | Trạng thái | Ghi chú |
|---|---|---|
| Design System | Hoàn thành | Token, kiểu chữ tự lưu trữ, nút, biểu mẫu, hộp thoại, thông báo, trạng thái tải, rỗng, lỗi; `DESIGN_SYSTEM.md` |
| Thẻ thành viên ba chất liệu | Hoàn thành | Chọn chất liệu theo `TenHang`; tương phản đo trên điểm ảnh |
| Brand Website | Hoàn thành, chưa có ảnh chụp | Hero, Tinh thần, Huấn luyện 1-1, Mọi thứ của bạn, Chọn lối vào |
| Demo Access | Hoàn thành | Ba vai trò; phiên phía backend; CSRF; đăng xuất; hết phiên |
| Member Portal | Hoàn thành ở tầng web | Tổng quan, Gói tập, Lịch PT, Đặt lịch, Đổi lịch, Hủy lịch, Lịch sử buổi PT, Đánh giá, Lịch sử check-in, Hóa đơn, Chi tiết hóa đơn |
| Backend | Hoàn thành ở tầng web | Cấu hình môi trường, pool kết nối, cổng SP có danh mục cho phép, kiểm tra tham số, phiên và vai trò, kiểm tra quyền sở hữu, phân loại lỗi, phong bì phản hồi, health check, log không chứa dữ liệu nhạy cảm |
| Preview Mode | Hoàn thành | Bật tường minh bằng `DATA_MODE=preview`; cùng hợp đồng và cùng thành phần giao diện với Database Mode |
| Performance Inspector | Nền tảng hoàn thành | Mặc định tắt; ghi từng lời gọi SP; không ghi tham số hay dữ liệu |
| Khu vực Huấn luyện viên, Quản lý, Mô phỏng cửa kiểm soát | Khung | Route, phân quyền, bố cục, hợp đồng API; giao diện ghi "đang phát triển"; API trả 501 |
| Tài liệu | Hoàn thành | `README.md`, `DESIGN_SYSTEM.md`, `API_CONTRACT.md`, báo cáo này, 39 ảnh chụp |

Quy mô: 83 file mã nguồn và kiểm thử (JavaScript, JSX, CSS), khoảng 6.400 dòng.

## 3. Quyết định thiết kế thực tế

- Một yếu tố nhận diện duy nhất, góc nghiêng 12°, lặp lại ở dấu nhận diện, vạch mục đang chọn, thanh tiến trình, vạch điểm đánh giá, mặt phẳng đỏ của hero và vệt phản chiếu trên thẻ.
- Brand Website nền tối, khu vực nghiệp vụ nền sáng ấm; đỏ Crimson chỉ dành cho một hành động chính trên mỗi màn hình. Màu ngữ nghĩa tách khỏi màu thương hiệu.
- Barlow Condensed cho tiêu đề và số liệu, Be Vietnam Pro cho giao diện; cả hai tự lưu trữ, có tập ký tự tiếng Việt.
- Hero dùng bộ ba thẻ thành viên thay cho ảnh chụp, vì không có nguồn ảnh có giấy phép trong môi trường xây dựng.
- Tổng quan của hội viên không dùng hàng ô chỉ số: thẻ và tiến trình lên hạng một bên, buổi tập kế tiếp với giờ tập cỡ lớn bên kia.
- Thanh tiến trình lên hạng bằng chi tiêu 12 tháng chia ngưỡng hạng kế tiếp, tính từ 0 đ, có chú thích cách tính.
- Trên điện thoại, bảng dữ liệu xếp lại thành danh sách hai đến ba dòng thay vì lặp nhãn cột ở từng ô.
- Chuyển động tự chạy chỉ có chuỗi mở đầu của hero; không dùng cuộn mượt bằng thư viện.

Các điều chỉnh sau khi xem ảnh chụp thật: bố cục hero được tính lại để tiêu đề và thẻ không chồng nhau từ 900px đến 2560px; chữ trên nút chính bị một quy tắc màu liên kết ghi đè và đã được sửa; thẻ Platinum được chỉnh để hai chú thích đạt ngưỡng tương phản; danh sách trên điện thoại được thiết kế lại; nút nhỏ được nâng lên 44px trên màn hình chạm; nút Inspector không còn che thanh xác nhận đặt lịch và hiện ngay sau khi chọn danh tính.

## 4. Stored Procedure đã kết nối

"Đã kết nối" nghĩa là có adapter ở backend, có endpoint, có giao diện và có kiểm thử tầng web. Chưa SP nào được chạy trên SQL Server thật.

| Stored Procedure | Dùng ở | Điểm đáng chú ý |
|---|---|---|
| `usp_XemHangVaGoi` | Tổng quan, Gói tập, chọn danh tính hội viên, kiểm tra quyền sở hữu gói | Một lời gọi đọc cả hai result set; kết quả dùng lại 20 giây |
| `usp_LichPTSapToi` | Tổng quan, Lịch PT, kiểm tra quyền sở hữu lịch hẹn | |
| `usp_XemSuatTrong` | Đặt lịch, Đổi lịch | Chỉ gọi sau khi xác nhận gói thuộc hội viên |
| `usp_DatLichPT` | Đặt lịch | Đọc `RETURN` và `@MaLichHen OUTPUT` |
| `usp_HuyLichPT` | Hủy lịch | `@BenHuy` do backend gán cứng là "Hội viên" |
| `usp_DoiLichPT` | Đổi lịch | Một lời gọi duy nhất; đọc `@MaLichMoi OUTPUT` |
| `usp_LichSuBuoiPT` | Lịch sử | |
| `usp_DanhGiaBuoiPT` | Đánh giá | |
| `usp_LichSuCheckIn` | Lịch sử check-in | Chỉ xem |
| `usp_TraCuuHoaDon` | Hóa đơn, kiểm tra quyền sở hữu hóa đơn | `@MaHV` luôn lấy từ phiên |
| `usp_XemChiTietHoaDon` | Chi tiết hóa đơn | Chỉ gọi sau khi xác nhận hóa đơn thuộc hội viên |
| `usp_HieuSuatHLV` | Kiểm tra mã huấn luyện viên ở Demo Access | Giải pháp tạm, xem mục 8 |
| `usp_SoSanhDoanhThu` | Danh bạ chi nhánh | Giải pháp tạm, xem mục 8 |

Hai hiệu chỉnh so với Phase 00 đã được áp dụng. Khi đổi lịch, backend chỉ liệt kê suất trống nếu xác định được đúng một gói PT của lịch hẹn; ngược lại hội viên gửi ngày giờ mong muốn và giao diện ghi rõ suất chưa được kiểm tra trước. Tên huấn luyện viên chỉ hiển thị ở nơi dữ liệu gắn với đúng lịch hẹn; gói tập không hiển thị tên huấn luyện viên.

## 5. Route

Hoàn thành:

| Route | Nội dung |
|---|---|
| `/` | Trang chủ |
| `/truy-cap` | Cổng truy cập demo |
| `/hoi-vien` | Tổng quan |
| `/hoi-vien/goi-tap` | Gói tập |
| `/hoi-vien/lich-pt` | Lịch PT, hủy lịch, đổi lịch |
| `/hoi-vien/lich-pt/dat-lich` | Đặt lịch PT |
| `/hoi-vien/lich-su` | Lịch sử buổi PT, đánh giá, lịch sử check-in |
| `/hoi-vien/hoa-don` | Hóa đơn và chi tiết |
| `/demo/the-thanh-vien` | Ba chất liệu thẻ thành viên, dữ liệu minh họa |

Chờ Batch B (đã có khung và nhãn "đang phát triển"):

| Route | Nội dung dự kiến |
|---|---|
| `/hlv` | Lịch dạy, ghi nhận kết quả buổi tập |
| `/quan-ly` và 7 nhóm: `van-hanh`, `doanh-thu`, `ban-hang`, `hoi-vien`, `ton-kho`, `dich-vu-pt`, `nhan-su` | 12 báo cáo quản lý |
| `/demo/cua-kiem-soat` | Mô phỏng cửa kiểm soát |

## 6. Kết quả build và kiểm thử

Môi trường: Linux, Node 22.23, npm 10.9, Google Chrome headless qua Playwright. Thư viện chính: React 18, React Router 7.18, Vite 8.4, TanStack Query 5, GSAP 3, Express 4, mssql 11.

Lần `npm audit` đầu tiên báo 5 cảnh báo (3 mức cao, 2 mức trung bình) ở `react-router` 6, `zod` 3 và `esbuild` đi kèm Vite 5. Cách xử lý: nâng `react-router-dom` lên 7.18.7 và Vite lên 8.4.2; bỏ `zod`, thay bằng một module kiểm tra dữ liệu viết tay (`server/src/http/validate.js`) có kiểm thử riêng. Toàn bộ kiểm thử và 80 ảnh chụp được chạy lại sau khi nâng cấp. Vite 8 nâng yêu cầu Node lên 20.19 hoặc 22.12.

| Kiểm tra | Kết quả |
|---|---|
| `npm install` | Thành công, có `package-lock.json` |
| `npm run build` | Thành công. CSS 51 kB; JavaScript chính 242 kB (78 kB sau nén); trang chủ tách riêng 78 kB |
| `npm test` | 47 trên 47 đạt: 37 backend, 10 frontend |
| `npm audit` | 0 cảnh báo tại thời điểm đóng gói (11/12/2026) |
| `npm run dev:preview` | Backend và Vite khởi động; `/api` đi qua proxy; 4 kịch bản trình duyệt chạy trên máy chủ phát triển không có lỗi console |
| Database Mode thiếu cấu hình | Trả 503 kèm tên biến còn thiếu; không chuyển sang dữ liệu minh họa |
| `npm run shots` | 80 ảnh, 16 kịch bản, 9 viewport: 0 trường hợp tràn ngang, 0 lỗi console |
| Vùng chạm trên điện thoại | 10 màn hình ở 390×844: không phần tử tương tác nào nhỏ hơn 44px. Đo bằng script tạm, không nằm trong bản bàn giao |
| `npm run contrast` | Mọi vùng chữ trên ba thẻ đạt ngưỡng, kể cả khi vệt phản chiếu đi qua vùng chữ |
| Bố cục hero | Khoảng hở giữa tiêu đề và thẻ từ 47px trở lên ở 10 bề rộng từ 900px đến 2560px. Đo bằng script tạm, không nằm trong bản bàn giao |

Nội dung 37 bài kiểm thử backend:

- Cổng SP: từ chối tên ngoài danh mục, tham số thừa, tham số sai kiểu; đọc nhiều result set, `RETURN`, tham số `OUTPUT`; số đo không chứa tham số hay dữ liệu.
- Ngày giờ: `DATE` và `TIME` giữ nguyên giá trị (18:00 vẫn là 18:00), chuỗi không múi giờ ở cả hai chiều.
- Kiểm tra dữ liệu request: mã số, ngày, giờ, mã gói, điểm đánh giá, chuỗi có giới hạn độ dài, giá trị thuộc danh sách.
- Phân loại lỗi: lỗi trigger trong chuỗi lỗi đi trước, 2601 kèm tên chỉ mục, 547 kèm tên ràng buộc, timeout, mất kết nối, deadlock.
- Phiên và bảo vệ: 401 khi chưa có phiên, kiểm tra CSRF và nguồn request, phân quyền theo vai trò, 501 cho route của Batch B.
- Quyền sở hữu: hội viên này truy cập suất trống, lịch hẹn, hóa đơn của hội viên khác nhận 404, và Stored Procedure không kiểm tra người gọi không được gọi tới; `BenHuy` và mã hội viên gửi từ trình duyệt bị bỏ qua.
- Nghiệp vụ tầng web: hủy lịch dưới 12 giờ bị từ chối kèm danh sách điều kiện; đặt lịch trả mã lịch hẹn; đổi lịch ở hai chế độ và chỉ gọi `usp_DoiLichPT`; đổi lịch thất bại giữ lịch cũ; đánh giá một lần; giới hạn 50 lượt check-in và 100 hóa đơn.

Viewport đã kiểm tra bằng trình duyệt: 360×800, 390×844, 430×932, 768×1024, 820×1180, 1180×820, 1280×800, 1440×900, 1920×1080. Trang chủ và Tổng quan được chụp ở cả 9 viewport; các màn hình còn lại ở 1 đến 5 viewport đại diện.

## 7. Kiểm thử chưa thực hiện

| Chưa thực hiện | Lý do | Ảnh hưởng |
|---|---|---|
| Gọi Stored Procedure trên SQL Server thật | Không chạy được SQL Server trong môi trường xây dựng | Chưa xác nhận: tên cột của result set, kiểu trả về của driver, hành vi `RETURN 1`, lỗi trigger và lỗi khóa thực tế, thời gian phản hồi |
| Chuyển đổi `DATE`, `TIME(0)`, `DATETIME2(0)` với driver thật | Như trên | Cách xử lý dựa trên việc đọc mã nguồn của driver `tedious` và kiểm thử với driver giả; cần chạy `npm run db:check` và mở một lịch hẹn để đối chiếu giờ |
| Múi giờ của SQL Server trong Docker trên máy M3 | Như trên | Hướng dẫn trong README theo tài liệu của Microsoft, chưa chạy thử |
| WebKit, Safari trên macOS và iOS | Không có trong môi trường xây dựng | Chưa xác nhận: tấm trượt hộp thoại, `dvh`, vùng an toàn, bàn phím ảo, ô nhập ngày giờ gốc của Safari |
| iPhone, iPad thật | Không có thiết bị | Mọi kết quả responsive là viewport mô phỏng trên Chromium |
| Firefox | Chưa chạy | |
| Trình đọc màn hình | Chưa chạy | Đã dùng phần tử ngữ nghĩa, nhãn và `aria`, nhưng chưa nghe thử |
| Đối chiếu trực quan với sáu nguồn thiết kế tham khảo trên trình duyệt | Không kết nối được trình duyệt của người dùng trong phiên làm việc | Các nguyên tắc đã áp dụng từ nội dung đã đọc ở Phase 00 |
| Hai yêu cầu đặt cùng một suất đồng thời | Cần SQL Server thật | Ánh xạ lỗi 2601 và 2627 mới được kiểm thử với lỗi giả lập |

Việc cần làm đầu tiên trên máy cá nhân: tạo `.env`, chạy `npm run db:check`, chọn danh tính một hội viên có gói PT, rồi đi hết luồng đặt, đổi, hủy lịch và xem hóa đơn.

## 8. Phụ thuộc cần Phúc hỗ trợ

Không mục nào chặn Batch A. Mỗi mục có giải pháp tạm đang chạy; các đề xuất dưới đây là để thay giải pháp tạm, và chỉ Phúc quyết định có bổ sung hay không.

| Nhu cầu | Giải pháp tạm hiện tại | Đề xuất |
|---|---|---|
| Tra cứu chi nhánh (mã, tên) | Lấy `MaCN`, `TenCN` từ `usp_SoSanhDoanhThu`, lưu tạm 10 phút | Một SP đọc trả danh sách chi nhánh |
| Kiểm tra một mã có phải huấn luyện viên | Dò trong `usp_HieuSuatHLV` của 3 tháng, hoặc khai báo `DEMO_TRAINER_IDS` | Một SP đọc tra cứu nhân viên theo mã, hoặc duyệt dùng `usp_ChiNhanhCuaNV` |
| Gói của một lịch hẹn | Quy tắc ứng viên duy nhất; ngoài ra gửi ngày giờ mong muốn | Thêm `MaHD`, `STT` vào result set của `usp_LichPTSapToi` |
| Tên huấn luyện viên phụ trách gói | Không hiển thị | Thêm cột vào result set 2 của `usp_XemHangVaGoi` |
| Thời điểm hiện tại của máy chủ | Một câu `SELECT SYSDATETIME()` ở backend, tắt được bằng `DB_CLOCK_QUERY=false` | Xác nhận chấp nhận câu lệnh chẩn đoán này, hoặc một SP trả thời điểm hiện tại |
| Mã cửa cho công cụ mô phỏng (Batch B) | Chưa cần | Danh sách mã cửa theo chi nhánh, hoặc xác nhận mẫu mã trong seed |

Câu `SELECT SYSDATETIME()` là câu lệnh SQL duy nhất do backend tự viết. Nó không đọc bảng nào và không thay thế nghiệp vụ của Stored Procedure; mục đích là hiển thị gợi ý thời gian đúng theo đồng hồ của cơ sở dữ liệu.

## 9. Giới hạn

- Brand Website chưa có ảnh chụp thể thao. Hai khe ảnh đã sẵn sàng; cần ảnh có giấy phép và ghi nguồn vào `client/src/assets/photos/CREDITS.md`.
- Demo Access không phải cơ chế xác thực. Ai mở được ứng dụng cũng chọn được bất kỳ danh tính nào; chỉ chạy trên máy cá nhân hoặc mạng nội bộ tin cậy.
- Phiên lưu trong bộ nhớ của backend: mất khi khởi động lại, không phù hợp chạy nhiều tiến trình.
- Preview Mode giữ thay đổi trong bộ nhớ và dùng quy tắc giản lược; nó không tái hiện đầy đủ điều kiện của Stored Procedure.
- Tháng dùng để dò mã huấn luyện viên và năm dùng cho danh bạ chi nhánh lấy theo đồng hồ của backend, không theo đồng hồ SQL Server.
- Inspector đo tại backend và trình duyệt; không thay cho `sql/09_measure.sql`.
- Hóa đơn hiển thị tối đa 100 dòng theo giới hạn của SP; không có phân trang.
- Partition không thuộc Batch A và chưa được triển khai.

## 10. Định hướng Batch B

1. Chạy Database Mode trên máy cá nhân, sửa các sai lệch phát hiện khi đối chiếu với SQL Server thật.
2. Trainer Portal: lịch dạy theo ngày và tuần (`usp_LichDayHLV`), ghi nhận kết quả (`usp_GhiKetQuaBuoiPT`).
3. Management Portal: 12 báo cáo theo 7 nhóm, mỗi báo cáo ghi rõ phạm vi dữ liệu; biểu đồ dùng bộ màu `--chart-*`.
4. Mô phỏng cửa kiểm soát (`usp_CheckIn`, `usp_CheckOut`) như một công cụ demo tách khỏi Member Portal.
5. Hoàn thiện Inspector cho buổi trình diễn: so sánh hai nhãn phiên đo.
6. Kiểm thử trên Safari và thiết bị thật; bổ sung ảnh thương hiệu; chụp ảnh màn hình ở Database Mode cho báo cáo.

Hợp đồng của các endpoint Batch B nằm ở `API_CONTRACT.md` mục 6; backend đã có danh mục 27 Stored Procedure và phân quyền theo vai trò cho các route đó.
