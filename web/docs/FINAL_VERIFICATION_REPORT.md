# FINAL_VERIFICATION_REPORT — FitLife Hub Web

Báo cáo kiểm chứng của bản bàn giao cuối, gồm Batch A (Brand Website, Demo Access, khu vực Hội viên) và Batch B (khu vực Huấn luyện viên, khu vực Quản lý, cửa kiểm soát, Inspector, tinh chỉnh Batch A).

Ngày lập: 11/12/2026. Môi trường xây dựng và kiểm tra: Linux, Node.js 22.23.5, npm 10.9.9, Google Chrome điều khiển qua Playwright. Môi trường này không có SQL Server, không có WebKit và không có thiết bị thật.

## 1. Kết luận

| Nội dung | Trạng thái |
|---|---|
| 27 Stored Procedure có màn hình, endpoint, adapter và kiểm thử tầng web | Đã kiểm chứng trên dữ liệu minh họa (Preview Mode) |
| Tên tham số và tên cột website dùng khớp với `sql/06_procedures.sql` | Đã kiểm chứng theo văn bản, 27 trên 27 |
| Gói mã nguồn cài được, kiểm thử đạt, build được từ một thư mục sạch | Đã kiểm chứng |
| Giao diện không tràn ngang, không lỗi console ở 9 viewport | Đã kiểm chứng bằng Chromium với viewport mô phỏng |
| Website chạy đúng với SQL Server thật | **Chưa kiểm chứng**. Database Integration còn chờ kiểm chứng khi chạy thật trên máy cá nhân |
| Hiển thị trên Safari, iPhone, iPad, Firefox | **Chưa kiểm chứng** |

Sản phẩm sẵn sàng để chạy và trình diễn ở Preview Mode. Với Database Mode, mã nguồn đã hoàn chỉnh nhưng chưa có lần chạy nào trên SQL Server; không thể kết luận "sẵn sàng nộp kèm demo trên cơ sở dữ liệu thật" trước khi hoàn tất mục 6.

## 2. Phạm vi đã triển khai

| Phần | Nội dung |
|---|---|
| Khu vực Huấn luyện viên | Lịch dạy theo ngày (có chuyển ngày, chọn ngày) và theo tuần; ghi kết quả "Đã hoàn thành" hoặc "Vắng mặt"; xử lý lời từ chối |
| Khu vực Quản lý | Tổng quan và bảy nhóm báo cáo với 12 Stored Procedure: Vận hành, Doanh thu, Hiệu quả bán hàng, Hội viên và Loyalty, Tồn kho, Dịch vụ PT, Nhân sự |
| Cửa kiểm soát | Công cụ demo tại `/demo/cua-kiem-soat`: check-in, check-out, nhật ký phiên; yêu cầu đã chọn danh tính |
| Performance Inspector | Nhãn phiên đo, đối chiếu hai phiên, lưu nhật ký trong trình duyệt, xuất JSON; dải tĩnh ở đầu trang trên màn hình hẹp |
| Tinh chỉnh Batch A | Hero trang chủ canh giữa theo chiều dọc; thanh xác nhận đặt lịch một hàng trên điện thoại; nhãn vai trò ở thanh trên; liên kết công cụ demo ở cổng truy cập |
| Công cụ kiểm tra cơ sở dữ liệu | `npm run db:check` (chỉ đọc), `npm run sql:check` (đối chiếu văn bản), `npm run test:integration` (mặc định bỏ qua) |
| Tài liệu | `README.md`, `DESIGN_SYSTEM.md`, `API_CONTRACT.md`, `FEATURE_COVERAGE.md`, `DEMO_GUIDE.md`, tài liệu này |

Chi tiết từng Stored Procedure: `FEATURE_COVERAGE.md`.

## 3. Ràng buộc đã giữ

