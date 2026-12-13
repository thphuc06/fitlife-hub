# FitLife Hub – Web

Người phụ trách: Nguyên (nhóm ADB.24C03.13, môn Cơ sở dữ liệu nâng cao).

Website gồm một Brand Website công khai và ba khu vực nghiệp vụ (Hội viên, Huấn luyện viên, Quản lý). Mọi nghiệp vụ được thực hiện bằng cách gọi Stored Procedure có sẵn trong `sql/06_procedures.sql`; phần web không sửa schema, constraint, trigger, view, Stored Procedure, seed, index hay partition.

Bản này là **bản bàn giao cuối đã tinh chỉnh giao diện**: trang chủ, trang Hạng thành viên, trang Đăng nhập, khu vực Hội viên, khu vực Huấn luyện viên, khu vực Quản lý (trang Tổng quan và 12 báo cáo trong bảy nhóm), công cụ mô phỏng cửa kiểm soát và Performance Inspector. Website gọi 27 Stored Procedure qua một cổng duy nhất ở backend; bản v2 bổ sung HLV hủy lịch bằng SP đã có trong danh mục, không thêm Stored Procedure mới. Bản v3 bổ sung Thu nhập PT của HLV bằng `usp_HoaHongPT` đã có, và phân cấp lại thanh điều hướng quản lý.

Kiểm thử tự động (`npm test`) là kiểm thử tầng web trên dữ liệu minh họa. Ngày 13/12/2026, `npm run db:check` đã chạy trên SQL Server 2025 cài trên Windows (cơ sở dữ liệu tạo từ các script của nhóm): 20/20 Stored Procedure đọc đạt, không lệch hình dạng kết quả. Các Stored Procedure ghi chưa có kiểm thử tự động trên SQL Server thật; các bước cần tự kiểm tra nằm ở mục 3.5 và trong `docs/FINAL_VERIFICATION_REPORT.md`.

| Tài liệu | Nội dung |
|---|---|
| `docs/FINAL_V3_REPORT.md` | Báo cáo v3: Thu nhập PT, sidebar, kiểm thử và giới hạn |
| `docs/FINAL_V2_REPORT.md` | Báo cáo v2: slogan, HLV hủy lịch, kiểm thử đã/chưa chạy, đối chiếu nghiệp vụ |
| `docs/UI_UX_REFINEMENT_REPORT.md` | Báo cáo lịch sử bản Refined trước v2: phản hồi đã xử lý, quyết định thiết kế, kết quả đối chiếu nghiệp vụ, kiểm thử, phần chưa kiểm chứng |
| `docs/FINAL_VERIFICATION_REPORT.md` | Báo cáo của bản bàn giao cuối trước đợt tinh chỉnh giao diện: đã làm gì, đã kiểm tra gì, phần chưa kiểm chứng trên SQL Server, yêu cầu gửi người phụ trách SQL. Tên màn hình và đường dẫn trong tệp này là của bản trước |
| `docs/FEATURE_COVERAGE.md` | Bảng 27 Stored Procedure: màn hình, endpoint, adapter, trạng thái kiểm thử |
| `docs/DEMO_GUIDE.md` | Năm kịch bản trình diễn, phân biệt Preview Mode và Database Mode |
| `docs/API_CONTRACT.md` | Hợp đồng API của 27 Stored Procedure |
| `docs/DESIGN_SYSTEM.md` | Màu, kiểu chữ, thành phần, thẻ thành viên, biểu đồ, responsive |
| `docs/BATCH_A_REPORT.md` | Báo cáo của đợt bàn giao trước, giữ làm lịch sử |
| `docs/screenshots/` | Cách chụp lại màn hình. Bộ ảnh đại diện được giao riêng trong `FitLifeHub_Web_Refined_Screenshots.zip` |

## 1. Yêu cầu

| Thành phần | Phiên bản | Ghi chú |
|---|---|---|
| Node.js | 20.19 trở lên, hoặc 22.12 trở lên | Yêu cầu của Vite 8. Bản Refined được xây dựng với Node 22.23 và npm 10.9 trên Linux; v2/v3 chạy test độc lập trên Node 22.16, v3 chưa build lại do cache thiếu dependency. Kiểm tra bằng `node -v` |
| SQL Server | 2022 trở lên | Chỉ cần cho Database Mode. Windows: dùng bản cài sẵn (mục 3.0). macOS: chạy trong Docker (mục 3.1) |
| Docker Desktop | Bản cho Apple Silicon | Chỉ cần cho Database Mode trên macOS. Bật Rosetta trong Settings |
| Google Chrome | Bất kỳ bản mới | Chỉ cần khi chạy `npm run shots` và `npm run contrast` |

Preview Mode không cần SQL Server và không cần Docker.

## 2. Chạy nhanh ở Preview Mode

```bash
cd web
node -v        # cần 20.19 trở lên hoặc 22.12 trở lên
npm -v
npm ci         # cài đúng phiên bản trong package-lock.json
npm run dev:preview
```

Mở `http://localhost:5173`. Preview Mode dùng dữ liệu minh họa nằm trong mã nguồn và **không gọi SQL Server**. Ở chế độ này, thanh trên cùng của ba khu vực có một nhãn nhỏ "Dữ liệu mẫu"; Database Mode không có nhãn đó. Trang đăng nhập có mục "Tài khoản mẫu" (mở ra khi cần) liệt kê các mã dưới đây.

