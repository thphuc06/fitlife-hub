# DESIGN_SYSTEM — FitLife Hub

Tài liệu ghi các quyết định thiết kế **đã áp dụng trong mã nguồn** của bản bàn giao cuối (Batch A và Batch B). Giá trị gốc nằm ở `client/src/styles/tokens.css`; tài liệu này giải thích cách dùng. Tỷ lệ tương phản tính theo công thức WCAG 2.x từ mã màu, riêng thẻ thành viên được đo trên điểm ảnh đã render.

## 1. Định hướng

Hướng thiết kế là **Refined Strength**: mạnh, gọn, có kỷ luật. Hai bề mặt dùng chung một bộ nhận diện:

| Bề mặt | Lớp CSS | Tính chất | Dùng ở đâu |
|---|---|---|---|
| Premium Fitness | `.theme-public` | Nền tối, chữ hiển thị lớn, khoảng trống rộng | Trang chủ, Cổng truy cập demo |
| Modern Lifestyle | `.theme-app` | Nền sáng ấm, mật độ thông tin cao hơn, ưu tiên đọc nhanh | Khu vực Hội viên, Huấn luyện viên, Quản lý |

**Góc nghiêng 12°** ("incline") là yếu tố nhận diện duy nhất được lặp lại. Nó xuất hiện ở dấu nhận diện (hai thanh nghiêng), vạch báo mục đang chọn trên thanh điều hướng, hai đầu thanh tiến trình lên hạng, các vạch điểm đánh giá, mặt phẳng đỏ sau bộ thẻ ở trang chủ, độ nghiêng của bộ thẻ và hướng vệt phản chiếu trên thẻ. Không dùng thêm họa tiết trang trí nào khác.

Phần đậm nét nhất của giao diện là **thẻ thành viên**. Mọi thứ quanh nó giữ yên: không bóng đổ trên bảng, không gradient nền, không khối bo tròn lồng nhau.

## 2. Màu

### 2.1. Bề mặt tối (Brand Website)

| Token | Giá trị | Vai trò | Tương phản |
|---|---|---|---|
| `--carbon` | `#111110` | Nền chính | |
| `--graphite` | `#1A1A19` | Nền nổi (khung biểu mẫu) | |
| `--charcoal` | `#252523` | Nền phụ | |
| `--bone` | `#F3F0E9` | Chữ chính | 16,60 trên Carbon |
| `--stone` | `#A8A39C` | Chữ phụ | 7,54 trên Carbon; 6,95 trên Graphite |
| `--crimson` | `#B32435` | Nền nút chính, mặt phẳng nghiêng | Chữ trắng trên Crimson: 6,52 |
| `--crimson-on-dark` | `#F0747D` | Đỏ cho **chữ** trên nền tối | 6,75 trên Carbon; 6,22 trên Graphite; 5,48 trên Charcoal |

Crimson `#B32435` không dùng làm chữ trên nền tối: tương phản với Carbon chỉ 2,90. Mọi chữ đỏ trên nền tối dùng `--crimson-on-dark`.

### 2.2. Bề mặt sáng (khu vực nghiệp vụ)

| Token | Giá trị | Vai trò | Tương phản |
|---|---|---|---|
| `--off-white` | `#F6F5F1` | Nền trang | |
| `--white` | `#FFFFFF` | Nền ô nhập, hộp thoại, mục chọn | |
| `--beige` | `#EBE6DC` | Nền phụ trợ: nhãn loại gói, rãnh thanh tiến trình | |
| `--line` | `#DEDCD5` | Đường kẻ phân cách | Chỉ trang trí, không mang thông tin |
| `--line-strong` | `#8A877E` | Viền ô nhập và nút phụ | 3,59 trên trắng; 3,29 trên Off-white (ngưỡng 3 cho thành phần giao diện) |
| `--ink` | `#242421` | Chữ chính | 14,27 trên Off-white; 15,56 trên trắng; 12,51 trên Beige |
| `--ink-muted` | `#65645D` | Chữ phụ | 5,45 trên Off-white; 5,94 trên trắng; 4,78 trên Beige |
| `--crimson` | `#B32435` | Nút chính, mục đang chọn | 5,98 trên Off-white; chữ trắng trên Crimson 6,52 |

`#74736C` bị loại vì chỉ đạt 4,36 trên Off-white. Beige chỉ là màu phụ trợ, không dùng làm nền trang hay nền khối lớn.

### 2.3. Quy tắc dùng đỏ

Đỏ là màu thương hiệu và màu của **một hành động chính trên mỗi màn hình**. Đỏ không dùng cho mọi nút, mọi viền hay biểu đồ. Cụ thể:

- Nút chính: nền Crimson, chữ trắng. Trạng thái hover `#9A1E2D` (8,08), nhấn `#811926` (10,00).
- Khung giờ đang chọn trong bộ chọn suất dùng nền Crimson, vì đó là lựa chọn dẫn tới hành động chính.
- Ngày đang chọn, tab đang chọn và phân đoạn đang chọn dùng nền Ink, không dùng đỏ.
- Hành động hủy lịch dùng màu `--danger`, tách khỏi màu thương hiệu.