| Ràng buộc | Tình trạng |
|---|---|
| Chỉ chỉnh sửa trong `web/` | Đúng. Bản sao repository dùng để đối chiếu không có thay đổi nào (`git status --porcelain` rỗng) |
| Không sửa, không chạy, không đóng gói file SQL của nhóm | Đúng. Gói bàn giao không chứa file `.sql` nào |
| Không triển khai phân vùng, không đổi schema, seed, index, constraint, trigger, Stored Procedure | Đúng |
| Không kết nối tới cơ sở dữ liệu của thành viên khác hay cơ sở dữ liệu dùng chung | Đúng. Không có kết nối SQL Server nào được thực hiện |
| Không commit, không push, không tạo pull request | Đúng |
| Không mở rộng sang 21 Stored Procedure ngoài phạm vi | Đúng. Danh mục được phép gọi của backend có đúng 27 tên |
| Backend không viết truy vấn đọc hay ghi bảng nghiệp vụ | Đúng. Câu SQL duy nhất là `SELECT SYSDATETIME()` để đọc đồng hồ, tắt được bằng `DB_CLOCK_QUERY=false` |
| Database Mode không tự chuyển sang dữ liệu minh họa | Đã kiểm chứng: thiếu cấu hình thì API trả lỗi `db_not_configured` |
| Danh tính, vai trò, bên hủy lịch lấy từ phiên ở backend | Đúng, có kiểm thử cho từng khu vực |
| Không có thông tin kết nối trong mã nguồn; không đóng gói `.env` | Đúng. Gói chỉ có `.env.example` với giá trị mẫu |

File có sẵn trong repository của nhóm mà phần web đã sửa: `web/README.md` và `web/.env.example` (viết lại, giữ sáu biến môi trường gốc). Mọi file khác trong `web/` là file mới.

Trạng thái repository: mã nguồn được xây dựng trên `main` tại commit `4f9237a`. Lúc bàn giao, `main` đã có thêm commit `68392e4` (11/12/2026, 21:01) thay đổi `README.md` ở gốc, `sql/10_kiem_chung.sql` và thêm `sql/11_test_dat_dong_thoi.sql`. Commit này không đổi `sql/06_procedures.sql`, `sql/01_create.sql`, `sql/05_seed/` và không đổi gì trong `web/`, nên hợp đồng Stored Procedure của website không bị ảnh hưởng và việc chép `web/` vào repository không ghi đè công việc của người khác. `npm run sql:check` đã được chạy lại trên `06_procedures.sql` của commit mới: 27 trên 27 khớp.

## 4. Các phép kiểm tra đã chạy

Trừ khi ghi khác, mọi phép kiểm tra dưới đây được chạy trên gói `FitLifeHub_Web_Final.zip` sau khi giải nén vào một thư mục trống.

| # | Phép kiểm tra | Lệnh | Kết quả |
|---|---|---|---|
| 1 | Cài đặt từ lockfile | `npm ci` | Thành công |
| 2 | Lỗ hổng đã công bố của thư viện | `npm audit` | 0 lỗ hổng tại ngày 11/12/2026 |
| 3 | Kiểm thử tự động | `npm test` | 101 trên 101 đạt: 77 backend, 24 frontend |
| 4 | Build frontend | `npm run build` | Thành công. JavaScript chính 248,7 kB (80,3 kB gzip), CSS 66,6 kB |
| 5 | Chạy bản build ở Preview Mode | `npm run start:preview` | Khởi động được, `/api/meta/health` trả `mode: preview` |
| 6 | Chạy chế độ phát triển qua proxy của Vite | `npm run dev:preview` | Trang và API hoạt động; 4 kịch bản trình duyệt đạt, 0 lỗi console |
| 7 | Chụp màn hình và kiểm tra tràn ngang | `npm run shots` | 27 kịch bản, 90 lượt chạy (kịch bản nhân viewport), 142 ảnh; 0 trường hợp tràn ngang; 0 lỗi console |
| 8 | Tương phản chữ trên thẻ thành viên | `npm run contrast` | Mọi vùng chữ đạt ngưỡng, đo trên điểm ảnh đã render |
| 9 | Đối chiếu với mã nguồn SQL | `npm run sql:check` | 27 Stored Procedure: tham số và tên cột khớp |
| 10 | Kiểm thử tích hợp, mặc định | `npm run test:integration` | 4 nhóm đều bị bỏ qua, đúng thiết kế |
| 11 | Kiểm thử tích hợp chạy thử trên dữ liệu minh họa | `DB_INTEGRATION=preview DB_INTEGRATION_WRITE=personal-db npm run test:integration` | 23 trên 23 đạt. Chỉ chứng minh mã kiểm thử chạy được, không chứng minh gì về SQL Server |
| 12 | Database Mode khi thiếu cấu hình | Chạy backend với `DATA_MODE=database`, không có `.env` | Phiên trả `mode: database`; API dữ liệu trả lỗi nêu tên biến còn thiếu; không có dữ liệu minh họa |
| 13 | `db:check` khi không tới được máy chủ | Trỏ tới một cổng không có dịch vụ | In lời giải thích "không tới được máy chủ" và dừng; không lộ mật khẩu |