| Loại tài khoản | Mã của bộ dữ liệu mẫu | Dùng để xem |
|---|---|---|
| Hội viên | 1001 (Silver) | Gói Gym và một gói PT; có lịch sắp tới, đặt, đổi, hủy, đánh giá |
| Hội viên | 1002 (Gold) | Gói Yoga và gói PT Yoga |
| Hội viên | 1003 (Platinum) | Hai gói PT: đổi lịch ở chế độ chưa xác định được gói |
| Hội viên | 1004 (Silver, không có gói PT) | Trạng thái rỗng của lịch PT; chỉ có gói Spa |
| Huấn luyện viên | NV0003 | Lịch dạy nhiều ngày tại FitLife Quận 1; hôm nay có năm buổi lúc 07, 08, 09, 11 và 13 giờ |
| Huấn luyện viên | NV0008 | Lịch thưa tại FitLife Quận 5 (CN03), để xem ngày không có buổi |
| Quản lý | Chọn chi nhánh, ví dụ FitLife Quận 1 (CN01) | 12 báo cáo; khung 18 giờ của CN01 có tỷ lệ lấp đầy trên 100%; điều chuyển nhân sự chỉ có ở tháng cách hôm nay khoảng 180 ngày |
| Công cụ mô phỏng cửa kiểm soát | Mã cửa CN01G1, CN01G2, CN01Y1; cửa Spa CN04S1 | Mở từ menu tài khoản của huấn luyện viên hoặc quản lý. Chỉ chi nhánh số chẵn có cửa Spa (theo seed), CN01 không có CN01S1. Hội viên 1001 vào được cửa Gym; 1004 chỉ vào được cửa Spa, ví dụ CN04S1; CN02S1 đang ngừng |

Dữ liệu minh họa bám theo ngày hiện tại của máy. Các buổi của NV0003 "hôm nay" chỉ ghi kết quả được sau giờ bắt đầu, nên trước 7 giờ sáng mọi yêu cầu ghi kết quả đều bị từ chối đúng như quy tắc.

Bản v3: đăng nhập HLV NV0003, chọn **Thu nhập PT** trên thanh điều hướng, xem theo tháng/năm. Bản v2: đăng nhập HLV NV0003, chọn một lịch chưa bắt đầu (chế độ ngày hoặc tuần), chọn Hủy lịch. Xem hướng dẫn bổ sung trong `docs/DEMO_GUIDE.md`.

Preview Mode chỉ để xem giao diện. Kết quả ở chế độ này không phải bằng chứng kiểm thử nghiệp vụ SQL Server, và thời gian xử lý ở chế độ này không phải số đo hiệu năng.

## 3. Chạy ở Database Mode

Database Mode là chế độ chính thức. Khi SQL Server lỗi hoặc thiếu cấu hình, ứng dụng báo lỗi rõ ràng và không tự chuyển sang dữ liệu minh họa.

Chỉ dùng SQL Server cá nhân trên máy của bạn. Không trỏ `.env` tới cơ sở dữ liệu của thành viên khác hoặc cơ sở dữ liệu dùng chung của nhóm.

Windows: làm mục 3.0 rồi chuyển sang 3.3. macOS (MacBook Air M3): làm mục 3.1 và 3.2 rồi chuyển sang 3.3.

### 3.0. Windows: SQL Server cài sẵn

Website chỉ đăng nhập SQL Server bằng **SQL login** (tên đăng nhập và mật khẩu) qua **TCP**, không dùng Windows Authentication. Bản SQL Server cài mặc định trên Windows thường chỉ bật Windows Authentication và tắt TCP, nên cần cấu hình một lần:

1. **Bật SQL login.** Trong SSMS, ở Object Explorer, chuột phải vào nút server trên cùng (ví dụ `localhost (SQL Server 17...)`), chọn **Properties**, sang trang **Security**, chọn **SQL Server and Windows Authentication mode**, bấm OK.
2. **Đặt mật khẩu và bật `sa`.** Bấm New Query, chạy:
   ```sql
   ALTER LOGIN sa WITH PASSWORD = '<mật khẩu đủ mạnh>';
   ALTER LOGIN sa ENABLE;
   ```
3. **Bật TCP ở cổng 1433.** Mở SQL Server Configuration Manager: nhấn Win + R, gõ `SQLServerManager17.msc` (SQL Server 2025; bản 2022 là `SQLServerManager16.msc`). Vào **SQL Server Network Configuration** → **Protocols for MSSQLSERVER**. Không nhầm với mục "SQL Native Client"/"Client Protocols", đó là cấu hình phía client. Chuột phải **TCP/IP** → **Enable**. Chuột phải **TCP/IP** → **Properties** → tab **IP Addresses** → mục **IPAll**: xóa trống `TCP Dynamic Ports`, đặt `TCP Port` = `1433`.
4. **Khởi động lại dịch vụ.** Trong Configuration Manager: **SQL Server Services** → chuột phải **SQL Server (MSSQLSERVER)** → **Restart**.
5. **Kiểm tra** trong PowerShell: `Test-NetConnection 127.0.0.1 -Port 1433` phải ra `TcpTestSucceeded : True`.