### 2.4. Màu ngữ nghĩa

Tách khỏi màu thương hiệu. Mỗi trạng thái luôn có chữ đi kèm, không truyền đạt bằng màu đơn lẻ.

| Vai trò | Chữ | Nền | Tương phản | Dùng cho |
|---|---|---|---|---|
| Thành công | `#1E6A48` | `#E3F0E9` | 5,58 | "Đã hoàn thành", thông báo đã ghi nhận |
| Cảnh báo | `#7A5200` | `#F7EDD3` | 5,93 | "Vắng mặt", yêu cầu bị từ chối, gợi ý "còn dưới 12 giờ", dải Preview Mode |
| Lỗi, hủy | `#9B1C1C` | `#F8E4E1` | 6,67 | Lỗi hệ thống, hành động hủy |
| Thông tin | `#2B4A6F` | `#E5ECF4` | 7,63 | "Đã đặt", "Chưa bắt đầu", "Chưa ghi giờ ra", khu vực đang phát triển |

Trạng thái "Đã hủy" dùng nền Beige với chữ Ink: đó là dữ kiện lịch sử, không phải cảnh báo.

### 2.5. Màu biểu đồ

Màu trong biểu đồ được chọn theo việc nó làm, không theo thứ tự xuất hiện.

| Token | Mã | Việc |
|---|---|---|
| `--chart-ink` | `#242421` | Chuỗi đơn thể hiện độ lớn: cột theo giờ, thanh xếp hạng |
| `--chart-a` | `#2376A6` | Chuỗi phân loại thứ nhất (doanh thu gói dịch vụ) |
| `--chart-b` | `#B87F12` | Chuỗi phân loại thứ hai (doanh thu sản phẩm) |
| `--chart-accent` | `#B32435` | Nhấn đúng một mục (chi nhánh đang chọn trong bảng so sánh), luôn kèm nhãn chữ |
| `--chart-grid` | `#E4E1D9` | Lưới ngang, nét liền mảnh |
| `--tier-silver`, `--tier-gold`, `--tier-platinum`, `--tier-other` | `#9FAAB6`, `#B0801E`, `#5B4E96`, `#8A877E` | Chỉ dùng cho phân bổ hội viên theo hạng |

Cặp phân loại `#2376A6`, `#B87F12` đạt cả năm kiểm tra của công cụ kiểm tra bảng màu trên nền `#F6F5F1`: dải độ sáng, ngưỡng sắc độ, khoảng cách với người mù màu (ΔE xấu nhất 20,9), khoảng cách với thị lực màu bình thường (ΔE 25,4) và tương phản với nền từ 3:1.

Bộ ba màu hạng là một ngoại lệ có chủ đích và **không đạt toàn bộ** các kiểm tra đó: đạt dải độ sáng, khoảng cách mù màu (ΔE 16,9) và khoảng cách thị lực bình thường (ΔE 17,5); không đạt ngưỡng sắc độ ở màu Silver (bạc vốn là xám) và tương phản của Silver với nền chỉ 2,16:1. Ngoại lệ được bù bằng mã hóa thứ hai: mỗi đoạn có nhãn tên hạng và số liệu bằng chữ ngay dưới thanh, các đoạn cách nhau 2px, và luôn có bảng số liệu. Màu hạng không dùng cho chuỗi nào khác, và hạng ngoài ba hạng trên dùng `--tier-other` kèm đúng tên hạng.

Quy tắc chung của biểu đồ: một trục tung, không có trục kép; trục cột bắt đầu từ 0; cột rộng tối đa 24px, đầu dữ liệu bo 4px, chân vuông; đoạn chồng cách nhau 2px; chỉ gắn nhãn giá trị cho cột cao nhất, các giá trị còn lại đọc qua tooltip khi rê chuột hoặc chạm, và qua bảng (biểu đồ là hình minh họa có nhãn mô tả; bàn phím và trình đọc màn hình dùng bảng); chú giải chỉ xuất hiện khi có từ hai chuỗi; chữ trong biểu đồ dùng màu chữ, không dùng màu của chuỗi; đường tham chiếu (sức chứa 100%) là nét đứt có nhãn. Không dùng biểu đồ tròn, đồng hồ đo, gradient trang trí hay hiệu ứng 3D.

### 2.6. Trạng thái

| Trạng thái | Quy tắc |
|---|---|
| Focus | Viền 2px cách phần tử 3px, màu `--focus` (Bone trên nền tối, Ink trên nền sáng). Chỉ hiện với `:focus-visible` |
| Tắt | Nền sáng: chữ `#5C5A54` trên `#E4E1D9` (5,28). Nền tối: chữ `#A19D95` trên `#2E2E2C` (5,04) |
| Đang xử lý | Nút giữ nguyên kích thước, chữ ẩn, hiện vòng quay; nút bị khóa để không gửi hai lần |
| Hover của nút phụ | Đảo màu: nền thành màu chữ, chữ thành màu nền |

