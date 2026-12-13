# DEMO_GUIDE — FitLife Hub

Năm kịch bản trình diễn website. Mỗi kịch bản ghi rõ chạy được ở chế độ nào, cần chuẩn bị gì và điều gì không nên khẳng định khi trình bày.

## 1. Trước khi trình diễn

| Chế độ | Dùng khi | Khởi động | Điều được phép nói |
|---|---|---|---|
| Preview Mode | Giới thiệu giao diện và luồng thao tác | `npm ci`, rồi `npm run dev:preview` (hoặc `npm run build` và `npm run start:preview`) | Đây là dữ liệu minh họa trong mã nguồn. Không có lời gọi SQL Server nào, và thời gian hiển thị không phải số đo hiệu năng |
| Database Mode | Trình diễn nghiệp vụ thật trên cơ sở dữ liệu của đồ án | SQL Server cá nhân đang chạy, `web/.env` đã cấu hình, `npm run db:check` không còn dòng `LỆCH` hoặc `LỖI`, rồi `npm run dev` | Mọi kết quả đến từ Stored Procedure trong `sql/06_procedures.sql` |

Việc cần làm trước buổi trình diễn ở Database Mode:

1. Chạy `npm run db:check` và đọc dòng đồng hồ. Mọi quy tắc thời gian (khung đặt lịch 2 giờ đến 14 ngày, hạn hủy 12 giờ, mốc 15 phút, cửa sổ đánh giá 7 ngày) tính theo đồng hồ của SQL Server.
2. Chọn sẵn các mã tài khoản theo README mục 3.5: một hội viên có gói PT còn buổi, một huấn luyện viên có lịch dạy trong ngày, một chi nhánh, một mã cửa. Có thể khai báo chúng trong `DEMO_SAMPLE_MEMBERS` và `DEMO_SAMPLE_TRAINERS` để trang đăng nhập gợi ý sẵn ở mục "Tài khoản mẫu"; bốn mã 1001 đến 1004 chỉ có ở Preview Mode.
3. Nếu trình diễn kịch bản 3, đặt `DEMO_TOOLS_ENABLED=true` trong `.env`: công cụ mô phỏng cửa kiểm soát tắt mặc định ở Database Mode vì nó ghi dữ liệu.
4. Thao tác thử một lượt. Bộ kịch bản này chưa từng được chạy trên SQL Server thật; lượt thử là lần kiểm chứng đầu tiên.
5. Nếu dùng Inspector, đặt `INSPECTOR_ENABLED=true` và khởi động lại backend.

Website không seed lại và không sửa dữ liệu. Thao tác ghi ở Database Mode (đặt, hủy, đổi lịch, đánh giá, ghi kết quả, check-in, check-out) thay đổi dữ liệu thật và không có nút hoàn tác: chỉ làm trên cơ sở dữ liệu cá nhân.

**Một lịch hẹn không đi hết vòng đời trong một buổi trình diễn.** Lịch mới phải cách hiện tại ít nhất 2 giờ; kết quả chỉ ghi được sau giờ bắt đầu và cần lượt check-in đúng lúc; đánh giá chỉ áp dụng cho buổi đã hoàn thành. Vì vậy các kịch bản dưới đây dùng những lịch hẹn khác nhau cho từng bước: đặt một lịch mới, ghi kết quả cho một buổi đã tới giờ, đánh giá một buổi đã hoàn thành từ trước.

## 2. Kịch bản 1: Hội viên

Mục tiêu: hội viên xem hạng và gói, đặt một buổi PT, đổi hoặc hủy, xem lịch sử và hóa đơn.

| Bước | Thao tác | Stored Procedure | Điều cần chỉ ra |
|---|---|---|---|
| 1 | Trang "Đăng nhập", loại tài khoản Hội viên, nhập mã | `usp_XemHangVaGoi` | Truy cập bằng mã tài khoản, không có mật khẩu: đây là Demo Authentication, không phải cơ chế xác thực an toàn |
| 2 | Tổng quan | `usp_XemHangVaGoi`, `usp_LichPTSapToi` | Chất liệu thẻ chọn theo tên hạng; tiến trình hạng dùng đúng hai cột SP trả về và ghi công thức |
| 3 | Lịch PT, "Đặt lịch", chọn ngày và giờ, xác nhận | `usp_XemSuatTrong`, `usp_DatLichPT` | Chỉ hiển thị suất SP trả về; nút xác nhận khóa trong lúc gửi |
| 4 | Lịch PT, "Đổi lịch" trên một lịch đang có | `usp_XemSuatTrong`, `usp_DoiLichPT` | Một lần đổi là đúng một lời gọi `usp_DoiLichPT` |
| 5 | Lịch PT, "Hủy lịch" | `usp_HuyLichPT` | Bên hủy do backend gán; khi còn dưới 12 giờ, giao diện báo trước rằng yêu cầu có thể bị từ chối |
| 6 | Lịch sử, đánh giá một buổi đã hoàn thành | `usp_LichSuBuoiPT`, `usp_DanhGiaBuoiPT` | Dùng buổi đã hoàn thành có sẵn, không phải lịch vừa đặt |
| 7 | Hóa đơn, mở một hóa đơn | `usp_TraCuuHoaDon`, `usp_XemChiTietHoaDon` | Backend xác nhận hóa đơn thuộc hội viên trước khi lấy chi tiết |