Instance có tên (ví dụ `SQLEXPRESS`) làm tương tự ở mục Protocols của instance đó. Sau khi đặt IPAll cổng 1433, giữ `DB_SERVER=localhost` và `DB_PORT=1433`.

SQL Server cài trên Windows dùng múi giờ của máy, nên không cần làm mục 3.2.

Nếu đã tạo cơ sở dữ liệu FitLifeHub bằng SSMS theo `README.md` ở thư mục gốc thì không cần tạo lại. Lưu ý: `sql/05_seed/seed.sql` sinh dữ liệu tính theo ngày chạy seed. Nếu seed đã chạy từ lâu, những phần phụ thuộc "hôm nay" sẽ thiếu dữ liệu, ví dụ lịch dạy hôm nay, buổi hoàn thành trong 7 ngày để đánh giá, check-in trong ngày. Muốn có dữ liệu mới thì chạy lại các script theo thứ tự trong `README.md` gốc; `01_create.sql` xóa và tạo lại toàn bộ database.

### 3.1. macOS: SQL Server 2022 trong Docker

Image `mcr.microsoft.com/mssql/server:2022-latest` chỉ có bản amd64. Trên Apple Silicon, image chạy qua giả lập Rosetta của Docker Desktop: vào Settings, bật "Use Rosetta for x86_64/amd64 emulation on Apple Silicon". Nếu máy chưa có Rosetta 2: `softwareupdate --install-rosetta`.

Nếu bạn đã có container SQL Server cho đồ án, dùng lại container đó và chuyển sang mục 3.2 để kiểm tra múi giờ. Nếu tạo mới:

```bash
docker run --platform linux/amd64 --name fitlife-sql \
  -e "ACCEPT_EULA=Y" \
  -e "MSSQL_SA_PASSWORD=<mật khẩu của bạn>" \
  -e "TZ=Asia/Ho_Chi_Minh" \
  -p 1433:1433 -d \
  mcr.microsoft.com/mssql/server:2022-latest
```

Mật khẩu `sa` phải đủ mạnh theo yêu cầu của SQL Server (từ 8 ký tự, có chữ hoa, chữ thường, chữ số hoặc ký hiệu). Không ghi mật khẩu vào file nào được commit. Lệnh trên chưa được chạy thử trong môi trường xây dựng bản bàn giao (môi trường đó không tải được image); lệnh theo tài liệu của Microsoft.

Sau khi container khởi động, chờ khoảng nửa phút rồi mới kết nối: SQL Server chạy qua giả lập khởi động chậm hơn bình thường.

### 3.2. Múi giờ

Mọi quy tắc thời gian nằm trong Stored Procedure và tính theo `SYSDATETIME()` của máy chủ SQL Server: "hôm nay", khung đặt lịch 2 giờ đến 14 ngày, hạn hủy 12 giờ, mốc 15 phút, cửa sổ đánh giá 7 ngày. Container không đặt biến `TZ` sẽ chạy giờ UTC, lệch 7 giờ so với giờ Việt Nam. Khi đó hệ thống vẫn chạy, nhưng "hôm nay" và các mốc giờ lệch với đồng hồ trên máy.

Biến `TZ=Asia/Ho_Chi_Minh` trong lệnh `docker run` đặt múi giờ cho container. Biến môi trường của container không sửa được sau khi tạo; container đang chạy giờ UTC cần được tạo lại với biến `TZ` (dữ liệu trong container cũ mất nếu không dùng volume, khi đó phải chạy lại script của nhóm).

Web không chuyển múi giờ ở bất kỳ tầng nào. Giá trị `DATE`, `TIME(0)`, `DATETIME2(0)` đi qua backend dưới dạng chuỗi không múi giờ (`YYYY-MM-DD`, `HH:mm`, `YYYY-MM-DDTHH:mm:ss`): 18:00 trong cơ sở dữ liệu luôn hiển thị là 18:00.

### 3.3. Tạo cơ sở dữ liệu

Chạy các script của nhóm theo thứ tự trong `README.md` ở thư mục gốc của repository. Hai lưu ý:

- `sql/01_create.sql` xóa và tạo lại database. Chỉ chạy trên SQL Server cá nhân.
- `sql/09_measure.sql` xóa bộ đệm của SQL Server để đo hiệu năng. Website không cần script này; không chạy nó trên cơ sở dữ liệu dùng chung.
- `sql/08_partition.sql` (phân vùng) không bắt buộc để website hoạt động: 27 Stored Procedure chạy được trên cơ sở dữ liệu chưa phân vùng.

Không lệnh nào của phần web (`npm run ...`) tự chạy các script của nhóm, seed lại dữ liệu hay đổi schema. Mọi script SQL do bạn tự chạy.

Máy không có SSMS: chạy script bằng extension "SQL Server (mssql)" của VS Code, hoặc bằng `sqlcmd` trong container:

```bash
docker cp sql fitlife-sql:/tmp/sql
docker exec -it fitlife-sql /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -i /tmp/sql/01_create.sql
```