## 3. Kiểu chữ

| Vai trò | Phông | Lý do |
|---|---|---|
| Hiển thị, tiêu đề trang, số liệu | **Barlow Condensed** 500, 600, 700 | Nét hẹp, cứng, gợi bảng điện tử và số áo thi đấu; số có bề rộng đều |
| Giao diện, nội dung | **Be Vietnam Pro** 400, 500, 600 | Thiết kế cho tiếng Việt, dấu rõ ở cỡ nhỏ |

Cả hai phông được **tự lưu trữ** qua gói `@fontsource`, không tải từ máy chủ bên ngoài. Mã nguồn nhập cả tập ký tự `latin` và `vietnamese`. Dấu tiếng Việt chồng tầng (Ấ, Ễ, Ỗ) và dấu nặng (Ị, Ặ) của chữ hoa đã được kiểm tra bằng mắt trên ảnh chụp ở các tiêu đề "TẬP NGHIÊM TÚC", "THEO DÕI", "RÕ RÀNG", "LỊCH PT", "ĐẶT LỊCH PT", "HUẤN LUYỆN VIÊN".

Thang chữ:

| Vai trò | Token hoặc lớp | Cỡ | Phông, độ đậm | Ghi chú |
|---|---|---|---|---|
| Hiển thị | `.display` | `clamp(3.25rem, 0.4rem + 12.6vw, 10.5rem)`; từ 900px: `clamp(5.25rem, 9vw, 7.5rem)` | Barlow Condensed 700, chữ hoa | Chỉ dùng ở hero trang chủ. `line-height: 0.98` |
| Tiêu đề trang | `.page-title` | `clamp(1.875rem, 1.3rem + 2.2vw, 2.75rem)` | Barlow Condensed 600, chữ hoa | `line-height: 1.12` |
| Tiêu đề mục | `.section-title` | 1,1875rem | Be Vietnam Pro 600 | Viết thường |
| Nội dung | `--text-body` | 1rem | Be Vietnam Pro 400 | `line-height: 1.55` |
| Nhãn | `.label`, `.field__label` | 0,875rem | 500 hoặc 600 | Viết thường, không giãn chữ |
| Số liệu | `.numeric` | Theo ngữ cảnh, 1,125rem đến 6,5rem | Barlow Condensed 600 | `tabular-nums lining-nums` |
| Bảng | `.datatable` | 0,9375rem | Be Vietnam Pro 400; đầu cột 0,8125rem, 600 | Số dùng `tabular-nums` |
| Phụ trợ | `.supporting` | 0,8125rem | Be Vietnam Pro 400, màu chữ phụ | |

Quy tắc: chữ hoa chỉ dành cho Barlow Condensed ở tiêu đề hiển thị và tiêu đề trang. Nhãn, nút và nội dung viết thường theo kiểu câu. Không dùng phông monospace, không dùng nhãn chữ hoa giãn chữ phía trên tiêu đề.

## 4. Khoảng cách, bo góc, đổ bóng

Thang khoảng cách bội số 4px: `--s-1` 4, `--s-2` 8, `--s-3` 12, `--s-4` 16, `--s-5` 24, `--s-6` 32, `--s-7` 48, `--s-8` 64, `--s-9` 96. Khung nội dung rộng tối đa 1180px (`--shell-max`), lề ngang 16px trên điện thoại và 32px từ 720px.

Bo góc nhỏ và có phân cấp:

| Token | Giá trị | Dùng cho |
|---|---|---|
| `--r-tag` | 3px | Nhãn trạng thái |
| `--r-control` | 6px | Nút, ô nhập, mục chọn |
| `--r-panel` | 10px | Hộp thoại, khung biểu mẫu |
| Thẻ thành viên | 4,4% / 7% | Theo tỷ lệ thẻ ID-1 thật |

Không có nút dạng viên thuốc. Bóng đổ chỉ dùng ở ba nơi: thẻ thành viên, hộp thoại và thông báo nổi. Danh sách và bảng phân tách bằng đường kẻ, không đặt trong khối có bóng.

## 5. Nút và thứ bậc hành động

Mỗi màn hình có tối đa một nút chính.

| Loại | Hình thức | Ví dụ |
|---|---|---|
| Chính (`btn--primary`) | Nền Crimson, chữ trắng | "Đặt lịch PT", "Xác nhận đặt lịch", "Gửi đánh giá" |
| Phụ (`btn--secondary`) | Viền 1,5px, nền trong | "Đổi lịch", "Giữ lịch", "Đánh giá" |
| Lặng (`btn--quiet`) | Chữ gạch chân | "Hủy lịch" (màu `--danger`), "Xem chi tiết" |

Chiều cao tối thiểu 44px (`--touch`); biến thể nhỏ 36px chỉ dùng trong bảng trên màn hình rộng. Nhãn nút là động từ nói đúng điều sẽ xảy ra, và giữ nguyên tên xuyên suốt một luồng: nút "Hủy lịch này" dẫn tới thông báo "Đã hủy lịch PT". Trong hộp thoại hủy, lựa chọn an toàn ("Giữ lịch") luôn hiện diện bên cạnh hành động hủy.

