# FitLife Hub – Báo cáo tinh chỉnh UI/UX cuối

Đợt tinh chỉnh ngày 12/12/2026 trên mã nguồn của bản bàn giao cuối. Phạm vi chỉ nằm trong `web/`. Không tệp nào trong `sql/` bị sửa, không Stored Procedure nào được thêm, bớt hay đổi lời gọi, không có commit hay push, không thực hiện Partition. Báo cáo này chỉ ghi phần thay đổi của đợt tinh chỉnh; nội dung của hai đợt trước nằm trong `BATCH_A_REPORT.md` và `FINAL_VERIFICATION_REPORT.md`.

Trạng thái repository của nhóm tại thời điểm làm việc: `origin/main` ở commit `68392e4` (11/12/2026 21:01), không có commit mới so với lần kiểm tra của bản bàn giao cuối. `sql/06_procedures.sql` và `sql/05_seed/seed.sql` dùng để đối chiếu là bản của commit này.

## 1. Phản hồi đã xử lý

| Mức | Phản hồi | Kết quả |
|---|---|---|
| P0 | Khẩu hiệu | "Tập hôm nay. Mạnh hơn ngày mai." thay khẩu hiệu cũ ở hero, chân trang và trang Hạng thành viên. Hero được dựng lại quanh khẩu hiệu mới |
| P0 | Lời kêu gọi và thuật ngữ | Thay toàn bộ theo bảng ở mục 3. Không dùng "Đăng ký" ở bất kỳ đâu |
| P0 | Trang đăng nhập | Chỉ còn tiêu đề "Đăng nhập", dòng "Chọn loại tài khoản để tiếp tục", ba tab, một ô nhập, một nút và mục "Tài khoản mẫu" thu gọn |
| P0 | Ghi chú kỹ thuật và cảm giác demo | Bỏ dải thông báo Preview, lời giải thích về cơ chế, tên Stored Procedure, dòng chân trang về đồ án. Preview Mode chỉ còn nhãn nhỏ "Dữ liệu mẫu" |
| P0 | Thông báo phát triển cũ | Đã gỡ; nguyên nhân ghi ở cuối mục này |
| P0 | Trang Hạng thành viên | Trang mới tại `/hang-thanh-vien`, nội dung đã đối chiếu với báo cáo và seed (mục 7) |
| P0 | Công cụ cửa kiểm soát | Tách khỏi các lối vào dành cho người dùng, giới hạn bằng cấu hình backend và loại phiên (mục 8) |
| P0 | Giữ chức năng | 27 Stored Procedure, cổng gọi SP, session, CSRF, kiểm tra quyền sở hữu, hai chế độ dữ liệu, Inspector giữ nguyên hành vi; 115 bài kiểm thử đạt |
| P1 | Khu vực Quản lý | Dựng lại theo năm cấp thông tin, trang Tổng quan mới (mục 4) |
| P1 | Khu vực Huấn luyện viên | Lịch đi trước, trạng thái từng buổi rõ hơn, trạng thái rỗng có hành động, ngày kiểu Việt Nam (mục 2) |
| P1 | Responsive và kiểm thử hồi quy | Mục 9 |
| P2 | Chuyển động, tương tác nhỏ, ảnh chụp | Mục 5 và bộ ảnh giao kèm |

**Về các thông báo "đang hoàn thiện".** Hai dòng trên trang truy cập cũ và các nhãn "Đang hoàn thiện", "Sẵn sàng" ở phần lối vào của trang chủ là câu chữ của Batch A còn sót lại: chúng không được cập nhật khi khu vực Huấn luyện viên và khu vực Quản lý hoàn thành ở Batch B. Đây là thiếu sót khi rà câu chữ, không phải chức năng chưa xong và không phải lỗi đóng gói: cả hai khu vực đã có đủ route, kiểm thử và ảnh chụp trong bản bàn giao cuối. Các dòng này đã được gỡ, và bài kiểm thử `client/test/content.test.js` rà toàn bộ mã nguồn giao diện để chúng không quay lại.

## 2. Quyết định thiết kế mới