`sqlcmd` hỏi mật khẩu khi chạy. Đường dẫn `/opt/mssql-tools18` đúng với image 2022 hiện hành; image cũ hơn dùng `/opt/mssql-tools`.

### 3.4. Cấu hình và chạy

```bash
cd web
npm ci                         # lần đầu, hoặc khi package-lock.json thay đổi
cp .env.example .env           # PowerShell: Copy-Item .env.example .env
```

Mở `.env`, điền `DB_PASSWORD` và kiểm tra `DB_SERVER`, `DB_PORT`, `DB_NAME`, `DB_USER`. Giữ `DATA_MODE=database`. File `.env` đã nằm trong `.gitignore`.

```bash
npm run db:check
npm run dev
```

`npm run db:check` chỉ đọc. Lệnh kiểm tra cấu hình, kết nối, đồng hồ và múi giờ, rồi gọi các Stored Procedure đọc đại diện và đối chiếu tên cột của từng result set với hình dạng giao diện đang dùng. Mỗi dòng kết quả là `đạt`, `LỆCH`, `LỖI` hoặc `bỏ qua`. Để lệnh kiểm tra cả nhóm Stored Procedure của hội viên và huấn luyện viên, điền `DB_CHECK_MEMBER_ID` và `DB_CHECK_TRAINER_ID` trong `.env`.

Khi trình diễn, thường bật thêm trong `.env`: `DEMO_TOOLS_ENABLED=true` (công cụ mô phỏng cửa kiểm soát), `INSPECTOR_ENABLED=true` (Performance Inspector), và khai báo mã gợi ý trong `DEMO_SAMPLE_MEMBERS`, `DEMO_SAMPLE_TRAINERS`. Sửa `.env` xong phải dừng (`Ctrl + C`) rồi chạy lại `npm run dev`.

Lỗi thường gặp khi kết nối:

| Thông báo | Nguyên nhân | Cách xử lý |
|---|---|---|
| Không kết nối được tới `localhost:1433`, hết thời gian chờ | TCP chưa bật hoặc chưa ở cổng 1433 | Mục 3.0, bước 3 và 4 (Windows) hoặc kiểm tra container đang chạy (macOS) |
| `Login failed for user 'sa'` | Sai mật khẩu, `sa` đang tắt, hoặc server chỉ cho Windows Authentication | Mục 3.0, bước 1 và 2 |
| Dòng `LỆCH` trong `db:check` | Stored Procedure trong cơ sở dữ liệu khác bản `sql/06_procedures.sql` | Chạy lại `sql/06_procedures.sql` |

Mở `http://localhost:5173`, bấm "Đăng nhập", chọn loại tài khoản và nhập mã.

### 3.5. Đăng nhập ở Database Mode

Website không đọc trực tiếp bảng nào, nên không liệt kê sẵn được hội viên hay huấn luyện viên. Trang đăng nhập nhận **mọi mã hợp lệ** có trong cơ sở dữ liệu và kiểm tra mã bằng các Stored Procedure ở mục 5; bốn hội viên 1001 đến 1004 chỉ thuộc bộ dữ liệu mẫu của Preview Mode và không xuất hiện ở Database Mode.

Nếu muốn trang đăng nhập gợi ý sẵn vài mã khi trình diễn, khai báo chúng trong `DEMO_SAMPLE_MEMBERS` và `DEMO_SAMPLE_TRAINERS` (định dạng `mã:ghi chú`, cách nhau bằng dấu phẩy). Website chỉ hiển thị danh sách này, không tự kiểm tra các mã có tồn tại hay không, nên chỉ khai báo mã đã tự kiểm tra trên cơ sở dữ liệu của mình.

| Vai trò | Lấy mã ở đâu |
|---|---|
| Hội viên | Một `MaHV` có trong dữ liệu seed của bạn. Chọn hội viên có gói PT còn buổi để xem đặt lịch; tra bằng công cụ SQL bạn vẫn dùng (extension mssql của VS Code) |
| Huấn luyện viên | Một `MaHLV` xuất hiện trong báo cáo "Hiệu suất huấn luyện viên" của khu vực Quản lý trong ba tháng gần nhất. Mã không có trong báo cáo thì khai báo ở `DEMO_TRAINER_IDS` |
| Quản lý | Danh sách chi nhánh lấy từ `usp_SoSanhDoanhThu`; chọn trong ô chọn |
| Công cụ mô phỏng cửa kiểm soát | Tắt mặc định ở Database Mode; bật bằng `DEMO_TOOLS_ENABLED=true`. Mã cửa theo mẫu của `sql/05_seed/seed.sql`: mã chi nhánh, chữ cái đầu của tiện ích, số thứ tự (ví dụ `CN01G1`). Theo seed, chỉ chi nhánh số chẵn có cửa Spa (ví dụ `CN04S1`); chi nhánh số lẻ không có cửa Spa và công cụ không đưa ra lựa chọn đó. Mã cửa không tồn tại thì Stored Procedure từ chối |