## 6. Nguyên tắc bố cục

- **Brand Website** theo bố cục biên tập: hero lệch trái với khẩu hiệu "Mỗi chuyển động, một bước tiến." (hai dòng trên màn hình rộng, ba dòng trên màn hình hẹp), bộ ba thẻ xếp chồng theo trục nghiêng 12° trên mặt phẳng đỏ ở bên phải; các phần sau xen kẽ nền tối và một dải nền Bone. Bộ thẻ là hình minh họa của quyền lợi thành viên, đặt sau khẩu hiệu và lời kêu gọi, không chiếm vai trò chính của trang. Bốn bước của phần "Huấn luyện 1-1" được đánh số vì đó là một trình tự thật (chọn suất, đổi khi cần, đến tập, đánh giá).
- **Tổng quan của hội viên** không dùng hàng ô chỉ số giống nhau. Thẻ thành viên và tiến trình lên hạng ở một bên; buổi tập kế tiếp với giờ tập cỡ lớn ở bên kia; danh sách gói ở dưới.
- **Dữ liệu dạng danh sách** dùng bảng có đường kẻ trên màn hình rộng. Dưới 720px, mỗi dòng xếp lại thành khối hai đến ba dòng: dòng chính, giá trị bên phải, dòng phụ, dòng thao tác. Không lặp nhãn cột ở từng ô.
- **Lịch PT** nhóm theo ngày, giờ tập là số lớn ở đầu dòng.
- Không có khối lồng trong khối. Hộp thoại là lớp nổi duy nhất.
- Mỗi khu vực vai trò có khung riêng: Hội viên dùng thanh điều hướng trên (màn hình rộng) hoặc thanh tab dưới (điện thoại); Quản lý dùng thanh bên với bộ chọn chi nhánh; Huấn luyện viên dùng khung một cột.

## 7. Thẻ thành viên

Thành phần: `client/src/components/MembershipCard.jsx`, kiểu: `client/src/styles/card.css`.

### 7.1. Phần giống nhau giữa ba hạng

Tỷ lệ ID-1 (85,6 × 54), cùng bố cục, cùng dấu nhận diện, cùng phông và cùng vị trí từng thành phần: wordmark ở góc trên trái; nhãn "Hạng thành viên" và tên hạng ở góc trên phải; dấu nhận diện dập nổi ở dải giữa; họ tên và mã hội viên ở góc dưới trái; điểm Loyalty ở góc dưới phải. Cỡ chữ tính theo bề rộng thẻ (đơn vị `cqw`) nên thẻ giữ nguyên tỷ lệ ở mọi kích thước; chú thích không nhỏ hơn 10,5px.

### 7.2. Chất liệu theo hạng

| Hạng | Chất liệu | Dải màu kim loại | Màu chữ | Vân |
|---|---|---|---|---|
| Silver | Brushed Silver | `#F5F6F7` · `#DDE1E5` · `#B9C0C7` · `#E2E6E9` · `#C3C9D0` | `#1E252C`, phụ `#343D46` | Xước ngang rõ |
| Gold | Champagne Gold | `#F2DCA1` · `#DDBF7F` · `#C7A35E` · `#ECD396` · `#CDAA67` | `#2E2210`, phụ `#46361A` | Xước ngang vừa |
| Platinum | Iridescent Titanium | `#272634` · `#383647` · `#464359` · `#333141` · `#2A2937`, phủ lớp ánh tím xám | `#F4F1F9`, phụ `#E4E0EE` | Xước ngang nhẹ |

Ba lớp tạo chất liệu: gradient kim loại nghiêng 118°, vân xước (nhiễu `feTurbulence` kéo dài theo phương ngang) và một vệt phản chiếu nghiêng 102°. Vệt phản chiếu đứng yên; trên thiết bị có chuột, vệt đi theo vị trí con trỏ. Không có hiệu ứng phát sáng và không có chuyển động tự chạy. Đây là ngoại lệ có chủ đích của quy tắc hạn chế gradient.

### 7.3. Tương phản đo trên điểm ảnh

`npm run contrast` ẩn chữ, chụp nền của từng vùng chữ, lấy điểm sáng nhất và tối nhất rồi tính tỷ lệ xấu nhất với màu chữ thực tế. Kết quả trên Chromium, ở bề rộng 1440px và 390px:

| Hạng | Tỷ lệ thấp nhất của chữ nhỏ (cần 4,5) | Tỷ lệ thấp nhất của chữ lớn (cần 3) |
|---|---|---|
| Silver | 6,40 | 10,27 |
| Gold | 5,27 | 8,23 |
| Platinum | 5,09 | 5,54 |