- **Hero.** Khẩu hiệu là phần tử lớn nhất của trang: hai dòng trên màn hình rộng, ba dòng trên màn hình hẹp, không tràn ngang từ 360px tới 2560px. Đoạn dẫn và hai lời kêu gọi ("Đăng nhập ngay", "Khám phá hạng thành viên") nằm ngay dưới. Bộ ba thẻ xếp chồng theo trục nghiêng 12° trên mặt phẳng đỏ, đặt sau khẩu hiệu nên trang không còn đọc như một trang giới thiệu thẻ.
- **Nội dung trang chủ** viết lại theo giọng thương hiệu phòng tập: tuyên ngôn về sự bền bỉ, bốn dịch vụ, bốn bước của huấn luyện 1-1 (đánh số vì là trình tự thật), dải hạng thành viên lấy số liệu từ cùng một nguồn với trang Hạng thành viên, phần đăng nhập, chân trang.
- **Ảnh.** Môi trường làm việc không truy cập được nguồn ảnh có giấy phép, nên không có ảnh nào được thêm; bố cục và chữ gánh phần hình ảnh. Hai khe ảnh tùy chọn (`hero`, `training`) vẫn hoạt động theo README mục 11.
- **Trang đăng nhập** là một bảng duy nhất trên nền tối. Tab có thanh trượt và hỗ trợ phím mũi tên. Khi đã đăng nhập, trang hiện "Tiếp tục" và "Chuyển tài khoản" thay cho biểu mẫu.
- **Thanh trên cùng của ba khu vực.** Một menu tài khoản thay cho nhãn vai trò và nút đổi danh tính: loại tài khoản, tên, mã, "Chuyển tài khoản", và "Công cụ mô phỏng" khi được phép.
- **Khu vực Huấn luyện viên.** Tiêu đề và ngày đang xem; nhóm chọn Ngày hoặc Tuần; bốn con số tóm tắt (số buổi, cần ghi kết quả, đã có kết quả, buổi kế tiếp); mỗi dòng mang một trong bốn trạng thái nhìn (cần ghi kết quả: vạch đỏ và nút chính; buổi kế tiếp: vạch mực; sắp tới; đã có kết quả: lùi về sau). Ngày trống có ba hành động: xem cả tuần, sang hôm sau, về hôm nay. Không có lịch giả.
- **Ngày tháng.** Thành phần `DateField` hiển thị "T7, 12/12/2026" do website định dạng, phủ lên ô chọn ngày gốc của trình duyệt; bàn phím và lịch của hệ điều hành vẫn dùng được. Cách này loại bỏ khả năng nhầm 11/12 với 12/11 do định dạng của trình duyệt.
- **Khu vực Quản lý.** Mục 4.

Chi tiết thành phần và quy tắc nằm trong `DESIGN_SYSTEM.md` mục 6, 9, 10, 12, 13, 14.

## 3. Thay đổi UX Writing

| Trước | Sau |
|---|---|
| TẬP NGHIÊM TÚC. THEO DÕI RÕ RÀNG. | TẬP HÔM NAY. MẠNH HƠN NGÀY MAI. |
| Cổng thành viên; Cổng truy cập demo | Đăng nhập |
| Vào cổng thành viên | Đăng nhập ngay |
| Chọn lối vào | Chọn loại tài khoản |
| Vào khu vực hội viên, huấn luyện viên, quản lý | Đăng nhập |
| Đổi danh tính | Chuyển tài khoản |
| Ba chất liệu thẻ thành viên | Hạng thành viên |
| Dải thông báo Preview Mode ở đầu mọi trang | Nhãn nhỏ "Dữ liệu mẫu" ở thanh trên cùng, chỉ có ở Preview Mode |
| "Nguồn: usp_…" trên từng báo cáo | Bỏ khỏi trang; tên Stored Procedure nằm trong Inspector và `FEATURE_COVERAGE.md` |
| "Theo đồng hồ của máy chủ cơ sở dữ liệu…" | "Theo giờ hệ thống…"; khi không đọc được đồng hồ của cơ sở dữ liệu: "giờ ước lượng của hệ thống" |
| "Tỷ lệ lấp đầy lúc này" | "Tỷ lệ lấp đầy gần nhất" |
| "Không kết nối được cơ sở dữ liệu. Kiểm tra SQL Server…" | "Hệ thống chưa kết nối được dữ liệu…" kèm mã lỗi `db_unavailable` để tra README mục 9 |
| Chân trang: "Website demo học thuật của đồ án…" | Dấu nhận diện, khẩu hiệu, hai liên kết thật |