Những việc cần tự kiểm tra trên máy cá nhân, theo thứ tự: `npm run db:check` không còn dòng `LỆCH` hay `LỖI`; ngày và giờ trên giao diện trùng với dữ liệu trong cơ sở dữ liệu (không lệch 7 giờ); đặt, đổi, hủy lịch và đánh giá trên một hội viên seed; ghi kết quả buổi tập sau khi check-in bằng công cụ cửa kiểm soát; hủy lịch HLV trước giờ bắt đầu và đối chiếu giữ chỗ; 12 báo cáo có số liệu khớp với kết quả chạy Stored Procedure trực tiếp. Danh sách đầy đủ: `docs/FINAL_VERIFICATION_REPORT.md`, mục 6.

## 4. Các lệnh

Chạy tất cả từ thư mục `web/`.

| Lệnh | Tác dụng |
|---|---|
| `npm run dev` | Backend (cổng 4000) và frontend Vite (cổng 5173), tự tải lại khi sửa mã. Chế độ dữ liệu theo `DATA_MODE` trong `.env` |
| `npm run dev:preview` | Như trên, ép Preview Mode |
| `npm run dev:lan` | Như `dev`, cho thiết bị khác trong mạng nội bộ truy cập (mục 6) |
| `npm run build` | Đóng gói frontend vào `client/dist` |
| `npm start` | Chạy backend và phục vụ bản đã build tại `http://localhost:4000` |
| `npm run start:preview` | Như `start`, ép Preview Mode |
| `npm test` | Kiểm thử backend và frontend (mục 8) |
| `npm run db:check` | Chỉ đọc: kết nối, múi giờ, các Stored Procedure đọc và hình dạng kết quả trên SQL Server (mục 3.4) |
| `npm run sql:check` | Không cần cơ sở dữ liệu: đối chiếu theo văn bản tên tham số và tên cột website dùng với `sql/06_procedures.sql` |
| `npm run test:integration` | Kiểm thử tích hợp với SQL Server; mặc định bỏ qua toàn bộ (mục 8) |
| `npm run shots` | Chụp màn hình và kiểm tra tràn ngang ở 9 viewport (mục 8) |
| `npm run contrast` | Đo tương phản chữ trên thẻ thành viên từ điểm ảnh đã render: thẻ minh họa của trang Hạng thành viên và thẻ của ba hội viên mẫu |
| `npm run taps` | Quét vùng chạm nhỏ hơn 44px trên 21 màn hình ở viewport điện thoại |

## 5. Đăng nhập (Demo Authentication)

Trang "Đăng nhập" cho chọn loại tài khoản (Hội viên, Huấn luyện viên, Quản lý) và nhập mã tài khoản. Đây là **Demo Authentication**: truy cập bằng mã, không có mật khẩu, **không phải cơ chế xác thực an toàn** và không được dùng như một cơ chế bảo mật. Cơ sở dữ liệu không có bảng tài khoản hay mật khẩu, và phần web không thêm bảng nào. Giao diện chỉ ghi ngắn gọn "Truy cập bằng mã tài khoản"; giới hạn đầy đủ được ghi tại đây.

| Vai trò | Nhập | Cách kiểm tra |
|---|---|---|
| Hội viên | Mã hội viên | `usp_XemHangVaGoi` trả về hội viên |
| Huấn luyện viên | Mã nhân viên (`NV` và 4 chữ số) | Mã xuất hiện trong `usp_HieuSuatHLV` của 3 tháng gần nhất, hoặc được khai báo trong `DEMO_TRAINER_IDS` |
| Quản lý | Chọn chi nhánh | Chi nhánh có trong kết quả `usp_SoSanhDoanhThu` |

Mỗi khu vực hiển thị loại tài khoản và tên đang dùng trong menu tài khoản ở thanh trên cùng. Mục "Chuyển tài khoản" trong menu kết thúc phiên và đưa về trang đăng nhập.

Công cụ mô phỏng cửa kiểm soát (`/cong-cu-mo-phong/cua-kiem-soat`) đóng vai thiết bị quẹt thẻ tại cửa: người vận hành nhập mã hội viên và mã cửa, backend gọi `usp_CheckIn` hoặc `usp_CheckOut`. Công cụ **ghi dữ liệu**, nên chỉ mở được khi đồng thời thỏa hai điều kiện ở backend: cấu hình `DEMO_TOOLS_ENABLED` đang bật (mặc định bật ở Preview Mode, tắt ở Database Mode) và phiên là huấn luyện viên hoặc quản lý. Hội viên không mở được công cụ và khu vực Hội viên không có chức năng tự check-in. Người trình bày mở công cụ từ menu tài khoản hoặc từ bảng Performance Inspector.

Một mã huấn luyện viên không xuất hiện trong báo cáo hiệu suất không có nghĩa là mã đó không tồn tại; giao diện nói rõ điều này. Vai trò quản lý demo được chuyển chi nhánh và xem báo cáo toàn hệ thống; đây không phải chính sách phân quyền của một hệ thống thương mại.

Danh tính được giữ trong phiên phía backend (cookie `flh.sid`, HttpOnly, SameSite=Lax). Backend lấy mã hội viên, mã nhân viên và vai trò từ phiên, không nhận từ trình duyệt. Thao tác ghi cần mã chống CSRF. Phiên hết hiệu lực sau `SESSION_MINUTES` phút không thao tác; phiên lưu trong bộ nhớ nên mất khi backend khởi động lại.