Phép đo lặp lại với vệt phản chiếu ở năm vị trí (10%, 30%, 50%, 80%, 95% bề rộng thẻ): không vùng chữ nào dưới ngưỡng; tỷ lệ thấp nhất quan sát được là 4,97, thuộc về chữ nhỏ trên thẻ Platinum khi vệt phản chiếu ở giữa thẻ (ngưỡng 4,5). Lần đo đầu phát hiện hai chú thích trên thẻ Platinum chỉ đạt 3,83 và 4,30; dải giữa của Platinum đã được làm tối bớt và màu chữ phụ được làm sáng lên để có kết quả trên.

### 7.4. Dữ liệu trên thẻ

Thẻ tự chọn chất liệu theo `TenHang` do `usp_XemHangVaGoi` trả về (`client/src/lib/tier.js`). Giá trị ngoài ba hạng dùng biến thể trung tính, không báo lỗi. Thẻ hiển thị: họ tên, mã hội viên, hạng, điểm Loyalty. Thẻ **không** có số thẻ, mã QR, tỷ lệ giảm giá hay quyền lợi, vì dữ liệu không có các thông tin đó.

Member Portal chỉ hiển thị thẻ theo hạng thật của hội viên. Trang "Hạng thành viên" (`/hang-thanh-vien`) và trang chủ dùng biến thể `showcase` của thẻ: không có họ tên, mã hội viên, điểm hay chi tiêu, chỉ có tên hạng và dòng "Thẻ thành viên". Tên chất liệu (Brushed Silver, Champagne Gold, Iridescent Titanium) là thuật ngữ thiết kế, chỉ còn trong tài liệu này và trong `client/src/lib/tier.js`, không hiển thị cho người dùng.

### 7.5. Tiến trình lên hạng

Hiển thị bên dưới thẻ: chi tiêu 12 tháng, hạng kế tiếp và số tiền còn thiếu.

**Công thức thanh tiến trình: chi tiêu 12 tháng chia cho ngưỡng chi tiêu của hạng kế tiếp, tính từ 0 đ.** Ngưỡng của hạng kế tiếp bằng `TongChiTieu12Thang + CanChiTieuThem`; phép cộng này cho đúng `NguongChiTieuToiThieu` vì Stored Procedure tính `CanChiTieuThem` bằng ngưỡng trừ chi tiêu. Thanh **không** phải tỷ lệ quãng đường giữa hạng hiện tại và hạng kế tiếp: dữ liệu không trả ngưỡng của hạng hiện tại. Chú thích dưới thanh ghi rõ cách tính, kèm hai mốc "0 đ" và "Ngưỡng hạng …". Với hạng Platinum, không có thanh; giao diện ghi "Bạn đang ở hạng cao nhất".

## 8. Responsive

Một ứng dụng duy nhất cho điện thoại, máy tính bảng và máy tính. Khu vực Hội viên được thiết kế từ màn hình điện thoại trước.

| Mốc | Thay đổi |
|---|---|
| Dưới 640px | Hộp thoại thành tấm trượt từ đáy; nút trong hộp thoại xếp dọc, hành động chính ở trên |
| Từ 640px | Hộp thoại ở giữa màn hình, nút xếp ngang |
| Dưới 720px | Bảng chuyển thành danh sách gọn |
| Từ 720px | Lề ngang 32px; bảng đầy đủ cột |
| Dưới 640px | Khu vực Quản lý: logo và vai trò một hàng, ô chọn chi nhánh một hàng; cột phụ của bảng tồn kho gộp vào ô tên |
| Dưới 900px | Nút Inspector là một dải tĩnh ở đầu trang; bảng Inspector là tấm trượt nằm trên thanh điều hướng dưới; lịch tuần của huấn luyện viên xếp dọc theo ngày; nhóm báo cáo của Quản lý dùng bộ chọn có nhóm |
| Từ 900px | Thanh điều hướng trên thay thanh tab dưới; trang chủ và trang tổng quan chuyển sang hai cột; lịch tuần bảy cột; Inspector thành bảng bên phải |
| Từ 1024px | Thanh bên của khu vực Quản lý |

Quy tắc chung:

- Vùng chạm tối thiểu 44 × 44px.
- Ô nhập dùng cỡ chữ 16px để Safari trên iOS không tự phóng to khi focus.
- Chiều cao theo `dvh` và `svh`; các thanh cố định cộng thêm `env(safe-area-inset-*)`.
- Thanh xác nhận đặt lịch cố định ở đáy, một hàng (ngày giờ rút gọn và nút "Xác nhận") trên điện thoại, và đo chiều cao thật của chính nó để chừa chỗ cho nội dung phía trên. Không có lớp cố định thứ hai nào chồng lên nó.
- Bảng báo cáo giữ dạng bảng và cuộn ngang trong khung riêng (`.tablescroll`) khi hẹp; trang không cuộn ngang.
- Dải ngày trong bộ chọn suất cuộn ngang trong khung của nó; trang không cuộn ngang.

Kết quả kiểm tra ở 9 viewport nằm trong `FINAL_VERIFICATION_REPORT.md`.

## 9. Chuyển động

Một ngôn ngữ chuyển động cho cả website: phần tử đi lên một đoạn ngắn và rõ dần, dùng chung một đường cong (`--ease`), chỉ đổi `transform` và `opacity`.