Được giữ lại vì có ích cho người dùng: điều kiện đặt lịch, hạn hủy và đổi lịch, danh sách điều kiện khi bị từ chối, kỳ và phạm vi của báo cáo, ý nghĩa và cách tổng hợp của chỉ số.

Giới hạn của Demo Authentication (truy cập bằng mã, không mật khẩu, không phải cơ chế xác thực an toàn, không đưa lên Internet) không còn chiếm giao diện nhưng vẫn ghi đầy đủ trong README mục 5, `DEMO_GUIDE.md` và `API_CONTRACT.md`. Session, CSRF, kiểm tra vai trò và kiểm tra quyền sở hữu không thay đổi.

**Tài khoản mẫu.** Bốn mã 1001 đến 1004 là dữ liệu mẫu của Preview Mode, không phải dữ liệu seed. Ở Preview Mode chúng nằm trong mục "Tài khoản mẫu" thu gọn. Ở Database Mode trang đăng nhập nhận mọi mã hợp lệ qua các bước kiểm tra sẵn có và không hiển thị bốn mã này; muốn có gợi ý thì khai báo `DEMO_SAMPLE_MEMBERS`, `DEMO_SAMPLE_TRAINERS` trong `.env`. Không có Stored Procedure hay câu SQL nào được thêm để liệt kê hội viên.

## 4. Cải tiến của khu vực Quản lý

Mọi trang dùng chung năm cấp, đọc từ trên xuống: đầu trang (tên trang, câu hỏi trang trả lời, bộ lọc chính) → hàng chỉ số → khối biểu đồ → bảng chi tiết → chú thích.

- **Tổng quan** gọi ba báo cáo thay vì mười hai: doanh thu theo tháng của chi nhánh, lấp đầy theo giờ của hôm nay, tồn kho. Trang có bốn chỉ số (doanh thu tháng hiện tại, tỷ lệ lấp đầy gần nhất, cao điểm hôm nay, hàng dưới ngưỡng tồn), biểu đồ doanh thu theo tháng, biểu đồ lấp đầy theo giờ, danh sách "Cần chú ý" và đường tới bảy nhóm báo cáo. Các báo cáo khác chỉ tải khi mở trang của chúng; mỗi kết quả được trình duyệt giữ lại 30 giây (cấu hình truy vấn có từ bản trước), nên chuyển qua lại giữa các trang không gọi lại ngay.
- **Hàng chỉ số** của mỗi trang khác nhau và chỉ gồm số có trong dữ liệu: giá trị do Stored Procedure trả về, hoặc phép đếm, tổng, giá trị lớn nhất, tỷ trọng tính trên chính các dòng đã tải. Không có tăng trưởng, dự báo, điểm số hay tỷ lệ vắng mặt tự đặt. Chỉ số dẫn đầu rộng gấp đôi và là nơi duy nhất của hàng dùng màu đỏ.
- **Doanh thu:** tổng năm, cơ cấu gói và sản phẩm, tháng cao nhất, biểu đồ theo tháng, bảng theo tháng; số liệu quý và năm nằm trong phần mở rộng với ghi chú rằng chúng là cấp tổng hợp riêng, không cộng thêm vào số tháng. **Vận hành:** lượt check-in, giờ đông nhất, tỷ lệ lấp đầy cao nhất, hai biểu đồ cột theo giờ, bảng theo khung giờ có đánh dấu khung vượt sức chứa. **Hội viên và Loyalty:** thanh cơ cấu ba hạng với màu hạng nhất quán, hai danh sách nhắc chuyển bằng một nhóm chọn. **Tồn kho:** thanh mức tồn có vạch ngưỡng tối thiểu, chỉ hai mức do báo cáo trả về. **Dịch vụ PT:** biểu đồ thanh chỉ hiện khi có từ 2 đến 12 dòng. **Nhân sự:** tra cứu điều chuyển theo tháng, chỉ đọc.
- **Màu và tương phản.** Khối dữ liệu dùng nền trắng trên nền trang; chữ chính đậm hơn chữ phụ; đỏ chỉ dùng cho điều cần chú ý; cảnh báo dùng màu vàng nâu ngữ nghĩa; biểu đồ dùng bảng màu riêng đã qua bộ kiểm tra của skill dataviz trên nền trắng.
- **Thanh bên** chia ba nhóm, mục đang chọn có nền mực, bám theo khi cuộn; trên tablet và điện thoại thành hàng cuộn ngang.
- **Bộ lọc** của cả trang nằm ở đầu trang; bộ lọc chỉ thu hẹp phần hiển thị nằm trong khối mà nó tác động. Mỗi khối ghi phạm vi bằng nhãn chi nhánh hoặc nhãn "Toàn hệ thống".
- **Bảng:** tiêu đề cột tách nền, số canh phải bằng chữ số đều cỡ, dòng đổi nền khi rê, sắp xếp và tìm trên các dòng đã tải, phân trang, cuộn ngang bên trong khối trên màn hình hẹp. Không cột hay chức năng nào bị bỏ.