Chỉ chạy ứng dụng trên máy cá nhân hoặc mạng nội bộ tin cậy. Không đưa lên Internet.

## 6. Mở trên điện thoại hoặc iPad trong mạng nội bộ

Máy chạy web và thiết bị cùng một mạng Wi-Fi tin cậy (không dùng Wi-Fi công cộng).

```bash
npm run dev:lan
ipconfig getifaddr en0     # macOS; Windows: ipconfig, xem dòng IPv4 Address
```

Lệnh thứ hai in địa chỉ IP của máy. Trên thiết bị, mở `http://<địa chỉ IP>:5173`. Nếu hệ điều hành hỏi quyền nhận kết nối đến cho Node (macOS) hoặc Windows Firewall hỏi, chọn cho phép ở mạng riêng (Private).

Cách khác, dùng bản đã build: đặt `SERVER_HOST=0.0.0.0` trong `.env`, chạy `npm run build` rồi `npm start`, mở `http://<địa chỉ IP>:4000`.

Cookie phiên hoạt động qua HTTP trong mạng nội bộ vì `COOKIE_SECURE=false`. Không cần `ALLOWED_ORIGINS` trong hai cách trên.

Mặc định (`npm run dev`, `npm start`) ứng dụng chỉ nhận kết nối từ chính máy đang chạy. Thiết bị khác chỉ cần tới cổng của web (5173 hoặc 4000); không mở cổng 1433 của SQL Server ra mạng. Demo Access không phải cơ chế xác thực, nên không triển khai ứng dụng ra Internet.

## 7. Performance Inspector

Mặc định tắt. Bật trong `.env`:

```
INSPECTOR_ENABLED=true
DB_PROFILE_LABEL=Thiết kế vật lý, có index
```

Khởi động lại backend. Sau khi đăng nhập, nút "Inspector" xuất hiện ở góc dưới bên trái; bấm để bật ghi và mở bảng.

| Số đo | Đo ở đâu | Ý nghĩa |
|---|---|---|
| Gọi SP | Backend, quanh lời gọi Stored Procedure | Gồm thời gian SQL Server xử lý và thời gian truyền dữ liệu giữa backend và SQL Server |
| Xử lý tại backend | Backend, từ lúc nhận request đến lúc trả phản hồi | Gồm mọi lời gọi SP của request đó |
| API latency | Trình duyệt | Từ lúc gửi request đến lúc nhận xong phản hồi |

Không số nào là thời gian thực thi nội bộ của SQL Server (logical reads, CPU time); các số đó thuộc `sql/09_measure.sql`. Inspector còn hiển thị endpoint, thời điểm, chế độ dữ liệu, tên SP, số result set, số dòng, mã RETURN và trạng thái. Inspector không hiển thị tham số, kết quả, mã phiên hay dữ liệu cá nhân; đường dẫn trong nhật ký được che mã số và bỏ query string. Backend không bao giờ chạy lệnh xóa bộ đệm.

Nhãn phiên đo và đối chiếu hai phiên:

1. Mở Inspector, nhập "Nhãn phiên đo" (ví dụ "Sau tối ưu"). Nhãn được gắn vào các request ghi từ lúc đó. Bỏ trống thì dùng `DB_PROFILE_LABEL`.
2. Thao tác trên giao diện theo một trình tự cố định.
3. Đổi trạng thái cần so sánh (ví dụ khởi động lại backend với một cơ sở dữ liệu khác), đổi nhãn, lặp lại đúng trình tự đó.
4. Chọn tab "Đối chiếu hai phiên": mỗi Stored Procedure một dòng, gồm số lần gọi thành công và trung vị thời gian gọi SP của từng phiên.

Nhật ký giữ tối đa 200 request trong `localStorage` của trình duyệt nên còn lại sau khi tải lại trang; "Xóa nhật ký" để xóa, "Xuất JSON" để lưu. Nhãn do người chạy đặt; website không kiểm chứng nhãn có đúng với trạng thái của cơ sở dữ liệu hay không. Bảng đối chiếu không phải benchmark: nó không kiểm soát bộ đệm, số lần lặp hay tải đồng thời, và không thay cho `sql/09_measure.sql`, `STATISTICS IO/TIME` hay execution plan. Ở Preview Mode, Inspector ghi rõ không có phép đo SQL Server.

Trên điện thoại và tablet dọc, nút Inspector là một dải ở đầu trang (không nổi đè lên nội dung), và bảng Inspector mở phía trên thanh điều hướng dưới.

## 8. Kiểm thử

```bash
npm test
```

115 bài kiểm thử: 80 cho backend và 35 cho frontend.