Preview Mode: hội viên 1001 (Silver) đi được cả bảy bước. 1002 (Gold) và 1003 (Platinum) để so sánh thẻ của ba hạng; 1003 có hai gói PT nên bước 4 rơi vào chế độ "chưa xác định được gói". 1004 không có gói PT, dùng để xem trạng thái rỗng.

Database Mode: cần một hội viên seed có gói PT còn buổi (bước 3 đến 5) và có ít nhất một buổi "Đã hoàn thành" trong 7 ngày gần nhất chưa đánh giá (bước 6). Không có buổi như vậy thì bỏ bước 6 và nói rõ lý do.

## 3. Kịch bản 2: Huấn luyện viên

Mục tiêu: huấn luyện viên xem lịch dạy và ghi kết quả buổi tập; cơ sở dữ liệu quyết định yêu cầu có hợp lệ hay không.

| Bước | Thao tác | Stored Procedure | Điều cần chỉ ra |
|---|---|---|---|
| 1 | Trang "Đăng nhập", loại tài khoản Huấn luyện viên | `usp_HieuSuatHLV` (kiểm tra mã) | Mã huấn luyện viên nằm trong phiên ở backend; trình duyệt không gửi lại mã này |
| 2 | Lịch dạy, chế độ Ngày; chuyển "Hôm trước", "Hôm sau" | `usp_LichDayHLV` | Chỉ có các cột SP trả về; lịch đã hủy không xuất hiện |
| 3 | Chế độ Tuần | `usp_LichDayHLV`, bảy lần | SP trả một ngày mỗi lần, nên tuần là bảy lời gọi; Inspector hiển thị đủ bảy |
| 4 | "Ghi kết quả" cho một buổi đã tới giờ, chọn "Đã hoàn thành" | `usp_GhiKetQuaBuoiPT` | Hộp thoại nêu điều kiện check-in trước khi gửi |
| 5 | Ghi kết quả cho một buổi mà hội viên không check-in | `usp_GhiKetQuaBuoiPT` | SP từ chối bằng `RETURN 1`; giao diện liệt kê các điều kiện và không đoán nguyên nhân |

Preview Mode, huấn luyện viên NV0003, năm buổi trong ngày hiện tại:

| Buổi | Hội viên | Tình trạng check-in trong dữ liệu minh họa | Kết quả khi ghi |
|---|---|---|---|
| 07:00 | 1101 | Vào 06:50, chưa ra | "Đã hoàn thành" được chấp nhận |
| 08:00 | 1102 | Không có lượt check-in | "Đã hoàn thành" bị từ chối; "Vắng mặt" được chấp nhận sau 08:15 |
| 09:00 | 1103 | Vào 08:40, ra 09:20 (trước giờ kết thúc) | "Đã hoàn thành" bị từ chối |
| 11:00 | 1104 | Không có | Tùy thời điểm trình diễn; xem kịch bản 3 |
| 13:00 | 1105 | Không có | Tùy thời điểm trình diễn |

Trước giờ bắt đầu của một buổi, mọi yêu cầu ghi kết quả cho buổi đó đều bị từ chối, đúng như quy tắc. Kết quả đã ghi không sửa lại được; khởi động lại backend để đưa dữ liệu minh họa về ban đầu.

Database Mode: cần một huấn luyện viên có buổi "Đã đặt" đã tới giờ trong ngày. Để bước 4 được chấp nhận, hội viên của buổi đó phải có lượt check-in tại đúng chi nhánh, giờ vào không muộn hơn 15 phút sau giờ bắt đầu. Nếu dữ liệu seed không có trường hợp này, tạo lượt check-in bằng kịch bản 3 trước giờ bắt đầu, hoặc chỉ trình diễn bước 5.