## 5. Animation và micro-interaction

Trang chủ: khẩu hiệu hiện từng dòng, mặt phẳng đỏ trượt vào, ba thẻ vào vị trí lệch nhịp (GSAP, chạy một lần); các khối phía dưới rõ dần khi cuộn tới; gạch chân liên kết chạy từ trái; vệt phản chiếu trên thẻ đi theo con trỏ.

Ứng dụng: nút đổi màu và co nhẹ khi nhấn; vạch đỏ của mục điều hướng trượt ra; thanh trượt của tab đăng nhập; hộp thoại, menu tài khoản và thông báo nổi rõ dần kèm trượt ngắn; dòng bảng đổi nền khi rê; ô ngày và ô giờ đổi trạng thái mượt; cột và thanh biểu đồ mọc từ đường gốc; tooltip rõ dần.

Thời lượng: rê và nhấn 120 đến 180ms, tab và điều hướng 150 đến 220ms, hộp thoại 180 đến 240ms, hiện nội dung 250 đến 450ms. Chỉ dùng `transform` và `opacity`. `prefers-reduced-motion` tắt toàn bộ. Nội dung không bị ẩn khi JavaScript của hiệu ứng lỗi. Hoạt ảnh biểu đồ là thời gian dựng hình ở trình duyệt; Inspector vẫn đo ở tầng API và backend như trước.

Thư viện: chỉ GSAP (đã có từ trước). Không thêm Lenis, React Bits hay thành phần của 21st.dev: cuộn mượt bằng thư viện can thiệp vào cuộn gốc của Safari mà không thêm thông tin, và các hiệu ứng còn lại làm được bằng CSS, không tăng kích thước gói (tệp JavaScript chính 250 kB, nén gzip 81 kB).

## 6. Kết quả đối chiếu nghiệp vụ: huấn luyện viên hủy lịch, từ chối lịch, bỏ ca

Nguồn: báo cáo giai đoạn 2 của nhóm (QT-PT-01, QT-PT-03 và các quy tắc BR-PT) và `sql/06_procedures.sql` tại commit `68392e4`.