| Nhóm | Hiệu ứng | Thời lượng |
|---|---|---|
| Trang chủ, tự chạy một lần | Khẩu hiệu hiện từng dòng sau mặt nạ, mặt phẳng đỏ trượt vào, đoạn dẫn và nút rõ dần, ba thẻ vào vị trí lệch nhịp (GSAP) | 250 đến 450ms mỗi phần tử |
| Trang chủ và Hạng thành viên, khi cuộn | Khối nội dung rõ dần và đi lên 18px khi vào khung nhìn, các phần tử cùng nhóm lệch nhịp 70ms (`useReveal`, IntersectionObserver) | 440ms |
| Liên kết và nút | Gạch chân của liên kết chạy từ trái; nút đổi màu khi rê và co 2% khi nhấn | 140 đến 180ms |
| Thẻ thành viên | Vệt phản chiếu đi theo con trỏ trên thiết bị có chuột; không phát sáng, không lặp | 220ms |
| Điều hướng | Vạch đỏ của mục đang chọn trượt ra; thanh trượt của nhóm tab trên trang đăng nhập; mục đang chọn của thanh bên đổi nền | 150 đến 220ms |
| Hộp thoại, menu tài khoản, thông báo nổi | Rõ dần và trượt 8 đến 12px | 180 đến 240ms |
| Bảng và danh sách | Dòng đổi nền khi rê; dòng mới của nhật ký cửa kiểm soát trượt vào | 120 đến 240ms |
| Biểu đồ | Cột mọc từ đường gốc, thanh trượt từ trái, tooltip rõ dần | 120 đến 420ms |

Quy tắc:

- Nội dung luôn có sẵn trong HTML ở trạng thái cuối. Lớp `reveal-ready` chỉ được gắn khi JavaScript chạy được và người dùng không bật "giảm chuyển động"; nếu thiếu một trong hai, trang hiển thị ngay trạng thái cuối.
- `prefers-reduced-motion: reduce` tắt mọi chuyển tiếp và hoạt ảnh, kể cả chuỗi mở đầu và hiệu ứng khi cuộn.
- Chuỗi mở đầu của trang chủ chạy một lần khi trang được dựng, không chạy lại khi trạng thái khác thay đổi.
- Không có hiệu ứng nảy, phát sáng, phóng to lớn hay chuyển động lặp. Không dùng cuộn mượt bằng thư viện (không dùng Lenis) vì nó can thiệp vào cuộn gốc của trình duyệt mà không thêm thông tin.
- Rê chuột không bao giờ là cách duy nhất để thấy một chức năng: mọi nút và liên kết luôn hiển thị.
- Hoạt ảnh của biểu đồ là thời gian dựng hình ở trình duyệt, không liên quan tới thời gian gọi Stored Procedure. Performance Inspector đo ở tầng API và tầng backend, không tính hoạt ảnh.

## 10. Câu chữ

- Viết cho người dùng cuối: tên việc người dùng muốn làm, không phải tên cơ chế. "Đăng nhập", "Chọn loại tài khoản", "Chuyển tài khoản", "Tài khoản mẫu", "Hạng thành viên".
- Không dùng "Đăng ký": hệ thống không tạo tài khoản mới.
- Giao diện khách hàng không nhắc tới Stored Procedure, SQL Server, chế độ dữ liệu hay cách website được xây dựng. Những giải thích đó nằm trong Performance Inspector, README, DEMO_GUIDE và tài liệu kỹ thuật. Một bài kiểm thử (`client/test/content.test.js`) rà toàn bộ mã nguồn giao diện để giữ quy tắc này.
- Giữ các thông báo nghiệp vụ có ích: điều kiện đặt lịch, hạn hủy và đổi lịch, lý do có thể bị từ chối, kỳ và phạm vi của báo cáo, ý nghĩa và cách tổng hợp của chỉ số.
- Khi hệ thống từ chối mà không cho biết lý do, thông báo nói đúng điều đó và liệt kê các điều kiện cần kiểm tra lại; không khẳng định một nguyên nhân.
- Gợi ý về thời gian dùng chữ "có thể" và nói "theo giờ hệ thống"; nguồn đồng hồ cụ thể nằm trong Inspector. Khi backend không đọc được đồng hồ của cơ sở dữ liệu, gợi ý ghi "giờ ước lượng của hệ thống".
- Ở Preview Mode, dấu hiệu duy nhất trên giao diện là nhãn nhỏ "Dữ liệu mẫu" ở thanh trên cùng. Database Mode không có nhãn đó. Hai chế độ vẫn tách biệt hoàn toàn ở backend; dữ liệu mẫu không bao giờ được trình bày như dữ liệu của SQL Server.
- Thông báo lỗi vận hành dùng ngôn ngữ thường kèm một mã lỗi (`db_unavailable`, `db_not_configured`, `timeout`) để tra README mục 9.
- Trạng thái rỗng nói điều sẽ xuất hiện ở đó và, nếu có, bước tiếp theo.
- Giá trị không có trong dữ liệu thì không hiển thị; không thay bằng số 0.
- Ngày luôn viết kiểu Việt Nam, ngày trước tháng (`12/12/2026`, "Thứ Bảy, 12/12/2026"). Ô chọn ngày hiển thị chữ do website định dạng thay cho định dạng của trình duyệt, để không nhầm 11/12 với 12/11.
- Không dùng số liệu tiếp thị, giá, địa chỉ chi nhánh, số điện thoại, mạng xã hội, quyền lợi hay khuyến mãi không có trong dữ liệu của đồ án. Chân trang chỉ có dấu nhận diện, khẩu hiệu và hai liên kết thật.