| Nhóm | Nội dung |
|---|---|
| Cổng Stored Procedure | Danh mục 27 SP được phép gọi, từ chối tên và tham số lạ, số đo không chứa tham số, phân loại lỗi SQL Server |
| Ngày giờ | Chuyển `DATE`, `TIME`, `DATETIME2` thành chuỗi không múi giờ theo cả hai chiều |
| Hội viên | Phiên, CSRF, quyền sở hữu lịch hẹn và hóa đơn, đặt, hủy, đổi (đúng một lời gọi `usp_DoiLichPT`), đánh giá, bên hủy do backend gán |
| Huấn luyện viên | Mã HLV lấy từ phiên, lịch ngày và tuần (bảy lời gọi), ghi kết quả được chấp nhận và bị từ chối, lịch của HLV khác, giá trị kết quả sai |
| Quản lý | Cả 12 báo cáo: hình dạng phản hồi, phạm vi, kết quả rỗng, tham số sai, hai result set, tỷ lệ trên 100%, tách ba cấp doanh thu, phân quyền |
| Công cụ mô phỏng | Không truy cập ẩn danh, hội viên bị từ chối ở cả ba endpoint, tắt được bằng cấu hình backend, mặc định theo chế độ dữ liệu, mã cửa sai định dạng, từ chối và chấp nhận |
| Công cụ kiểm tra | Chỉ gọi SP đọc, phủ mọi SP đọc, đối chiếu hình dạng result set |
| Frontend | Định dạng ngày, tiền, phần trăm; quy tắc thẻ theo hạng; vạch chia trục và phân trang của biểu đồ; trung vị và đối chiếu của Inspector; che đường dẫn; số liệu hạng khớp bảng `HANG` của seed; chuyển hướng đường dẫn cũ; rà soát chữ trên giao diện (không còn thông báo phát triển cũ, thuật ngữ đã thay, tên Stored Procedure) |

Kiểm thử backend chạy trên driver giả và trên dữ liệu minh họa với đồng hồ cố định; chúng kiểm tra tầng web, **không** kiểm tra hành vi của Stored Procedure trên SQL Server.

Kiểm thử tích hợp với SQL Server:

```bash
npm run test:integration                                   # mặc định: bỏ qua toàn bộ
DB_INTEGRATION=1 npm run test:integration                  # chỉ đọc, trên cơ sở dữ liệu trong .env
DB_INTEGRATION=1 DB_INTEGRATION_WRITE=personal-db npm run test:integration
```

Dòng thứ ba cho phép nhóm kiểm thử ghi: check-in rồi check-out một hội viên, và hai yêu cầu đặt cùng một suất chạy đồng thời (đúng một yêu cầu được chấp nhận, sau đó lịch vừa tạo được hủy). Các kiểm thử này tạo dữ liệu thật và không hoàn tác hết được: **chỉ chạy trên cơ sở dữ liệu cá nhân**. Bộ kiểm thử tích hợp chưa từng được chạy trên SQL Server; nó mới được chạy thử trên dữ liệu minh họa (`DB_INTEGRATION=preview`) để kiểm tra chính mã kiểm thử.

Chụp màn hình và kiểm tra responsive:

```bash
npm run build
node tests/visual/preview-server.mjs
# ở một terminal khác
npm run shots
npm run contrast
npm run taps
```

`npm run shots` dùng Google Chrome đã cài trên máy, mở từng màn hình của cả ba khu vực, cửa kiểm soát và Inspector ở 9 viewport (360×800 đến 1920×1080), lưu ảnh vào `tests/visual/output/` và báo các trường hợp tràn ngang hoặc lỗi console. Đây là kiểm thử bằng Chromium với viewport mô phỏng. Nó không thay cho kiểm thử trên Safari hoặc trên iPhone, iPad thật.

`tests/visual/preview-server.mjs` là máy chủ Preview dành riêng cho việc chụp ảnh: giống `npm run start:preview` nhưng giữ đồng hồ của dữ liệu mẫu ở 10:30 hôm nay (đổi bằng `CAPTURE_TIME=HH:mm`), để ảnh luôn có buổi cần ghi kết quả và buổi sắp tới dù chạy lệnh vào giờ nào. Nó không được dùng khi chạy website thật.

Preview Mode giữ thay đổi (lịch đã đặt, đã hủy, đánh giá) trong bộ nhớ; khởi động lại backend để trở về dữ liệu ban đầu.

## 9. Lỗi kết nối thường gặp