| Câu hỏi | Kết luận |
|---|---|
| Huấn luyện viên có được hủy lịch đã đặt không? | Có. QT-PT-03 và BR-PT-21: huấn luyện viên hủy lịch "Đã đặt" bất kỳ lúc nào trước giờ bắt đầu khi không thể dạy; quản lý chi nhánh được hủy thay |
| Stored Procedure có hỗ trợ không? | Có. `usp_HuyLichPT(@MaLichHen, @BenHuy)` nhận `N'HLV'` với điều kiện hiện tại nhỏ hơn giờ bắt đầu, và đặt `GiuChoHLV = 1` (dòng 149 đến 164) |
| Hệ quả khi huấn luyện viên hủy | Buổi được trả lại gói của hội viên; suất vẫn giữ cho huấn luyện viên đó (BR-PT-15, BR-PT-35); bên hủy được ghi là "HLV" (BR-PT-22); hủy khi còn dưới 12 giờ là hủy muộn và được tính trong báo cáo hiệu suất (BR-PT-37, cột hủy muộn của `usp_HieuSuatHLV`) |
| Huấn luyện viên có thao tác "từ chối lịch" không? | Không có trong báo cáo. Hội viên đặt thẳng vào ca đang mở, không qua bước duyệt |
| Hủy lịch và bỏ ca có khác nhau không? | Khác. Ca làm việc là thiết lập của quản lý chi nhánh (QT-PT-01): `usp_ThemCaLamViec`, `usp_BoCaLamViec`. Bỏ ca đã có lịch thì ca chuyển "Ngừng", các lịch đã đặt không bị ảnh hưởng |
| Vì sao khu vực Huấn luyện viên chưa có nút hủy? | Giới hạn phạm vi bàn giao (hai Stored Procedure: xem lịch dạy, ghi kết quả), không phải quy tắc nghiệp vụ cấm |

Chức năng này **không được triển khai** trong đợt tinh chỉnh vì chưa được duyệt; phạm vi hai Stored Procedure được giữ nguyên. Nếu được duyệt, có hai điểm phải xử lý ở tầng web: `usp_HuyLichPT` không nhận `@MaHLV` nên backend phải tự xác nhận lịch thuộc huấn luyện viên của phiên (qua `usp_LichDayHLV`) trước khi gọi, và giao diện cần cảnh báo hủy muộn khi còn dưới 12 giờ.

## 7. Kết quả đối chiếu điều kiện và quyền lợi của hạng

Nguồn: báo cáo (QT-BH-02, QT-BH-05, QT-BH-06), bảng `HANG` trong `sql/01_create.sql` và dữ liệu của nó trong `sql/05_seed/seed.sql` (dòng 46 và 47).

| Hạng | Tổng chi tiêu 12 tháng | Giảm trên mỗi hóa đơn | Tích điểm |
|---|---|---|---|
| Silver | Không yêu cầu; hạng của hội viên mới (BR-BH-20) | 0% | 1 điểm cho mỗi 100.000 đ |
| Gold | Từ 10.000.000 đ | 5% | 1 điểm cho mỗi 100.000 đ |
| Platinum | Từ 30.000.000 đ | 10% | 1 điểm cho mỗi 100.000 đ |

- Chi tiêu xét hạng là tổng hóa đơn đã thanh toán trong 12 tháng gần nhất (BR-BH-26); hội viên giữ hạng cao nhất mà chi tiêu đạt ngưỡng (BR-BH-27); hạng được cập nhật ngay khi có hóa đơn mới (BR-BH-28) và được rà lại mỗi ngày, có thể lên, giữ hoặc xuống (QT-BH-06, BR-BH-29, `usp_XetHangDauNgay`).
- Mỗi hóa đơn áp dụng một mức giảm theo hạng tại thời điểm lập, tính trên tổng tiền và không đổi về sau (QT-BH-02, BR-BH-13).
- Điểm tính theo từng hóa đơn, làm tròn xuống, phần lẻ không cộng dồn (BR-BH-22); điểm chỉ tích lũy và hiển thị, không quy đổi (BR-BH-25).
- Đồ án không định nghĩa quyền lợi nào khác theo hạng. Trang Hạng thành viên vì vậy chỉ nêu giảm giá hóa đơn và tích điểm; không có voucher, khuyến mãi, phòng VIP hay quyền đặt lịch ưu tiên. Một bài kiểm thử giữ ràng buộc này.