Phép kiểm tra 11 và 13 được chạy trên thư mục làm việc trước khi đóng gói, với cùng mã nguồn.

Nội dung của 101 bài kiểm thử: README mục 8 và `FEATURE_COVERAGE.md`. Các bài kiểm thử backend chạy trên driver giả và trên dữ liệu minh họa với đồng hồ cố định. Chúng kiểm chứng tầng web: phân quyền, quyền sở hữu, kiểm tra tham số, ánh xạ lỗi, hình dạng phản hồi. Chúng không kiểm chứng hành vi của Stored Procedure.

## 5. Kiểm tra giao diện

### 5.1. Responsive

Chromium, viewport mô phỏng: 360×800, 390×844, 430×932, 768×1024, 820×1180, 1180×820, 1280×800, 1440×900, 1920×1080. Trang chủ và trang Tổng quan của hội viên hạng Silver được chụp ở cả 9 viewport; các màn hình khác được chụp ở 1 đến 5 viewport đại diện (điện thoại, tablet, máy tính).

| Tiêu chí | Cách đo | Kết quả |
|---|---|---|
| Trang không cuộn ngang | So `scrollWidth` với chiều rộng viewport và tìm phần tử tràn, trừ các khung cuộn có chủ đích (dải ngày, bảng báo cáo) | 0 trường hợp |
| Lỗi console và request thất bại | Ghi lại trong lúc chạy kịch bản | 0 |
| Vùng chạm tối thiểu 44px | Quét mọi liên kết, nút, ô nhập trên 23 màn hình ở 390×844 với thiết bị chạm mô phỏng | 0 phần tử thấp hơn 44px |
| Chữ và thẻ ở hero trang chủ không chồng nhau | Đo khoảng hở ngang giữa từng dòng chữ và bộ thẻ ở 13 kích thước từ 900px đến 2560px | Nhỏ nhất 59px (ở 900px) |
| Thanh xác nhận đặt lịch trên điện thoại | Quan sát ảnh chụp ở 360px và 390px | Một hàng; không có lớp cố định thứ hai chồng lên |
| Inspector không che nội dung trên màn hình hẹp | Quan sát ảnh chụp | Nút là dải tĩnh ở đầu trang; tấm trượt nằm trên thanh điều hướng dưới |

Các màn hình mới của Batch B đã được xem trực tiếp trên ảnh chụp: lịch dạy theo ngày và theo tuần (máy tính, tablet dọc, điện thoại), hộp thoại ghi kết quả ở trạng thái chọn và trạng thái bị từ chối, tổng quan quản lý, bảy trang báo cáo, biểu đồ doanh thu kèm tooltip, phân bổ hạng, tồn kho trên điện thoại, cửa kiểm soát, Inspector ở cả hai tab.

### 5.2. Truy cập

Đã làm và đã kiểm tra bằng công cụ: trạng thái luôn có nhãn chữ, không chỉ dùng màu; biểu đồ luôn kèm bảng số liệu và có nhãn mô tả (`role="img"`); hộp thoại dùng phần tử `<dialog>` gốc nên giữ focus và đóng bằng Escape; nhãn gắn với ô nhập; vùng chạm 44px; tương phản chữ trên thẻ đo từ điểm ảnh.

Giới hạn đã biết: tooltip của biểu đồ chỉ mở bằng chuột hoặc chạm; người dùng bàn phím và trình đọc màn hình đọc giá trị qua bảng đi kèm.

Chưa làm: kiểm tra bằng trình đọc màn hình (VoiceOver, NVDA), kiểm tra toàn bộ luồng chỉ bằng bàn phím trên trình duyệt thật, đánh giá đầy đủ theo WCAG 2.2. Bản bàn giao không tuyên bố đạt WCAG AA.