## 11. Hình ảnh

Bản bàn giao không có ảnh chụp: môi trường xây dựng không truy cập được nguồn ảnh có giấy phép, và ảnh giữ chỗ không được dùng. Hero dùng bộ ba thẻ thành viên; phần "Tinh thần" dùng dấu nhận diện. Hai khe ảnh tùy chọn (`hero`, `training`) đã có sẵn trong mã: đặt ảnh vào `client/src/assets/photos/`, ghi nguồn và giấy phép vào `CREDITS.md` trong cùng thư mục. Không hotlink và không dùng ảnh chưa rõ giấy phép.

Hero của trang chủ canh giữa nội dung theo chiều dọc và cao tối đa 840px, để tiêu đề và bộ thẻ không bị dồn xuống đáy trên màn hình cao; trên điện thoại hero không có chiều cao cố định. Khoảng hở ngang nhỏ nhất giữa chữ và thẻ đo được là 59px (ở 900px) và từ 93px trở lên từ 960px đến 2560px.

## 12. Khu vực Huấn luyện viên

- Một màn hình, lịch đi trước: tiêu đề và ngày đang xem, nhóm chọn Ngày hoặc Tuần, hàng điều hướng ngày, bốn con số tóm tắt, rồi danh sách buổi.
- Bốn con số tóm tắt của ngày: số buổi, số buổi cần ghi kết quả (màu đỏ khi lớn hơn 0), số buổi đã có kết quả, giờ của buổi kế tiếp. Tất cả đếm từ các dòng lịch đã tải.
- Mỗi dòng có một trong bốn trạng thái nhìn: cần ghi kết quả (vạch đỏ bên trái, nhãn đỏ, nút chính), buổi kế tiếp (vạch mực, nhãn "Buổi kế tiếp"), sắp tới (trung tính), đã có kết quả (nền lùi, chữ phụ). Trạng thái luôn có nhãn chữ, không chỉ là màu.
- Giờ bắt đầu dùng chữ số của kiểu chữ tiêu đề, là điểm neo của mỗi dòng. Trên điện thoại, mỗi dòng xếp thành giờ bên trái và nội dung bên phải, nút "Ghi kết quả" nằm ngay dưới tên hội viên.
- Ngày không có buổi dạy: một khối trạng thái rỗng với ba hành động có ích (xem lịch cả tuần, sang hôm sau, về hôm nay). Không có lịch giả để lấp chỗ trống.
- Ô chọn ngày hiển thị "T7, 12/12/2026"; tiêu đề ghi "Thứ Bảy, 12/12/2026".
- Nút "Ghi kết quả" chỉ hiện ở buổi đang "Đã đặt" và đã tới giờ theo giờ hệ thống; đây là gợi ý, quyết định thuộc về cơ sở dữ liệu.
- Hộp thoại ghi kết quả có hai lựa chọn ngang hàng, nêu điều kiện của lựa chọn đang chọn, và cảnh báo rằng kết quả không sửa lại được. Khi bị từ chối, hộp thoại giữ nguyên và liệt kê các điều kiện cần kiểm tra lại.
- Khu vực này không có liên kết cố định tới công cụ mô phỏng; công cụ nằm trong menu tài khoản.
- Thao tác hủy lịch của huấn luyện viên có trong nghiệp vụ của đồ án nhưng nằm ngoài phạm vi hai Stored Procedure của khu vực này; xem `docs/UI_UX_REFINEMENT_REPORT.md` mục 6.

## 13. Khu vực Quản lý

Thiết kế cho máy tính trước. Mọi trang dùng cùng năm cấp thông tin, đọc từ trên xuống:

| Cấp | Thành phần | Vai trò |
|---|---|---|
| 1 | Đầu trang (`ReportPage`) | Tên trang cỡ lớn, một câu nói trang trả lời câu hỏi gì, bộ lọc chính của cả trang (năm, ngày, tháng). Gạch chân đậm tách khỏi phần dưới |
| 2 | Hàng chỉ số (`MetricStrip`) | Ba đến bốn con số cần nắm ngay, mỗi trang một bộ khác nhau. Chỉ số dẫn đầu rộng gấp đôi, có vạch đỏ ở mép trên; đó là điểm nhấn duy nhất của hàng. Mọi chỉ số lấy từ kết quả đã tải, không có chỉ số tự nghĩ ra |
| 3 | Khối biểu đồ (`Panel`) | Nền trắng trên nền trang. Tiêu đề khối, nhãn phạm vi, kỳ, bộ lọc của riêng khối nằm cạnh tiêu đề |
| 4 | Bảng chi tiết (`DataTable`) | Tiêu đề cột trên nền xám, số canh phải bằng chữ số đều cỡ, dòng đổi nền khi rê, sắp xếp và tìm trên các dòng đã tải, phân trang, cuộn ngang bên trong khối trên màn hình hẹp |
| 5 | Chú thích của khối | Một dòng chữ nhỏ ở chân khối: phạm vi, đơn vị, cách tổng hợp. Không có ghi chú kỹ thuật |