## 4. Kịch bản 3: Cửa kiểm soát

Mục tiêu: minh họa thao tác check-in và check-out tại cửa. Theo quy trình của đồ án, hội viên quẹt thẻ và **thiết bị tại cửa** ghi nhận lượt vào, lượt ra; hội viên không tự ghi lượt cho mình. Công cụ này đóng vai thiết bị đó để người trình bày tạo lượt check-in, không phải máy quét thẻ và không thuộc khu vực của loại tài khoản nào.

| Bước | Thao tác | Stored Procedure | Điều cần chỉ ra |
|---|---|---|---|
| 1 | Đăng nhập bằng tài khoản Quản lý hoặc Huấn luyện viên, mở menu tài khoản ở góc trên bên phải, chọn "Công cụ mô phỏng" (hoặc mở từ bảng Inspector) | | Công cụ chỉ mở được khi backend bật `DEMO_TOOLS_ENABLED` và phiên là huấn luyện viên hoặc quản lý; phiên hội viên bị từ chối ở backend |
| 2 | Nhập mã hội viên, chọn chi nhánh và cửa, "Check-in" | `usp_CheckIn` | Mã cửa ghép theo mẫu của seed; website không đọc bảng cửa |
| 3 | Check-in một hội viên không có gói đúng khu | `usp_CheckIn` | SP từ chối; nhật ký ghi "Bị từ chối", không có dòng thành công giả |
| 4 | "Check-out" | `usp_CheckOut` | Đóng lượt đang mở gần nhất, không cần mã cửa |
| 5 | Quay lại Vận hành hoặc Lịch sử check-in của hội viên | `usp_CheckInTrongNgay`, `usp_LichSuCheckIn` | Lượt vừa tạo xuất hiện ở báo cáo đọc |

Bố trí cửa theo `sql/05_seed/seed.sql`: mọi chi nhánh có hai cửa Gym (`G1`, `G2`) và một cửa Yoga (`Y1`); chỉ chi nhánh số chẵn (CN02, CN04, ..., CN12) có cửa Spa (`S1`). Chi nhánh số lẻ không có cửa Spa, nên ô "Khu và cửa" không đưa ra lựa chọn Spa ở các chi nhánh này; khi đang chọn Spa mà chuyển sang chi nhánh số lẻ, công cụ tự chuyển về cửa Gym 1. Mã cửa gõ tay không tồn tại (ví dụ `CN01S1`) vẫn được gửi đi và bị `usp_CheckIn` từ chối.

Preview Mode: hội viên 1001 vào được `CN01G1` (gói Gym). Hội viên 1004 (chỉ có gói Spa) bị từ chối ở `CN01G1`, bị từ chối ở `CN01S1` (cửa không tồn tại) và được chấp nhận ở `CN04S1`. Cửa `CN02S1` được đặt ngừng hoạt động trong dữ liệu minh họa nên luôn từ chối; không dùng cửa này cho trường hợp thành công.

Database Mode: chọn hội viên có gói Spa còn hạn và một cửa Spa ở chi nhánh số chẵn, ví dụ `CN04S1`. Trong dữ liệu seed mọi cửa đều ở trạng thái Hoạt động, nên trường hợp cửa ngừng hoạt động chỉ có ở Preview Mode.

Nối với kịch bản 2 ở Preview Mode: check-in hội viên 1104 tại `CN01G1` **trước 11:15**, rồi sau 11:00 vào Lịch dạy của NV0003 và ghi "Đã hoàn thành" cho buổi 11:00: yêu cầu được chấp nhận. Sau 11:15, lượt check-in đã quá muộn so với mốc 15 phút và yêu cầu bị từ chối; điều này cũng minh họa đúng quy tắc. Buổi 13:00 của hội viên 1105 dùng được tương tự với mốc 13:15.

Database Mode: mỗi lượt check-in được chấp nhận ghi một dòng thật vào `LUOT_CHECK_IN`. Hội viên cần có gói còn hạn trùng khu với cửa.

## 5. Kịch bản 4: Quản lý

Mục tiêu: quản lý chi nhánh đọc 12 báo cáo. Website chỉ trình bày kết quả của Stored Procedure, không tính thêm chỉ số.