**Phụ thuộc cần biết.** Không Stored Procedure nào trong phạm vi 27 SP trả về bảng `HANG`, và website không truy vấn bảng trực tiếp. Nội dung trang Hạng thành viên là nội dung tĩnh trong `client/src/content/tiers.js`, khớp seed của commit `68392e4`. Nếu nhóm đổi ngưỡng hay tỷ lệ trong seed thì phải sửa tệp này; bài kiểm thử "số liệu hạng khớp bảng HANG" ghi rõ nguồn để việc đối chiếu lại nhanh. Hạng, điểm và mức chi tiêu của từng hội viên trong khu vực Hội viên vẫn là dữ liệu động từ `usp_XemHangVaGoi`; trang công khai không hiển thị tên, mã, điểm hay chi tiêu của bất kỳ hội viên nào.

## 8. Tổ chức lại công cụ mô phỏng cửa kiểm soát

Theo QT-HV-03, hội viên quẹt thẻ và thiết bị tại cửa ghi nhận lượt ra vào. Công cụ đóng vai thiết bị đó: hội viên là đối tượng được ghi nhận, người vận hành là người thực hiện.

- Đường dẫn mới `/cong-cu-mo-phong/cua-kiem-soat`; đường dẫn cũ tự chuyển sang. Vẫn gọi `usp_CheckIn` và `usp_CheckOut`, không đổi gì ở hai Stored Procedure.
- Đã gỡ liên kết khỏi trang đăng nhập, khỏi lịch dạy của huấn luyện viên và khỏi thanh bên của quản lý. Khu vực Hội viên không có chức năng check-in.
- Lối vào của người trình bày: mục "Công cụ mô phỏng" trong menu tài khoản và một liên kết trong bảng Inspector.
- Hai lớp giới hạn ở backend, kiểm tra tại từng endpoint: cấu hình `DEMO_TOOLS_ENABLED` (mặc định bật ở Preview Mode, **tắt ở Database Mode** vì công cụ ghi dữ liệu) và loại phiên (chỉ huấn luyện viên hoặc quản lý). Phiên hội viên nhận `403` ở cả ba endpoint; trước đây hội viên tự quẹt được thẻ của mình, khả năng đó đã bị bỏ.
- Session, CSRF, kiểm tra dữ liệu và xử lý lỗi giữ nguyên. Không thêm bảng tài khoản hay vai trò SQL.

## 9. Kết quả kiểm thử

Chạy trên Linux, Node 22.23, npm 10.9, từ một bản giải nén sạch của gói giao.

| Hạng mục | Kết quả |
|---|---|
| `npm ci` | Thành công |
| `npm run build` | Thành công |
| `npm test` | 115 bài đạt: 80 backend, 35 frontend. Backend thêm 3 bài (công cụ mô phỏng tắt bằng cấu hình, mặc định theo chế độ dữ liệu, tài khoản mẫu); bài "hội viên tự quẹt thẻ của mình" được thay bằng bài "hội viên bị từ chối". Frontend thêm 11 bài về nội dung hạng, đường dẫn và rà câu chữ. Một bài cũ được sửa theo lời nhắn lỗi mới (thiếu cấu hình ở Database Mode): tên biến còn thiếu chuyển từ lời nhắn sang `details.missing` |
| `npm run sql:check` | 27 Stored Procedure khớp tham số và tên cột với `06_procedures.sql` của commit `68392e4` (đối chiếu theo văn bản) |
| `npm audit` | 0 lỗ hổng |
| Chạy Preview Mode | Các route chính phản hồi; phiên chưa đăng nhập nhận `401` ở API dữ liệu và ở công cụ mô phỏng |
| Database Mode thiếu cấu hình | Trả `503`, không rơi sang dữ liệu mẫu; danh sách tài khoản mẫu rỗng; công cụ mô phỏng tắt |
| Chụp màn hình (`npm run shots`) | 142 ảnh màn hình và 14 ảnh thành phần ở 9 viewport từ 360×800 tới 1920×1080; 0 trường hợp tràn ngang; 0 lỗi console; hai đường dẫn cũ chuyển hướng đúng |
| Vùng chạm (`npm run taps`) | 21 màn hình ở 390×844: mọi nút, ô nhập và liên kết đứng riêng đạt 44px |
| Tương phản thẻ (`npm run contrast`) | 66 vùng chữ, năm vị trí vệt phản chiếu, tất cả đạt; tỷ lệ thấp nhất 5,05 |