### 5.3. Màu biểu đồ

Cặp màu phân loại của biểu đồ doanh thu (`#2376A6`, `#B87F12`) đạt cả năm kiểm tra của công cụ kiểm tra bảng màu trên nền `#F6F5F1`. Bộ ba màu hạng (`#9FAAB6`, `#B0801E`, `#5B4E96`) **không đạt toàn bộ**: đạt dải độ sáng và hai kiểm tra khoảng cách màu, không đạt ngưỡng sắc độ ở màu Silver, và tương phản của Silver với nền là 2,16:1 (dưới 3:1). Đây là ngoại lệ có chủ đích để màu khớp với tên hạng; nó được bù bằng nhãn chữ cho từng đoạn và bảng số liệu ngay bên dưới. Chi tiết: `DESIGN_SYSTEM.md` mục 2.5.

### 5.4. Nguồn tham khảo thiết kế và hình ảnh

Hai trang tham khảo (advantagefitnesstraining.com, formulafitnessindia.com) chỉ đọc được ở dạng tóm tắt văn bản; **không có lần xem trực quan nào**. Vì vậy không có nhận định thị giác nào về hai trang này được dùng làm căn cứ, và giao diện không sao chép bố cục của chúng.

Bản bàn giao không có ảnh chụp thương hiệu: môi trường xây dựng không truy cập được nguồn ảnh có giấy phép. Trang chủ dùng bộ ba thẻ thành viên làm hình ảnh chủ đạo. Không có ảnh lấy từ công cụ tìm kiếm và không có hotlink.

## 6. Việc cần kiểm tra trên máy cá nhân

Mọi mục dưới đây chưa được thực hiện. Thứ tự đề xuất:

| # | Việc | Lệnh hoặc thao tác | Kết quả mong đợi |
|---|---|---|---|
| 1 | Cài đặt và chạy Preview Mode trên macOS | `npm ci`, `npm test`, `npm run dev:preview` | 101 bài đạt; mở được `http://localhost:5173` |
| 2 | Container SQL Server và múi giờ | README mục 3.1, 3.2 | Container chạy với `TZ=Asia/Ho_Chi_Minh` |
| 3 | Kết nối, đồng hồ, hình dạng kết quả | `npm run db:check`, đã điền `DB_CHECK_MEMBER_ID`, `DB_CHECK_TRAINER_ID` | Không còn dòng `LỆCH` hoặc `LỖI`; đồng hồ không lệch |
| 4 | Ngày và giờ qua driver thật | So một lịch hẹn và một lượt check-in trên giao diện với dữ liệu trong cơ sở dữ liệu | Trùng nhau, không lệch 7 giờ, không lệch một ngày |
| 5 | Khu vực Hội viên trên dữ liệu seed | Kịch bản 1 của `DEMO_GUIDE.md` | Đặt, đổi, hủy, đánh giá cho kết quả đúng quy tắc |
| 6 | Khu vực Huấn luyện viên và cửa kiểm soát | Kịch bản 2 và 3 | Ghi kết quả được chấp nhận khi có check-in khớp, bị từ chối khi không có |
| 7 | 12 báo cáo quản lý | Kịch bản 4; so số liệu với kết quả `EXEC` trực tiếp của vài Stored Procedure | Số liệu trùng nhau |
| 8 | Kiểm thử tích hợp chỉ đọc | `DB_INTEGRATION=1 npm run test:integration` | Các nhóm đọc đạt |
| 9 | Kiểm thử ghi và tương tranh (tùy chọn) | `DB_INTEGRATION=1 DB_INTEGRATION_WRITE=personal-db npm run test:integration` | Đúng một trong hai yêu cầu đặt cùng suất được chấp nhận. Tạo dữ liệu thật: chỉ chạy trên cơ sở dữ liệu cá nhân |
| 10 | Lỗi nghiệp vụ từ trigger và constraint | Thử các thao tác bị chặn (đặt trùng suất, hủy sát giờ) | Giao diện hiện lời từ chối bằng tiếng Việt, không có thông báo gốc của SQL Server |
| 11 | Safari trên macOS, iPhone, iPad | Mục 7 | Theo danh sách kiểm tra |
| 12 | Truy cập từ thiết bị khác trong mạng nội bộ | README mục 6 | Phiên và thao tác ghi hoạt động qua địa chỉ IP của máy |