| Bước | Màn hình | Stored Procedure | Điều cần chỉ ra |
|---|---|---|---|
| 1 | Tổng quan | `usp_DoanhThuChiNhanh`, `usp_TyLeLapDay`, `usp_BaoCaoTonKho` | Trang chỉ gọi ba báo cáo: doanh thu theo tháng của chi nhánh, lấp đầy theo giờ của hôm nay, sản phẩm dưới ngưỡng tồn. Mọi chỉ số lấy từ kết quả của SP; không có tăng trưởng hay dự báo. "Tỷ lệ lấp đầy gần nhất" là khung giờ gần nhất có số liệu, không phải số người có mặt tức thời |
| 2 | Vận hành, chọn "Hôm trước" | `usp_CheckInTrongNgay`, `usp_TyLeLapDay` | Lượt check-in theo giờ khác với số người có mặt; tỷ lệ trên 100% được giữ nguyên |
| 3 | Doanh thu | `usp_DoanhThuChiNhanh`, `usp_SoSanhDoanhThu` | Tháng, quý, năm là ba cấp tổng hợp riêng; bảng so sánh là toàn hệ thống |
| 4 | Hiệu quả bán hàng | `usp_SanPhamBanChay`, `usp_GoiDoanhThuCao` | Tiêu chí xếp hạng và số dòng tối đa là của SP |
| 5 | Hội viên và Loyalty | `usp_PhanBoHang`, `usp_NhacGiaHan` | Hai danh sách nhắc gia hạn là hai nhóm khác nhau; website không gửi tin nhắn |
| 6 | Tồn kho | `usp_BaoCaoTonKho` | Cờ dưới ngưỡng do SP trả; bộ lọc chỉ lọc trên các dòng đã tải |
| 7 | Dịch vụ PT | `usp_HoaHongPT`, `usp_HieuSuatHLV` | SP trả toàn hệ thống; lựa chọn "Chi nhánh đang chọn" chỉ thu hẹp phần hiển thị |
| 8 | Nhân sự | `usp_BaoCaoDieuChuyen` | Báo cáo chỉ đọc; tháng không có điều chuyển hiển thị trạng thái rỗng |
| 9 | Đổi chi nhánh ở thanh trên | | Báo cáo theo chi nhánh đổi theo; báo cáo toàn hệ thống giữ nguyên. Mỗi khối báo cáo ghi phạm vi của nó bằng nhãn tên chi nhánh hoặc nhãn "Toàn hệ thống" |

Tên Stored Procedure không còn ghi trên các trang báo cáo. Muốn chỉ ra trang nào gọi Stored Procedure nào, bật Performance Inspector (kịch bản 5): bảng Inspector liệt kê từng lời gọi kèm tên SP.

Preview Mode: chọn FitLife Quận 1 (CN01). Khung 18 giờ có tỷ lệ lấp đầy 105%. Điều chuyển nhân sự chỉ có ở tháng cách ngày hiện tại khoảng 180 ngày; tháng hiện tại hiển thị trạng thái rỗng. Mọi con số ở chế độ này là dữ liệu minh họa.

Database Mode: `usp_TyLeLapDay` đọc bảng tổng hợp theo giờ cho các giờ đã qua. Nếu bảng đó chưa được nạp cho ngày đang xem, báo cáo rỗng và giao diện ghi "chưa có số liệu"; đây không phải lỗi của website.

## 6. Kịch bản 5: Thiết kế vật lý và Performance Inspector

Mục tiêu: cho thấy mỗi thao tác trên giao diện tương ứng với Stored Procedure nào, và ghi lại thời gian gọi quan sát được từ tầng ứng dụng. Kịch bản này **không** đo hiệu năng của SQL Server.

Liên hệ với năm vấn đề của đề bài. Tên vấn đề lấy từ phần đầu `sql/10_kiem_chung.sql` của nhóm (commit `68392e4`): "VĐ1 quyền vào cửa, VĐ2 chống trùng lịch, VĐ3 số liệu bảng tổng hợp, VĐ4 hạng và thanh toán, VĐ5 điều chuyển". Cột "Thao tác trên website" chỉ nêu màn hình gọi tới Stored Procedure liên quan; việc kiểm chứng từng vấn đề thuộc `sql/10_kiem_chung.sql` và `sql/11_test_dat_dong_thoi.sql`, không thuộc website.