| Hiện tượng | Nguyên nhân thường gặp | Cách xử lý |
|---|---|---|
| "Hệ thống chưa được cấu hình xong", mã lỗi `db_not_configured` | Chưa có `.env`, hoặc `DB_PASSWORD` còn là `your_password_here`. Terminal của backend in tên các biến còn thiếu khi khởi động | Tạo `.env` từ `.env.example` và điền giá trị |
| "Hệ thống chưa kết nối được dữ liệu", mã lỗi `db_unavailable` | Container chưa chạy, sai cổng, hoặc SQL Server chưa khởi động xong | `docker ps`; `docker start fitlife-sql`; chờ nửa phút; kiểm tra `DB_PORT` |
| `db:check` báo `ELOGIN` | Sai `DB_USER` hoặc `DB_PASSWORD` | Đối chiếu với mật khẩu đã đặt khi tạo container |
| `db:check` báo `ESOCKET` hoặc `ETIMEOUT` | Không tới được SQL Server ở `DB_SERVER:DB_PORT` | Kiểm tra container đang chạy và cổng đã được mở (`-p 1433:1433`) |
| Lỗi chứng chỉ khi kết nối | SQL Server trong Docker dùng chứng chỉ tự ký | Giữ `DB_TRUST_SERVER_CERT=true` |
| "Hệ thống phản hồi quá lâu", mã lỗi `timeout` | Lời gọi nặng chạy chậm qua giả lập | Tăng `DB_REQUEST_TIMEOUT_MS` |
| `db:check` báo lệch khoảng −420 phút | Container chạy giờ UTC | Mục 3.2 |
| Không tìm thấy hội viên dù mã đúng | `DB_NAME` trỏ sai database, hoặc chưa chạy seed | Kiểm tra `DB_NAME`; chạy `sql/05_seed/seed.sql` |
| Cổng 4000 hoặc 5173 đã được dùng | Ứng dụng khác đang chiếm cổng | Đổi `SERVER_PORT`, `CLIENT_PORT` trong `.env` |
| "Mất kết nối" trên mọi trang | Backend chưa chạy hoặc chạy ở cổng khác | Chạy `npm run dev` hoặc `npm start`; kiểm tra `SERVER_PORT` |
| Mọi thao tác ghi báo "sai mã xác nhận phiên" | Backend vừa khởi động lại, phiên cũ đã mất | Tải lại trang và đăng nhập lại |
| Công cụ mô phỏng báo đang tắt | `DEMO_TOOLS_ENABLED` chưa bật ở Database Mode | Đặt `DEMO_TOOLS_ENABLED=true` trong `.env` rồi khởi động lại backend |

Thông báo lỗi trên giao diện dùng ngôn ngữ thường và kèm một mã lỗi để tra bảng trên; không chứa chuỗi kết nối, mật khẩu hay stack trace. Chi tiết kỹ thuật nằm trong log của backend ở terminal, kèm mã request hiển thị trong phản hồi.

## 10. Cấu trúc thư mục

```
web/
├── .env.example            biến môi trường (không chứa giá trị thật)
├── package.json            lệnh chung; client và server là npm workspaces
├── client/                 React + Vite
│   ├── src/styles/         tokens, nền tảng, thành phần, thẻ thành viên, từng khu vực
│   ├── src/components/     nút, hộp thoại, thông báo, trạng thái, thẻ thành viên, bộ chọn suất, biểu đồ (charts/)
│   ├── src/layouts/        khung của khu vực Hội viên, Huấn luyện viên, Quản lý
│   ├── src/features/       public, member, trainer, management, demo
│   ├── src/hooks/          phiên, đồng hồ, truy vấn của hội viên, huấn luyện viên, quản lý, Inspector
│   ├── src/services/       API client, kho dữ liệu của Inspector
│   ├── src/content/        nội dung hạng thành viên đã đối chiếu với báo cáo và seed của nhóm
│   ├── src/lib/            định dạng ngày giờ, tiền; quy tắc thẻ theo hạng; trục biểu đồ; đối chiếu của Inspector
│   └── test/
├── server/                 Node.js + Express + mssql
│   ├── src/config/         đọc biến môi trường
│   ├── src/database/       danh mục SP được phép gọi, cổng SP, driver SQL Server, Preview Mode
│   ├── src/middleware/     ngữ cảnh request, CSRF, vai trò, xử lý lỗi
│   ├── src/http/           phong bì phản hồi, lỗi tầng API, kiểm tra dữ liệu request
│   ├── src/services/       tầng web: phiên đăng nhập, hội viên, huấn luyện viên, quản lý, cửa kiểm soát, đồng hồ, danh bạ chi nhánh
│   ├── src/routes/         route theo ngữ nghĩa nghiệp vụ
│   ├── scripts/            db-check, sql-source-check, lib/readProbes (các lời gọi chỉ đọc)
│   └── test/               kiểm thử tầng web; integration/ là kiểm thử với SQL Server, mặc định bỏ qua
├── tests/visual/           chụp màn hình, máy chủ Preview có đồng hồ cố định cho việc chụp, đo tương phản thẻ
└── docs/
```

Frontend không kết nối SQL Server. Backend chỉ gọi Stored Procedure có tên trong `server/src/database/procedures.js`; không có đường nào để trình duyệt truyền tên SP hay câu lệnh SQL. Câu lệnh SQL duy nhất do backend tự viết là `SELECT SYSDATETIME()` để đọc đồng hồ máy chủ; đặt `DB_CLOCK_QUERY=false` để tắt.

## 11. Ảnh thương hiệu

Bản bàn giao chưa có ảnh chụp: môi trường xây dựng không truy cập được nguồn ảnh có giấy phép, nên trang chủ dùng bộ ba thẻ thành viên làm hình ảnh chủ đạo. Để thêm ảnh, đặt `hero.jpg` và `training.jpg` (hoặc `.webp`, `.avif`) vào `client/src/assets/photos/` và ghi nguồn, giấy phép vào `CREDITS.md` trong cùng thư mục; trang chủ tự dùng ảnh khi có file.

## Nguồn tham khảo cho mục 3

- Microsoft Learn, "Configure and customize SQL Server Linux containers", phần Configure the time zone: https://learn.microsoft.com/en-us/sql/linux/containers/configure
- Microsoft Azure SQL Devs' Corner, "Development with SQL in containers on macOS" (Rosetta trên Apple Silicon): https://devblogs.microsoft.com/azure-sql/development-with-sql-in-containers-on-macos/