Nếu mục 3 báo `LỆCH`, phần lệch cho biết đúng Stored Procedure và cột bị thiếu; adapter tương ứng nằm trong `server/src/services/`.

Rủi ro đã biết ở lần chạy thật đầu tiên: kiểu `TIME` và `DATE` đi qua driver `tedious` được xử lý theo tài liệu của thư viện nhưng chưa được thử với SQL Server; lệnh `docker run` trong README chưa được chạy thử; thông báo lỗi thật của SQL Server có thể khác các mẫu dùng trong kiểm thử phân loại lỗi.

## 7. Danh sách kiểm tra trên Safari và thiết bị thật

Chưa thực hiện. Môi trường xây dựng chỉ có Chromium; các ảnh chụp không phải Safari và không phải thiết bị thật.

| # | Điểm cần xem | Lý do |
|---|---|---|
| 1 | Ô nhập không bị phóng to khi focus trên iPhone | Ô nhập dùng cỡ chữ 16px để tránh hành vi này |
| 2 | Thanh điều hướng dưới và thanh xác nhận đặt lịch không bị thanh công cụ của Safari che | Dùng `env(safe-area-inset-bottom)` và đơn vị `dvh` |
| 3 | Dải Inspector ở đầu trang không nằm dưới tai thỏ khi xoay ngang | Dùng `env(safe-area-inset-top)` |
| 4 | Ô chọn ngày (`input type="date"`) trong Lịch dạy và các báo cáo | Giao diện của ô này do Safari quyết định |
| 5 | Hộp thoại dạng tấm trượt cuộn được nội dung dài, nền phía sau không cuộn theo | Hành vi cuộn của iOS khác Chromium |
| 6 | Bảng báo cáo cuộn ngang mượt trong khung riêng | `-webkit-overflow-scrolling` và cuộn quán tính |
| 7 | Chất liệu và vệt phản chiếu của thẻ thành viên | Dùng gradient nhiều lớp và `mix-blend-mode` |
| 8 | Phông chữ tiếng Việt có dấu ở tiêu đề | Phông tự lưu trữ; cần xem dấu thanh chồng dấu mũ |
| 9 | Cookie phiên khi mở bằng địa chỉ IP trong mạng nội bộ | Chính sách cookie của Safari chặt hơn Chromium |
| 10 | iPad ở cả hai chiều | Mốc 900px và 1024px đổi bố cục điều hướng |

## 8. Yêu cầu gửi người phụ trách SQL

Không yêu cầu nào chặn việc trình diễn; mỗi mục đã có cách xử lý tạm ở tầng web. Phần web không tự sửa Stored Procedure.

| # | Stored Procedure | Thiếu | Ảnh hưởng | Cách xử lý tạm |
|---|---|---|---|---|
| 1 | `usp_LichPTSapToi` | Cột `MaHD`, `STT` của gói | Không biết lịch hẹn thuộc gói nào khi hội viên có nhiều gói PT | Đổi lịch ở chế độ "chưa xác định được gói": gửi ngày giờ mong muốn, Stored Procedure tự kiểm tra |
| 2 | `usp_XemHangVaGoi`, `usp_XemSuatTrong` | Tên huấn luyện viên phụ trách gói PT | Màn hình đặt lịch không nêu được tên huấn luyện viên | Ghi "huấn luyện viên phụ trách gói" |
| 3 | Chưa có | Stored Procedure tra cứu chi nhánh | Danh bạ chi nhánh phải lấy từ `usp_SoSanhDoanhThu` | `branchDirectory.js`, lưu đệm; đổi một hàm khi có Stored Procedure |
| 4 | Chưa có | Stored Procedure tra cứu huấn luyện viên theo mã | Mã huấn luyện viên chỉ kiểm tra được qua `usp_HieuSuatHLV` của ba tháng gần nhất | Biến `DEMO_TRAINER_IDS` cho mã không xuất hiện trong báo cáo |
| 5 | `usp_LichDayHLV` | Tham số khoảng ngày; thông tin hội viên đã check-in hay chưa | Lịch tuần cần bảy lời gọi; huấn luyện viên không biết trước yêu cầu "Đã hoàn thành" có hợp lệ không | Bảy lời gọi tuần tự; hộp thoại nêu điều kiện và hiển thị nguyên trạng lời từ chối |
| 6 | Chưa có | Stored Procedure trả danh sách cửa của chi nhánh | Công cụ cửa kiểm soát không liệt kê được cửa thật | Ghép mã theo mẫu của `sql/05_seed/seed.sql`, cho sửa tay |
| 7 | Các Stored Procedure ghi | Mã lý do khi `RETURN 1` | Giao diện không nói được điều kiện nào sai | Liệt kê toàn bộ điều kiện của Stored Procedure |
| 8 | Chưa có | Stored Procedure trả thời điểm hiện tại của máy chủ | Backend dùng một câu `SELECT SYSDATETIME()` | Tắt được bằng `DB_CLOCK_QUERY=false`; khi đó gợi ý thời gian dùng đồng hồ backend và được ghi là ước lượng |
| 9 | `usp_NhacGiaHan`, `usp_DoanhThuChiNhanh` | `ORDER BY` | Thứ tự dòng không xác định | Backend sắp xếp sau khi nhận |