| Vấn đề | Tên theo script của nhóm | Thao tác trên website chạm tới | Stored Procedure |
|---|---|---|---|
| VĐ1 | Quyền vào cửa | Mô phỏng cửa kiểm soát: hội viên quét cửa của khu không có gói còn hạn thì bị từ chối | `usp_CheckIn`, `usp_CheckOut` |
| VĐ2 | Chống trùng lịch | Đặt, đổi, hủy lịch PT; lịch dạy; ghi kết quả | `usp_XemSuatTrong`, `usp_DatLichPT`, `usp_DoiLichPT`, `usp_HuyLichPT`, `usp_LichDayHLV`, `usp_GhiKetQuaBuoiPT` |
| VĐ3 | Số liệu bảng tổng hợp | Vận hành (tỷ lệ lấp đầy), Doanh thu | `usp_TyLeLapDay`, `usp_DoanhThuChiNhanh`, `usp_SoSanhDoanhThu` |
| VĐ4 | Hạng và thanh toán | Tổng quan của hội viên, thẻ thành viên, phân bổ hạng. Thanh toán nằm ngoài phạm vi website | `usp_XemHangVaGoi`, `usp_PhanBoHang` |
| VĐ5 | Điều chuyển | Dịch vụ PT (hoa hồng tách theo chi nhánh), Nhân sự | `usp_HoaHongPT`, `usp_HieuSuatHLV`, `usp_BaoCaoDieuChuyen` |

Những điều có căn cứ trong mã nguồn SQL và nói được khi trình bày:

- VĐ3: `usp_TyLeLapDay` đọc bảng tổng hợp `THONG_KE_LAP_DAY_GIO` cho các giờ đã qua và chỉ tính trực tiếp giờ hiện tại; `usp_DoanhThuChiNhanh` đọc bảng tổng hợp `THONG_KE_DOANH_THU_THANG`.
- VĐ5: `usp_HoaHongPT` trả một dòng cho mỗi cặp huấn luyện viên và chi nhánh, nên huấn luyện viên điều chuyển giữa tháng có hai dòng; màn hình Dịch vụ PT hiển thị đúng như vậy.
- VĐ2: khi hai yêu cầu cùng đặt một suất, script của nhóm kỳ vọng yêu cầu sau nhận `RETURN 1` hoặc bị chỉ mục duy nhất `UX_LICH_HEN_PT_HLV_GiuCho` chặn (lỗi 2601). Backend chuyển cả hai trường hợp thành lời từ chối: `RETURN 1` thành thông báo liệt kê điều kiện, lỗi 2601 trên chỉ mục đó thành "Suất này vừa có người khác đặt". Hành vi này mới được kiểm thử bằng driver giả, chưa chạy trên SQL Server.

Lý do thiết kế, index, phân vùng và kết quả đo thuộc báo cáo của nhóm và `sql/09_measure.sql`; website không chứng minh các nội dung đó.

Các bước:

1. Bật Inspector, đặt "Nhãn phiên đo". Nên dùng đúng nhãn giai đoạn mà nhóm dùng trong `sql/09_measure.sql` (ví dụ "Baseline", "Sau tối ưu", "Chỉ index", "Chỉ partition", "Index + Partition") để hai nguồn số liệu dễ đặt cạnh nhau.
2. Đi qua một trình tự cố định, ví dụ: Vận hành, Doanh thu, Tồn kho, rồi đặt một lịch PT.
3. Mở tab Nhật ký: mỗi request có endpoint, từng Stored Procedure, thời gian gọi SP đo tại backend, số result set, số dòng, mã RETURN, API latency đo tại trình duyệt.
4. Khi có một trạng thái khác của cơ sở dữ liệu để so sánh (ví dụ sau khi nhóm áp dụng phân vùng), đổi nhãn, lặp lại đúng trình tự, rồi mở tab "Đối chiếu hai phiên".

Giới hạn cần nói rõ:

- Thời gian "Gọi SP" gồm cả thời gian truyền dữ liệu qua driver; nó không phải CPU time hay logical reads.
- Bảng đối chiếu không kiểm soát bộ đệm, số lần lặp hay tải đồng thời. Số lần gọi ít thì trung vị dao động mạnh.
- Ở Preview Mode, mọi thời gian là thời gian xử lý dữ liệu minh họa và không dùng làm số đo.
- Bản bàn giao này không thực hiện phân vùng, không chứa số đo nào trên SQL Server và không khẳng định hiệu quả tối ưu.

## 7. Câu hỏi thường gặp khi trình diễn