- **Tổng quan** gọi đúng ba báo cáo (doanh thu theo tháng của chi nhánh, lấp đầy theo giờ của hôm nay, tồn kho) và trả lời bốn câu: tháng này thu bao nhiêu, khung giờ gần nhất đông tới đâu, hôm nay cao điểm lúc nào, bao nhiêu mặt hàng dưới ngưỡng. Bên dưới là biểu đồ doanh thu theo tháng, biểu đồ lấp đầy theo giờ, danh sách "Cần chú ý" và đường tới bảy nhóm báo cáo. Các báo cáo còn lại chỉ tải khi mở trang của chúng.
- "Tỷ lệ lấp đầy gần nhất" là khung giờ gần nhất có số liệu; số liệu theo giờ không được gọi là thời gian thực.
- Thanh bên chia ba nhóm (Kinh doanh, Vận hành, Con người), tiêu đề nhóm chữ đậm trên nền beige, liên kết con thụt lề và có đường dẫn dọc. Mục đang chọn nền mực; dưới 1024px dùng bộ chọn báo cáo native với optgroup, không cuộn ngang. HLV có hai mục Lịch dạy và Thu nhập PT, cùng hệ màu hiện tại.
- Nhãn phạm vi: nền xám cho chi nhánh đang chọn, nền xanh nhạt cho "Toàn hệ thống". Bộ lọc của cả trang nằm ở đầu trang; bộ lọc chỉ thu hẹp phần hiển thị nằm trong khối mà nó tác động và không được trình bày như bộ lọc của cơ sở dữ liệu.
- Màu: đỏ Crimson chỉ dùng cho vạch của chỉ số dẫn đầu, dòng đang được nhấn mạnh trong bảng và chi nhánh đang chọn trong biểu đồ so sánh. Cảnh báo dùng màu vàng nâu ngữ nghĩa (dưới ngưỡng tồn, vượt sức chứa, hủy muộn). Biểu đồ dùng bảng màu riêng đã qua bộ kiểm tra (`#2376A6`, `#B87F12` trên nền trắng); ba hạng thành viên giữ màu riêng nhất quán ở mọi nơi.
- Tên đường tham chiếu của biểu đồ ("Sức chứa 100%") nằm ở chú giải, không nằm trong vùng vẽ, để không đè lên nhãn của cột.
- Tồn kho: mức tồn là một thanh mảnh với vạch đứng tại ngưỡng tối thiểu; chỉ có hai mức do báo cáo trả về (đạt, dưới ngưỡng), không có mức tự đặt.
- Dịch vụ PT: biểu đồ thanh chỉ hiện khi có từ 2 đến 12 dòng; một dòng thì chỉ có bảng.
- Kết quả rỗng, số 0 và thiếu dữ liệu là ba trạng thái khác nhau và được viết khác nhau.
- Tên Stored Procedure nguồn không còn trên trang; chúng nằm trong Performance Inspector và `docs/FEATURE_COVERAGE.md`.

## 14. Cửa kiểm soát và Inspector

- Cửa kiểm soát là công cụ mô phỏng của người trình bày, dùng khung riêng không có điều hướng của khu vực nào, có đường quay về trang làm việc. Nó không xuất hiện trên trang đăng nhập, trong lịch dạy, trong danh sách báo cáo hay trong khu vực Hội viên; lối vào là mục "Công cụ mô phỏng" của menu tài khoản và một liên kết trong bảng Inspector, chỉ hiện khi backend cho phép.
- Bên trái là mã hội viên và cửa, bên phải là kết quả và nhật ký của phiên. Nhật ký ghi đúng kết quả trả về, kể cả lời từ chối. Ở Database Mode trang có một dòng cảnh báo rằng thao tác ghi dữ liệu thật.
- Mã cửa hiển thị bằng chữ số của kiểu chữ tiêu đề, giãn chữ, vì đó là giá trị gửi đi nguyên văn.
- Inspector dùng nền tối để tách khỏi giao diện nghiệp vụ. Hai tab: Nhật ký và Đối chiếu hai phiên. Cảnh báo của Preview Mode dùng màu vàng và luôn nằm trên bảng số liệu. Đây là nơi giữ các giải thích kỹ thuật đã bỏ khỏi giao diện chính: tên Stored Procedure, chế độ dữ liệu, nguồn đồng hồ.