## 9. Tiêu chí chưa đạt hoặc đạt một phần

| Tiêu chí | Tình trạng | Lý do |
|---|---|---|
| Kiểm chứng trên SQL Server | Chưa đạt | Môi trường xây dựng không có SQL Server |
| Kiểm thử tương tranh thật | Chưa đạt | Cần cơ sở dữ liệu cá nhân; đã có kiểm thử tùy chọn nhưng chưa chạy. Script `sql/11_test_dat_dong_thoi.sql` của nhóm là phép kiểm chứng chính cho tình huống này |
| Kiểm tra trên Safari và thiết bị thật | Chưa đạt | Chỉ có Chromium với viewport mô phỏng |
| Ảnh thương hiệu có giấy phép | Chưa đạt (mức ưu tiên thấp) | Không truy cập được nguồn ảnh; đã chuẩn bị khe ảnh và file ghi nguồn |
| Tham khảo trực quan hai trang mẫu | Chưa đạt | Chỉ đọc được tóm tắt văn bản |
| Bảng màu hạng đạt mọi kiểm tra màu | Đạt một phần | Màu bạc vốn có sắc độ thấp; đã bù bằng nhãn chữ và bảng |
| Đánh giá truy cập đầy đủ | Đạt một phần | Đã kiểm tra bằng công cụ; chưa dùng trình đọc màn hình |
| Ảnh chụp ở mọi viewport cho mọi màn hình | Đạt một phần | Trang chủ và Tổng quan hội viên đủ 9 viewport; các màn hình khác ở viewport đại diện |

## 10. Giới hạn của sản phẩm

- Demo Access là bước chọn danh tính, không phải xác thực. Phiên lưu trong bộ nhớ của backend và mất khi khởi động lại. Ứng dụng chỉ dùng trên máy cá nhân hoặc mạng nội bộ tin cậy, không triển khai ra Internet.
- Performance Inspector đo thời gian ở tầng ứng dụng. Nó không thay cho `sql/09_measure.sql`, `STATISTICS IO/TIME` hay execution plan, và bản bàn giao này không chứa số đo hiệu năng nào của SQL Server.
- Dữ liệu minh họa của Preview Mode được dựng để giao diện có đủ trường hợp; các con số trong đó không phản ánh dữ liệu seed của đồ án.
- Preview Mode giữ thay đổi trong bộ nhớ; khởi động lại backend để trở về dữ liệu ban đầu.

## 11. Thành phần bàn giao

| File | Nội dung |
|---|---|
| `FitLifeHub_Web_Final.zip` | Toàn bộ thư mục `web/`. Không có `node_modules`, bản build, `.env`, file SQL, `.git`, ảnh chụp hay file tạm |
| `FitLifeHub_Web_Screenshots.zip` | 54 ảnh đại diện ở Preview Mode kèm bảng mô tả |
| `FINAL_VERIFICATION_REPORT.md`, `FEATURE_COVERAGE.md` | Bản sao của hai tài liệu trong `web/docs/` |
