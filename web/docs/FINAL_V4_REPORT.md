# FitLife Hub — Final v4: Management UX refinement

Nền tảng: FitLifeHub_Web_Final_v3.zip. Phạm vi: chỉ giao diện và nội dung hiển thị quản lý, không thêm chức năng, không sửa API/backend, SQL, fixture, tham số, bộ lọc, công thức báo cáo hoặc dependency. Giữ nguyên toàn bộ các tệp v3; không commit/push, không thực hiện Partition.

## Thuật ngữ và nghiệp vụ

- `Lưu lượng hội viên`: tên mục báo cáo thay cho `Ra vào và lấp đầy`; lượt đến tập khác với số hội viên phân biệt có mặt trong giờ. `Tỷ lệ sử dụng sức chứa` = số hội viên khác nhau có mặt trong khung giờ / sức chứa chi nhánh × 100%. Có thể vượt 100%; không biểu thị số người tức thời. Nguồn: tài liệu ADB.24C03.13-2_1.docx, QT-HV-04, BR-HV-17.
- `Hội viên & nhân sự`: tên cụm điều hướng thay cho `Con người`. `Hội viên & hạng thành viên`: tên báo cáo. Sidebar và liên kết ở Tổng quan dùng chung danh mục route.
- `Chăm sóc hội viên`: hai danh sách hiện có, diễn giải rõ gói hết hạn trong 7 ngày và chưa có gói cùng loại nối tiếp; hội viên còn gói hiệu lực nhưng không đến tập trong 30 ngày. Không thêm hệ thống thông báo/gửi tin.
- `Tồn hiện tại`, `Tồn tối thiểu`, `Cần nhập thêm`, `Đủ hàng`: diễn đạt lại các trường hiện có. QT-CN-06, BR-CN-24 quy định mỗi cặp chi nhánh–sản phẩm có số tồn và ngưỡng tối thiểu riêng; BR-CN-25 không cho tồn âm. Tài liệu không nêu công thức chọn ngưỡng. Backend giữ nguyên ánh xạ `NguongTonToiThieu` và `CanhBao` từ usp_BaoCaoTonKho. Trong Preview, fixture đặt ngưỡng theo `i % 3 === 0 ? 15 : 10`, chỉ là dữ liệu mẫu; không áp dụng làm quy tắc thật.
- `Thu nhập PT` trên báo cáo quản lý thống nhất với giao diện HLV, khoản hoa hồng theo các buổi hoàn thành, không bao gồm lương cơ bản. Giữ nguyên số liệu và tên SP.

## Thiết kế

- CSS mới được scope dưới `.management`, không đổi giao diện hội viên, HLV hoặc trang chủ. Hệ màu: navy #263D4D cho đầu bảng/KPI chính, teal #24756E cho dữ liệu, nền dòng xen kẽ #F2F6F9, cảnh báo amber, đỏ thương hiệu cho điểm nhấn. Tiêu đề từng panel có nền xanh xám nhẹ, vạch nhấn và khoảng cách riêng. Giữ nguyên sắp xếp, tìm kiếm, phân trang, phạm vi báo cáo và các cột hiện có.
- Cơ cấu hạng hội viên: biểu đồ vòng tính theo số hội viên từng hạng, tổng ở trung tâm; bảng số liệu cạnh bên trên desktop, xếp dọc trên màn hình hẹp. Màu hạng có nhãn chữ. Không tạo tỷ lệ giả hoặc thay đổi dữ liệu.
- PT: vùng so sánh thu nhập có tiêu đề riêng và giới hạn độ rộng; bảng chi tiết tách rõ; giá trị chính có màu nhấn, hủy muộn giữ nhãn cảnh báo. Giữ điều kiện chỉ vẽ biểu đồ khi có 2–12 dòng.
- Kho: trạng thái đủ hàng xanh, cần nhập thêm màu cảnh báo, làm rõ ý nghĩa vạch mức tối thiểu; tên sản phẩm dài được phép xuống dòng ở KPI.
- Các bảng quản lý dùng đầu cột tối, chữ trắng, zebra striping, căn số bên phải, hover và trạng thái cảnh báo có chữ. Vẫn cuộn ngang trong khung bảng khi cần.

Tham khảo:
- Nielsen Norman Group, Visual Hierarchy in UX: https://www.nngroup.com/articles/visual-hierarchy-ux-definition/
- IBM Carbon Data Table: https://www.carbondesignsystem.com/building-blocks/core/components/data-table/guidelines
- Tableau Visual Best Practices: https://help.tableau.com/current/blueprint/en-us/bp_visual_best_practices.htm
- Zenoti club occupancy: https://help.zenoti.com/en/configuration/fitness-configurations/optimize-gym-visits-with-real-time-occupancy-data.html
- ABC Fitness gym KPIs: https://ignite.abcfitness.com/guide/the-essential-gym-kpis-to-watch/

## Kiểm thử và giới hạn

- 78/78 kiểm thử độc lập (38 frontend gồm 3 test mới về nội dung; 40 backend không cần dependency ngoài) đạt. Không đánh đồng với toàn bộ npm test.
- 119 tệp JS/JSX/MJS kiểm tra cú pháp bằng TypeScript transpileModule, không lỗi cú pháp; CSS reports.css kiểm tra cú pháp bằng tinycss2, không lỗi.
- Đối chiếu màu tĩnh: chữ trắng/đầu bảng navy 11,31:1; chữ bảng trên nền stripe 11,26:1; số liệu nhấn teal trên stripe 7,21:1; chữ cảnh báo trên nền amber 6,14:1. Màu Silver/Gold/Platinum trên trắng lần lượt 3,59/3,93/6,75:1 (màu đồ họa, không dùng làm chữ nhỏ). Đây không phải chứng nhận WCAG toàn bộ ứng dụng.
- `npm ci --offline` thất bại vì cache thiếu Vite 8.4.2 (ENOTCACHED); không thay đổi lockfile. Chưa chạy được build, toàn bộ HTTP test, screenshot ứng dụng thật, SQL Server, Safari/iPad/iPhone thật. Người dùng cần chạy trên MacBook.

Chạy: `npm ci && npm test && npm run build && npm run dev:preview` tại thư mục web. Kiểm tra các báo cáo quản lý, đặc biệt `van-hanh`, `hoi-vien`, `ton-kho`, `dich-vu-pt` trên các kích thước màn hình. Chức năng, SP và dữ liệu giữ nguyên từ v3.