Mọi kiểm thử trên là kiểm thử tầng web trên dữ liệu mẫu, bằng Chromium với viewport mô phỏng. **Chưa kiểm thử:** SQL Server thật (kiểm thử tích hợp vẫn ở trạng thái bỏ qua), Safari và WebKit, thiết bị iPhone hoặc iPad thật, Firefox, trình đọc màn hình.

Hai điều chỉnh của công cụ chụp: ảnh cả trang được chụp bằng cách kéo dài viewport thay cho chế độ `fullPage` của Playwright, vì chế độ đó dựng sai cỡ chữ tính theo bề rộng viewport; và `tests/visual/preview-server.mjs` giữ đồng hồ của dữ liệu mẫu ở 10:30 để ảnh có đủ trạng thái dù chụp vào giờ nào. Tệp này chỉ phục vụ việc chụp, không tham gia khi chạy website.

## 10. Vấn đề chưa xử lý

1. Huấn luyện viên hủy lịch chưa có trên website; chờ quyết định về phạm vi (mục 6).
2. Nội dung hạng là nội dung tĩnh phụ thuộc seed (mục 7). Cách bỏ phụ thuộc là một Stored Procedure đọc bảng `HANG` do người phụ trách SQL cung cấp; website không tự viết truy vấn đó.
3. Tài khoản mẫu ở Database Mode do người chạy khai báo; website không xác minh các mã đó tồn tại.
4. Chưa có ảnh thương hiệu vì không có nguồn ảnh có giấy phép trong môi trường làm việc.
5. Dữ liệu mẫu bám theo đồng hồ của máy: chạy Preview Mode trước 7 giờ sáng thì chưa buổi nào ghi được kết quả. Đây là hành vi đúng quy tắc, đã có từ bản trước.
6. Các mục chưa kiểm chứng trên SQL Server trong `FINAL_VERIFICATION_REPORT.md` vẫn còn nguyên; đợt này không thay đổi tầng dữ liệu.

## 11. Việc cần kiểm tra trên máy cá nhân

1. `npm ci`, `npm run build`, `npm test` trên macOS; kết quả mong đợi là 115 bài đạt.
2. `npm run dev:preview`: xem trang chủ, trang Hạng thành viên, trang đăng nhập, ba khu vực trên Safari của Mac, iPhone và iPad (README mục 6). Chú ý chuỗi mở đầu của hero, thanh bên bám theo khi cuộn ở khu vực Quản lý, ô chọn ngày (bấm vào phải mở lịch của hệ điều hành) và hàng điều hướng cuộn ngang trên điện thoại.
3. Database Mode: `npm run db:check`, rồi đăng nhập bằng một mã hội viên, một mã huấn luyện viên và một chi nhánh có thật. Xác nhận trang đăng nhập không hiện bốn mã 1001 đến 1004 và không có nhãn "Dữ liệu mẫu".
4. Đặt `DEMO_TOOLS_ENABLED=true`, khởi động lại backend, đăng nhập bằng tài khoản quản lý hoặc huấn luyện viên và mở "Công cụ mô phỏng" từ menu tài khoản. Xác nhận phiên hội viên không thấy mục này.
5. So `client/src/content/tiers.js` với bảng `HANG` trong cơ sở dữ liệu thật nếu seed đã thay đổi sau commit `68392e4`.
6. Trang Tổng quan của Quản lý trên dữ liệu thật: ba báo cáo tải được, "Tỷ lệ lấp đầy gần nhất" hiện "Chưa có số liệu" khi bảng tổng hợp theo giờ chưa có dữ liệu của hôm nay.
7. Chạy lại `npm run shots`, `npm run taps`, `npm run contrast` nếu muốn bộ ảnh và số đo trên máy của mình.