| Câu hỏi | Trả lời ngắn |
|---|---|
| Hạng thành viên và quyền lợi lấy từ đâu? | Trang "Hạng thành viên" là nội dung tĩnh đã đối chiếu với báo cáo (QT-BH-02, QT-BH-05, QT-BH-06) và bảng `HANG` trong seed: Silver 0 đ và 0%, Gold từ 10.000.000 đ và 5%, Platinum từ 30.000.000 đ và 10%. Không Stored Procedure nào trong phạm vi trả bảng `HANG`, nên nếu nhóm đổi seed thì cần sửa `client/src/content/tiers.js`. Hạng và điểm của từng hội viên trong khu vực Hội viên vẫn đến từ `usp_XemHangVaGoi` |
| Huấn luyện viên có hủy được lịch không? | Theo báo cáo (QT-PT-03, BR-PT-21) thì có, và `usp_HuyLichPT` nhận `@BenHuy = N'HLV'`. Bản v2 đã cài đặt hủy lịch của chính HLV; trước giờ bắt đầu, dưới 12 giờ tính hủy muộn. Khung giờ vẫn giữ chỗ, buổi trả lại vào gói. Kiểm thử SQL Server thật còn chờ |
| Vì sao không có đăng nhập bằng mật khẩu? | Cơ sở dữ liệu của đồ án không có bảng tài khoản, và phần web không thêm bảng. Trang đăng nhập chỉ nhận mã tài khoản và kiểm tra mã bằng Stored Procedure đọc; đây là Demo Authentication, không phải cơ chế bảo mật |
| Vì sao lời từ chối không nêu lý do? | Các Stored Procedure ghi chỉ trả `RETURN 1`. Giao diện liệt kê các điều kiện của SP thay vì đoán |
| Vì sao lịch tuần gọi SP bảy lần? | `usp_LichDayHLV` chỉ nhận một ngày |
| Vì sao mã cửa phải ghép tay? | Không Stored Procedure nào trong phạm vi trả danh sách cửa, và website không truy vấn bảng trực tiếp |
| Website có sửa schema hay Stored Procedure không? | Không. Website chỉ gọi 27 Stored Procedure có sẵn và một câu `SELECT SYSDATETIME()` để đọc đồng hồ, tắt được bằng `DB_CLOCK_QUERY=false` |

## Bổ sung v2 — HLV hủy lịch PT

1. Chạy Preview Mode. Đăng nhập HLV `NV0003`, chọn chế độ Tuần hoặc ngày có lịch sắp tới. Ví dụ hội viên `1001` có lịch sau ngày seed 2 ngày lúc 07:00.
2. Chọn Hủy lịch, kiểm tra hội viên, chi nhánh, ngày giờ và xác nhận. Nếu còn dưới 12 giờ, hộp thoại báo hủy muộn. Không hủy nếu không muốn thay đổi dữ liệu.
3. Sau thành công, lịch không còn hiện ở lịch dạy vì SP loại lịch đã hủy; chuyển sang hội viên tương ứng để xem lịch sử ghi bên hủy, số buổi còn có thể đặt tăng một nếu có gói PT và lịch thuộc gói. Suất của HLV vẫn không được đặt lại.
4. Quản lý xem báo cáo Dịch vụ PT, tháng **ngày tập**, cùng chi nhánh: HLV hủy tăng 1; nếu hủy muộn thì số hủy muộn tăng 1. Preview cộng thay đổi mới vào số liệu báo cáo mẫu.
5. Database Mode: chọn lịch seed có thật thuộc HLV, trước giờ bắt đầu; chỉ thực hiện trên CSDL cá nhân. Dùng Inspector kiểm tra SP đọc xác minh quyền và SP hủy. Đối chiếu kết quả với SP đọc và báo cáo của nhóm.

Chưa có hệ thống gửi thông báo. Lịch sử không thể hiển thị thời điểm hủy vì `usp_LichSuBuoiPT` không trả cột này. Quản lý hủy hộ vẫn ngoài phạm vi. HLV xem thu nhập PT đã bổ sung ở v3 (xem dưới).

## Bổ sung v3 — Thu nhập PT của HLV

Đăng nhập NV0003, chọn **Thu nhập PT**, đổi tháng/năm, xem tổng thu nhập, số buổi hoàn thành và chi tiết theo chi nhánh. Có thể dùng NV0010 (fixture báo cáo có hai chi nhánh) để xem phân bổ nhiều chi nhánh. Đổi sang NV0008 để xác nhận dữ liệu chỉ của tài khoản mới. So sánh với báo cáo Dịch vụ PT của quản lý trong cùng kỳ; Database Mode cần đối chiếu với kết quả EXEC thực tế đã lọc mã HLV. Preview là số liệu minh họa của báo cáo hiện có, không phản ánh đầy đủ từng thao tác ghi nhận buổi tập.
