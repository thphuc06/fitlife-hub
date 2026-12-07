/* =====================================================================
   05_seed/seed.sql  –  Sinh dữ liệu mẫu cho FitLifeHub
   Người phụ trách: Phúc
   Chạy sau 01_create.sql và 04_views.sql, TRƯỚC 02/03 (trigger) để trigger
   không chặn dữ liệu quá khứ.
   Cách sinh:
     - Xử lý tập hợp (GENERATE_SERIES + INSERT ... SELECT), không dùng con trỏ.
     - Giá trị "ngẫu nhiên" = ABS(CHECKSUM('nhãn', khóa)) % n  -> chạy lại ra
       cùng kết quả (chỉ ngày "hôm nay" thay đổi theo ngày chạy).
     - Dữ liệu lịch sử 360 ngày tính đến hôm nay, khớp khối lượng "sau 1 năm"
       của Giai đoạn 1; cột giảm chuẩn chép từ bảng gốc (RB-VL-01..04).
   Thời gian chạy dự kiến: vài phút (LUOT_CHECK_IN ~9 triệu dòng).
   Muốn nhẹ hơn: giảm @TyLeCheckIn (vd 225 -> khoảng một nửa số lượt).
   ===================================================================== */
USE FitLifeHub;
SET NOCOUNT ON;

DECLARE @BatDauChay  DATETIME2(0) = SYSDATETIME();
DECLARE @Now         DATETIME2(0) = SYSDATETIME();
DECLARE @Hom         DATE = CAST(@Now AS DATE);          -- "hôm nay" của dữ liệu
DECLARE @Dau         DATE = DATEADD(DAY, -360, @Hom);    -- đầu kỳ lịch sử
DECLARE @NgayDieuChuyen DATE = DATEADD(DAY, 180, @Dau);  -- ngày 12 HLV điều chuyển (VĐ5)
DECLARE @SoHoiVien   INT = 78000;   -- 60.000 ban đầu + 18.000 đăng ký trong năm
DECLARE @HVBanDau    INT = 60000;
DECLARE @TyLeCheckIn INT = 450;     -- phần nghìn: mỗi ngày ~45% gói đang hiệu lực có lượt vào (~25.000 lượt/ngày)
DECLARE @TyLeMuaPT   INT = 16;      -- % gói Gym/Yoga 6-12 tháng có mua kèm gói PT
DECLARE @HoaDonMucTieu INT = 385000;

/* ---------------- Bảng tên dùng chung ---------------- */
DECLARE @Ho TABLE (i INT PRIMARY KEY, v NVARCHAR(10));
INSERT @Ho VALUES (0,N'Nguyễn'),(1,N'Trần'),(2,N'Lê'),(3,N'Phạm'),(4,N'Hoàng'),(5,N'Huỳnh'),(6,N'Phan'),(7,N'Vũ'),
                  (8,N'Võ'),(9,N'Đặng'),(10,N'Bùi'),(11,N'Đỗ'),(12,N'Hồ'),(13,N'Ngô'),(14,N'Dương'),(15,N'Lý');
DECLARE @Dem TABLE (i INT PRIMARY KEY, v NVARCHAR(10));
INSERT @Dem VALUES (0,N'Văn'),(1,N'Thị'),(2,N'Hoàng'),(3,N'Minh'),(4,N'Ngọc'),(5,N'Thanh'),(6,N'Quốc'),(7,N'Gia'),(8,N'Bảo'),(9,N'Anh');
DECLARE @Ten TABLE (i INT PRIMARY KEY, v NVARCHAR(10));
INSERT @Ten VALUES (0,N'An'),(1,N'Bình'),(2,N'Châu'),(3,N'Dũng'),(4,N'Giang'),(5,N'Hà'),(6,N'Hải'),(7,N'Hạnh'),(8,N'Hiếu'),
                   (9,N'Hòa'),(10,N'Hùng'),(11,N'Hương'),(12,N'Khang'),(13,N'Khánh'),(14,N'Lan'),(15,N'Linh'),(16,N'Long'),
                   (17,N'Mai'),(18,N'Minh'),(19,N'Nam'),(20,N'Ngân'),(21,N'Nhi'),(22,N'Phúc'),(23,N'Phương'),(24,N'Quân'),
                   (25,N'Quang'),(26,N'Tâm'),(27,N'Thảo'),(28,N'Trang'),(29,N'Tú'),(30,N'Tuấn'),(31,N'Vy'),(32,N'Yến'),
                   (33,N'Kiệt'),(34,N'Nguyên'),(35,N'Duy');
DECLARE @TenCN TABLE (i INT PRIMARY KEY, v NVARCHAR(30));
INSERT @TenCN VALUES (1,N'Quận 1'),(2,N'Quận 3'),(3,N'Quận 5'),(4,N'Quận 7'),(5,N'Quận 10'),(6,N'Bình Thạnh'),
                     (7,N'Phú Nhuận'),(8,N'Tân Bình'),(9,N'Gò Vấp'),(10,N'Thủ Đức'),(11,N'Tân Phú'),(12,N'Bình Tân');

/* =============================== 1. Danh mục nhỏ =============================== */
INSERT INTO HANG (TenHang, NguongChiTieuToiThieu, TyLeGiamGia)
VALUES (N'Silver', 0, 0), (N'Gold', 10000000, 0.05), (N'Platinum', 30000000, 0.10);

INSERT INTO TIEN_ICH (TenTienIch) VALUES (N'Gym'), (N'Yoga'), (N'GroupX'), (N'Spa'), (N'Sauna');

INSERT INTO KHUNG_GIO (GioBatDau, GioKetThuc)
SELECT TIMEFROMPARTS(value, 0, 0, 0, 0), TIMEFROMPARTS(value + 1, 0, 0, 0, 0)
FROM   GENERATE_SERIES(5, 21);                                   -- 17 khung 05:00-22:00

/* =============================== 2. Nhân viên =============================== */
-- 12 chi nhánh x 25 người: vị trí 0 = quản lý, 1-10 = HLV, 11-17 = lễ tân, 18-24 = NV bán hàng
CREATE TABLE #NV (MaNV CHAR(6) PRIMARY KEY, n INT, SoCN INT, MaCN CHAR(4), ViTri INT);
INSERT #NV
SELECT 'NV' + RIGHT('0000' + CAST(value AS VARCHAR(4)), 4), value,
       (value - 1) / 25 + 1,
       'CN' + RIGHT('0' + CAST((value - 1) / 25 + 1 AS VARCHAR(2)), 2),
       (value - 1) % 25
FROM   GENERATE_SERIES(1, 300);

INSERT INTO NHAN_VIEN (MaNV, HoTen, SoDienThoai, CCCD, NgaySinh, GioiTinh, NgayVaoLam, ChucVu)
SELECT x.MaNV,
       ho.v + N' ' + dem.v + N' ' + ten.v,
       '08' + RIGHT('00000000' + CAST(x.n AS VARCHAR(8)), 8),
       '079090' + RIGHT('000000' + CAST(x.n AS VARCHAR(6)), 6),
       DATEADD(DAY, -(7300 + ABS(CHECKSUM('ns', x.n)) % 7300), @Hom),       -- 20-40 tuổi
       IIF(ABS(CHECKSUM('gt', x.n)) % 2 = 0, N'Nam', N'Nữ'),
       DATEADD(DAY, -(400 + ABS(CHECKSUM('vl', x.n)) % 1500), @Hom),        -- vào làm trước kỳ dữ liệu
       CASE WHEN x.ViTri = 0 THEN N'Quản lý' WHEN x.ViTri <= 10 THEN N'HLV'
            WHEN x.ViTri <= 17 THEN N'Lễ tân' ELSE N'Nhân viên bán hàng' END
FROM   #NV x
JOIN   @Ho ho   ON ho.i  = ABS(CHECKSUM('ho', x.n)) % 16
JOIN   @Dem dem ON dem.i = ABS(CHECKSUM('dem', x.n)) % 10
JOIN   @Ten ten ON ten.i = ABS(CHECKSUM('ten', x.n)) % 36;

INSERT INTO QUAN_LY (MaNV) SELECT MaNV FROM #NV WHERE ViTri = 0;

INSERT INTO HLV (MaNV, ChungChi, CapBac)
SELECT MaNV,
       CHOOSE(ABS(CHECKSUM('cc', n)) % 4 + 1, N'ACE Personal Trainer', N'NASM-CPT', N'ISSA', N'RYT-200 Yoga'),
       CHOOSE(ABS(CHECKSUM('cb', n)) % 3 + 1, N'Cơ bản', N'Trung cấp', N'Cao cấp')
FROM   #NV WHERE ViTri BETWEEN 1 AND 10;

-- chuyên môn: vị trí 1-5 Gym, 6-8 Yoga, 9-10 cả hai
INSERT INTO HLV_CHUYEN_MON (MaHLV, ChuyenMon)
SELECT MaNV, N'Gym'  FROM #NV WHERE ViTri IN (1, 2, 3, 4, 5, 9, 10)
UNION ALL
SELECT MaNV, N'Yoga' FROM #NV WHERE ViTri IN (6, 7, 8, 9, 10);

/* =============================== 3. Chi nhánh, tiện ích, cửa =============================== */
INSERT INTO CHI_NHANH (MaCN, TenCN, DiaChi, SoDienThoai, GioMoCua, GioDongCua, SucChua, TrangThai, MaQuanLy)
SELECT x.MaCN, N'FitLife ' + t.v,
       CAST(10 + x.SoCN * 7 AS NVARCHAR(5)) + N' Đường số ' + CAST(x.SoCN AS NVARCHAR(3)) + N', ' + t.v + N', TP.HCM',
       '028' + RIGHT('00000000' + CAST(38000000 + x.SoCN AS VARCHAR(8)), 8),
       '05:00', '22:00', 150 + ABS(CHECKSUM('sc', x.SoCN)) % 6 * 30, N'Hoạt động', x.MaNV
FROM   #NV x JOIN @TenCN t ON t.i = x.SoCN
WHERE  x.ViTri = 0;

-- mọi chi nhánh có Gym, Yoga, GroupX; chi nhánh số chẵn có Spa, số lẻ có Sauna
INSERT INTO CN_TIEN_ICH (MaCN, TenTienIch)
SELECT cn.MaCN, ti.TenTienIch
FROM   CHI_NHANH cn
CROSS JOIN TIEN_ICH ti
WHERE  ti.TenTienIch IN (N'Gym', N'Yoga', N'GroupX')
   OR (ti.TenTienIch = N'Spa'   AND CAST(RIGHT(cn.MaCN, 2) AS INT) % 2 = 0)
   OR (ti.TenTienIch = N'Sauna' AND CAST(RIGHT(cn.MaCN, 2) AS INT) % 2 = 1);

-- cửa: 2 cửa Gym, 1 cửa Yoga, 1 cửa Spa (nếu có). Mã cửa = MaCN + chữ đầu khu + số (vd CN01G1)
INSERT INTO CUA_KIEM_SOAT (MaCua, TenCua, ViTri, Khu, TrangThaiHoatDong, MaCN)
SELECT t.MaCN + LEFT(t.TenTienIch, 1) + CAST(s.value AS CHAR(1)),
       N'Cửa ' + t.TenTienIch + N' ' + CAST(s.value AS NVARCHAR(1)),
       CASE t.TenTienIch WHEN N'Gym' THEN N'Tầng 1' WHEN N'Yoga' THEN N'Tầng 2' ELSE N'Tầng 3' END,
       t.TenTienIch, N'Hoạt động', t.MaCN
FROM   CN_TIEN_ICH t
CROSS APPLY GENERATE_SERIES(1, IIF(t.TenTienIch = N'Gym', 2, 1)) s
WHERE  t.TenTienIch IN (N'Gym', N'Yoga', N'Spa');

/* =============================== 4. Lịch sử công tác, lương, ca =============================== */
INSERT INTO LICH_SU_CONG_TAC (MaNV, NgayBatDau, MaCN, NgayKetThuc)
SELECT x.MaNV, nv.NgayVaoLam, x.MaCN, NULL
FROM   #NV x JOIN NHAN_VIEN nv ON nv.MaNV = x.MaNV;

-- VĐ5: HLV vị trí 10 của mỗi chi nhánh điều chuyển sang chi nhánh kế tiếp giữa kỳ
UPDATE ls SET NgayKetThuc = DATEADD(DAY, -1, @NgayDieuChuyen)
FROM   LICH_SU_CONG_TAC ls JOIN #NV x ON x.MaNV = ls.MaNV
WHERE  x.ViTri = 10;

INSERT INTO LICH_SU_CONG_TAC (MaNV, NgayBatDau, MaCN, NgayKetThuc)
SELECT MaNV, @NgayDieuChuyen, 'CN' + RIGHT('0' + CAST(SoCN % 12 + 1 AS VARCHAR(2)), 2), NULL
FROM   #NV WHERE ViTri = 10;

-- lương đầu tiên (ngày vào làm) + 1 lần tăng lương trong kỳ cho HLV
INSERT INTO LICH_SU_LUONG (MaNV, NgayHieuLuc, LuongCoBan, TyLeHoaHong)
SELECT x.MaNV, nv.NgayVaoLam,
       CASE WHEN x.ViTri = 0 THEN 25000000 WHEN x.ViTri <= 10 THEN 12000000
            WHEN x.ViTri <= 17 THEN 8000000 ELSE 8500000 END + ABS(CHECKSUM('l', x.n)) % 10 * 200000,
       IIF(x.ViTri BETWEEN 1 AND 10, 0.15 + ABS(CHECKSUM('hh', x.n)) % 11 * 0.01, NULL)
FROM   #NV x JOIN NHAN_VIEN nv ON nv.MaNV = x.MaNV;

INSERT INTO LICH_SU_LUONG (MaNV, NgayHieuLuc, LuongCoBan, TyLeHoaHong)
SELECT l.MaNV, DATEADD(DAY, 60 + ABS(CHECKSUM('tl', x.n)) % 240, @Dau),
       ROUND(l.LuongCoBan * 1.1, -3), l.TyLeHoaHong + 0.02
FROM   LICH_SU_LUONG l JOIN #NV x ON x.MaNV = l.MaNV
WHERE  x.ViTri BETWEEN 1 AND 10;

-- ca làm việc: mỗi HLV 6 ngày/tuần x 8 khung liên tiếp (bắt đầu 6h, 10h hoặc 13h)
INSERT INTO CA_LAM_VIEC (MaHLV, GioBatDau, Thu, TrangThai)
SELECT x.MaNV, TIMEFROMPARTS(CHOOSE(x.n % 3 + 1, 6, 10, 13) + h.value, 0, 0, 0, 0), t.value, N'Đang nhận lịch'
FROM   #NV x
CROSS JOIN GENERATE_SERIES(2, 8) t
CROSS JOIN GENERATE_SERIES(0, 7) h
WHERE  x.ViTri BETWEEN 1 AND 10
  AND  t.value <> 2 + x.n % 7;                                   -- 1 ngày nghỉ

/* =============================== 5. Gói, sản phẩm, tồn kho =============================== */
INSERT INTO DANH_MUC_GOI (MaGoi, TenGoi, ThoiHanThang, GiaBanHienTai, LoaiGoi) VALUES
('G001', N'Gym 1 tháng',   1,   600000, N'Gym'),  ('G002', N'Gym 3 tháng',   3,  1700000, N'Gym'),
('G003', N'Gym 6 tháng',   6,  3200000, N'Gym'),  ('G004', N'Gym 12 tháng', 12,  5800000, N'Gym'),
('G005', N'Yoga 1 tháng',  1,   700000, N'Yoga'), ('G006', N'Yoga 3 tháng',  3,  2000000, N'Yoga'),
('G007', N'Yoga 6 tháng',  6,  3800000, N'Yoga'), ('G008', N'Yoga 12 tháng',12,  6900000, N'Yoga'),
('G009', N'Spa 1 tháng',   1,   900000, N'Spa'),  ('G010', N'Spa 3 tháng',   3,  2600000, N'Spa'),
('G011', N'Spa 6 tháng',   6,  4900000, N'Spa'),  ('G012', N'Spa 12 tháng', 12,  8900000, N'Spa'),
('G013', N'PT Gym 10 buổi',  2,  4000000, N'PT 1-1'), ('G014', N'PT Gym 20 buổi',  3,  7600000, N'PT 1-1'),
('G015', N'PT Gym 30 buổi',  4, 10800000, N'PT 1-1'), ('G016', N'PT Gym 50 buổi',  6, 17000000, N'PT 1-1'),
('G017', N'PT Yoga 10 buổi', 2,  4500000, N'PT 1-1'), ('G018', N'PT Yoga 20 buổi', 3,  8500000, N'PT 1-1'),
('G019', N'PT Yoga 30 buổi', 4, 12000000, N'PT 1-1'), ('G020', N'PT Yoga 50 buổi', 6, 19000000, N'PT 1-1');

INSERT INTO GOI_PT (MaGoi, SoBuoiPT, ChuyenMonPT) VALUES
('G013', 10, N'Gym'), ('G014', 20, N'Gym'), ('G015', 30, N'Gym'), ('G016', 50, N'Gym'),
('G017', 10, N'Yoga'),('G018', 20, N'Yoga'),('G019', 30, N'Yoga'),('G020', 50, N'Yoga');

INSERT INTO SAN_PHAM (MaSP, TenSP, Loai, DonViTinh, GiaBanHienTai)
SELECT 'SP' + RIGHT('000' + CAST(value AS VARCHAR(3)), 3),
       CHOOSE((value - 1) % 4 + 1, N'Nước uống thể thao', N'Whey protein', N'Găng tay tập', N'Áo thun tập')
           + N' mẫu ' + CAST((value - 1) / 4 + 1 AS NVARCHAR(3)),
       CHOOSE((value - 1) % 4 + 1, N'Nước uống', N'Thực phẩm bổ sung', N'Phụ kiện', N'Trang phục'),
       CHOOSE((value - 1) % 4 + 1, N'Chai', N'Hộp', N'Đôi', N'Cái'),
       CHOOSE((value - 1) % 4 + 1, 15000, 650000, 150000, 250000) + ABS(CHECKSUM('gsp', value)) % 10 * 5000
FROM   GENERATE_SERIES(1, 60);

INSERT INTO TON_KHO (MaCN, MaSP, SoLuongTon, NguongTonToiThieu)
SELECT cn.MaCN, sp.MaSP, ABS(CHECKSUM('ton', cn.MaCN, sp.MaSP)) % 200, 10 + ABS(CHECKSUM('ng', cn.MaCN, sp.MaSP)) % 21
FROM   CHI_NHANH cn CROSS JOIN SAN_PHAM sp;

/* =============================== 6. Hội viên =============================== */
-- #HV: chi nhánh "nhà", loại gói chính, mức giảm giá dùng khi sinh hóa đơn
CREATE TABLE #HV (MaHV INT PRIMARY KEY, SoCN INT, MaCN CHAR(4), LoaiChinh NVARCHAR(10),
                  TyLe DECIMAL(5, 4), NgayDangKy DATE);
INSERT #HV (MaHV, SoCN, LoaiChinh, TyLe, NgayDangKy)
SELECT value, value % 12 + 1,
       CASE WHEN ABS(CHECKSUM('loai', value)) % 100 < 60 THEN N'Gym'
            WHEN ABS(CHECKSUM('loai', value)) % 100 < 88 THEN N'Yoga' ELSE N'Spa' END,
       CASE WHEN ABS(CHECKSUM('hang', value)) % 100 < 70 THEN 0
            WHEN ABS(CHECKSUM('hang', value)) % 100 < 92 THEN 0.05 ELSE 0.10 END,
       CASE WHEN value <= @HVBanDau THEN DATEADD(DAY, -(1 + ABS(CHECKSUM('dk', value)) % 1080), @Dau)
            ELSE DATEADD(DAY, (value - @HVBanDau) * 360 / (@SoHoiVien - @HVBanDau), @Dau) END
FROM   GENERATE_SERIES(1, @SoHoiVien);
UPDATE #HV SET SoCN = SoCN + 1 WHERE LoaiChinh = N'Spa' AND SoCN % 2 = 1;   -- Spa chỉ có ở chi nhánh chẵn
UPDATE #HV SET MaCN = 'CN' + RIGHT('0' + CAST(SoCN AS VARCHAR(2)), 2);

SET IDENTITY_INSERT HOI_VIEN ON;
INSERT INTO HOI_VIEN (MaHV, HoTen, SoDienThoai, Email, CCCD, GioiTinh, NgaySinh, NgayDangKy)
SELECT h.MaHV,
       ho.v + N' ' + dem.v + N' ' + ten.v,
       '09' + RIGHT('00000000' + CAST(h.MaHV AS VARCHAR(8)), 8),
       IIF(ABS(CHECKSUM('em', h.MaHV)) % 100 < 80, 'hv' + CAST(h.MaHV AS VARCHAR(10)) + '@mail.com', NULL),
       '079' + RIGHT('000000000' + CAST(h.MaHV AS VARCHAR(9)), 9),
       IIF(ABS(CHECKSUM('gt', h.MaHV)) % 2 = 0, N'Nam', N'Nữ'),
       DATEADD(DAY, -(5840 + ABS(CHECKSUM('ns', h.MaHV)) % 16060), @Hom),   -- 16-60 tuổi
       h.NgayDangKy
FROM   #HV h
JOIN   @Ho ho   ON ho.i  = ABS(CHECKSUM('ho', h.MaHV)) % 16
JOIN   @Dem dem ON dem.i = ABS(CHECKSUM('dem', h.MaHV)) % 10
JOIN   @Ten ten ON ten.i = ABS(CHECKSUM('ten', h.MaHV)) % 36;
SET IDENTITY_INSERT HOI_VIEN OFF;

/* =============================== 7. Gói đã mua (chuỗi gói nối tiếp) =============================== */
-- Vòng 1: gói đang dùng lúc bắt đầu kỳ (hội viên cũ) hoặc gói đầu tiên khi đăng ký (hội viên mới).
-- Vòng sau: 80% gia hạn, gói mới bắt đầu sau ngày hết hạn gói cũ (không chồng ngày, BR-HV-08).
CREATE TABLE #Goi (Id INT IDENTITY PRIMARY KEY, MaHV INT, MaGoi CHAR(4), LoaiGoi NVARCHAR(10),
                   ThoiHan INT, NgayBatDau DATE, NgayHetHan DATE, Vong INT);

INSERT #Goi (MaHV, MaGoi, LoaiGoi, ThoiHan, NgayBatDau, NgayHetHan, Vong)
SELECT h.MaHV, dm.MaGoi, h.LoaiChinh, d.m, s.BatDau, DATEADD(MONTH, d.m, s.BatDau), 1
FROM   #HV h
CROSS APPLY (SELECT CASE WHEN ABS(CHECKSUM('th', h.MaHV)) % 100 < 10 THEN 1
                         WHEN ABS(CHECKSUM('th', h.MaHV)) % 100 < 40 THEN 3
                         WHEN ABS(CHECKSUM('th', h.MaHV)) % 100 < 70 THEN 6 ELSE 12 END AS m) d
CROSS APPLY (SELECT CASE WHEN h.NgayDangKy < @Dau
                         THEN GREATEST(h.NgayDangKy, DATEADD(DAY, -(ABS(CHECKSUM('bd', h.MaHV)) % (d.m * 30)), @Dau))
                         ELSE h.NgayDangKy END AS BatDau) s
JOIN   DANH_MUC_GOI dm ON dm.LoaiGoi = h.LoaiChinh AND dm.ThoiHanThang = d.m;

DECLARE @Vong INT = 1;
WHILE 1 = 1
BEGIN
    INSERT #Goi (MaHV, MaGoi, LoaiGoi, ThoiHan, NgayBatDau, NgayHetHan, Vong)
    SELECT g.MaHV, dm.MaGoi, g.LoaiGoi, d.m, s.BatDau, DATEADD(MONTH, d.m, s.BatDau), @Vong + 1
    FROM   #Goi g
    CROSS APPLY (SELECT CASE WHEN ABS(CHECKSUM('th', g.Id)) % 100 < 10 THEN 1
                             WHEN ABS(CHECKSUM('th', g.Id)) % 100 < 40 THEN 3
                             WHEN ABS(CHECKSUM('th', g.Id)) % 100 < 70 THEN 6 ELSE 12 END AS m) d
    CROSS APPLY (SELECT DATEADD(DAY, 1 + IIF(ABS(CHECKSUM('gap', g.Id)) % 100 < 20,
                                             ABS(CHECKSUM('gd', g.Id)) % 30, 0), g.NgayHetHan) AS BatDau) s
    JOIN   DANH_MUC_GOI dm ON dm.LoaiGoi = g.LoaiGoi AND dm.ThoiHanThang = d.m
    WHERE  g.Vong = @Vong
      AND  ABS(CHECKSUM('giahan', g.Id)) % 100 < 80
      AND  s.BatDau <= @Hom;
    IF @@ROWCOUNT = 0 BREAK;
    SET @Vong = @Vong + 1;
END

-- Gói PT: mua kèm trong thời hạn gói Gym/Yoga 6 hoặc 12 tháng, cùng chuyên môn (BR-PT-11),
-- nằm trọn trong gói nền; HLV phụ trách thuộc chi nhánh nhà, đúng chuyên môn (BR-PT-38).
CREATE TABLE #HLVChon (SoCN INT, ChuyenMon NVARCHAR(20), k INT, MaNV CHAR(6), SoLuong INT);
INSERT #HLVChon
SELECT x.SoCN, cm.ChuyenMon,
       ROW_NUMBER() OVER (PARTITION BY x.SoCN, cm.ChuyenMon ORDER BY x.MaNV) - 1, x.MaNV,
       COUNT(*) OVER (PARTITION BY x.SoCN, cm.ChuyenMon)
FROM   #NV x JOIN HLV_CHUYEN_MON cm ON cm.MaHLV = x.MaNV;

CREATE TABLE #PT (Id INT IDENTITY PRIMARY KEY, IdGoiNen INT, MaHV INT, MaGoi CHAR(4), ChuyenMon NVARCHAR(20),
                  TongSoBuoi INT, NgayBatDau DATE, NgayHetHan DATE, MaHLV CHAR(6));
INSERT #PT (IdGoiNen, MaHV, MaGoi, ChuyenMon, TongSoBuoi, NgayBatDau, NgayHetHan, MaHLV)
SELECT g.Id, g.MaHV, gp.MaGoi, g.LoaiGoi, gp.SoBuoiPT, s.BatDau, DATEADD(MONTH, dm.ThoiHanThang, s.BatDau), c.MaNV
FROM   #Goi g
JOIN   #HV h ON h.MaHV = g.MaHV
CROSS APPLY (SELECT DATEADD(DAY, ABS(CHECKSUM('ptbd', g.Id)) % 30, g.NgayBatDau) AS BatDau,
                    'G' + RIGHT('000' + CAST(IIF(g.LoaiGoi = N'Gym', 13, 17)
                          + ABS(CHECKSUM('ptg', g.Id)) % IIF(g.ThoiHan = 12, 4, 3) AS VARCHAR(3)), 3) AS MaGoi) s
JOIN   GOI_PT gp       ON gp.MaGoi = s.MaGoi
JOIN   DANH_MUC_GOI dm ON dm.MaGoi = s.MaGoi
JOIN   #HLVChon c      ON c.SoCN = h.SoCN AND c.ChuyenMon = g.LoaiGoi
                      AND c.k = ABS(CHECKSUM('hlv', g.Id)) % c.SoLuong
WHERE  g.LoaiGoi IN (N'Gym', N'Yoga') AND g.ThoiHan IN (6, 12)
  AND  ABS(CHECKSUM('muapt', g.Id)) % 100 < @TyLeMuaPT
  AND  s.BatDau <= @Hom;

/* =============================== 8. Hóa đơn =============================== */
-- #HD gom mọi hóa đơn: 'G' = gói nền, 'P' = gói PT, 'S' = bán sản phẩm. MaHD đánh theo thời gian lập.
CREATE TABLE #HD (Nguon CHAR(1), SrcId INT, MaHV INT NULL, SoCN INT, ThoiDiemLap DATETIME2(0),
                  TyLe DECIMAL(5, 4), PhuongThuc NVARCHAR(10), MaHD INT NULL,
                  PRIMARY KEY (Nguon, SrcId));

INSERT #HD (Nguon, SrcId, MaHV, SoCN, ThoiDiemLap, TyLe, PhuongThuc)
SELECT 'G', g.Id, g.MaHV, h.SoCN,
       LEAST(@Now, DATEADD(MINUTE, 360 + ABS(CHECKSUM('tg', g.Id)) % 900, CAST(g.NgayBatDau AS DATETIME2(0)))),
       h.TyLe,
       CASE WHEN ABS(CHECKSUM('pt', g.Id)) % 100 < 40 THEN N'Tiền mặt'
            WHEN ABS(CHECKSUM('pt', g.Id)) % 100 < 75 THEN N'VNPay' ELSE N'Thẻ' END
FROM   #Goi g JOIN #HV h ON h.MaHV = g.MaHV
UNION ALL
SELECT 'P', p.Id, p.MaHV, h.SoCN,
       LEAST(@Now, DATEADD(MINUTE, 360 + ABS(CHECKSUM('tgp', p.Id)) % 900, CAST(p.NgayBatDau AS DATETIME2(0)))),
       h.TyLe,
       CASE WHEN ABS(CHECKSUM('ptp', p.Id)) % 100 < 30 THEN N'Tiền mặt'
            WHEN ABS(CHECKSUM('ptp', p.Id)) % 100 < 70 THEN N'VNPay' ELSE N'Thẻ' END
FROM   #PT p JOIN #HV h ON h.MaHV = p.MaHV;

-- hóa đơn bán sản phẩm: bù cho đủ ~385.000 hóa đơn; 60% của hội viên, 40% khách vãng lai
DECLARE @SoHDSP INT = @HoaDonMucTieu - (SELECT COUNT(*) FROM #HD);
IF @SoHDSP < 100000 SET @SoHDSP = 100000;

INSERT #HD (Nguon, SrcId, MaHV, SoCN, ThoiDiemLap, TyLe, PhuongThuc)
SELECT 'S', s.value, v.MaHV, ISNULL(h.SoCN, 1 + ABS(CHECKSUM('cn', s.value)) % 12),
       LEAST(@Now, DATEADD(MINUTE, 360 + ABS(CHECKSUM('tgs', s.value)) % 900,
                           CAST(DATEADD(DAY, ABS(CHECKSUM('ng', s.value)) % 361, @Dau) AS DATETIME2(0)))),
       ISNULL(h.TyLe, 0),
       CASE WHEN ABS(CHECKSUM('pts', s.value)) % 100 < 50 THEN N'Tiền mặt'
            WHEN ABS(CHECKSUM('pts', s.value)) % 100 < 80 THEN N'VNPay' ELSE N'Thẻ' END
FROM   GENERATE_SERIES(1, @SoHDSP) s
CROSS APPLY (SELECT IIF(ABS(CHECKSUM('cohv', s.value)) % 100 < 60,
                        1 + ABS(CHECKSUM('hv', s.value)) % @HVBanDau, NULL) AS MaHV) v
LEFT JOIN #HV h ON h.MaHV = v.MaHV;

-- MaHD tăng dần theo thời điểm lập
WITH x AS (SELECT MaHD, ROW_NUMBER() OVER (ORDER BY ThoiDiemLap, Nguon, SrcId) AS rn FROM #HD)
UPDATE x SET MaHD = rn;

-- dòng chi tiết: hóa đơn gói 1 dòng; hóa đơn sản phẩm 1-2 dòng, sản phẩm khác nhau, số lượng 1-3
CREATE TABLE #CT (MaHD INT, STT INT, LoaiDong NVARCHAR(10), DonGia DECIMAL(12, 0), SoLuong INT,
                  MaGoi CHAR(4) NULL, MaSP CHAR(5) NULL, GiaTri DECIMAL(15, 0) NULL,
                  PRIMARY KEY (MaHD, STT));
INSERT #CT (MaHD, STT, LoaiDong, DonGia, SoLuong, MaGoi, MaSP)
SELECT hd.MaHD, 1, N'Gói', dm.GiaBanHienTai, 1, g.MaGoi, NULL
FROM   #HD hd JOIN #Goi g ON hd.Nguon = 'G' AND g.Id = hd.SrcId
JOIN   DANH_MUC_GOI dm ON dm.MaGoi = g.MaGoi
UNION ALL
SELECT hd.MaHD, 1, N'Gói', dm.GiaBanHienTai, 1, p.MaGoi, NULL
FROM   #HD hd JOIN #PT p ON hd.Nguon = 'P' AND p.Id = hd.SrcId
JOIN   DANH_MUC_GOI dm ON dm.MaGoi = p.MaGoi
UNION ALL
SELECT hd.MaHD, d.value, N'Sản phẩm', sp.GiaBanHienTai, 1 + ABS(CHECKSUM('sl', hd.MaHD, d.value)) % 3, NULL, sp.MaSP
FROM   #HD hd
CROSS APPLY GENERATE_SERIES(1, 1 + ABS(CHECKSUM('sodong', hd.MaHD)) % 2) d
JOIN   SAN_PHAM sp ON sp.MaSP = 'SP' + RIGHT('000' + CAST((ABS(CHECKSUM('sp', hd.MaHD)) + (d.value - 1) * 7) % 60 + 1 AS VARCHAR(3)), 3)
WHERE  hd.Nguon = 'S';

-- giá trị thực trả từng dòng (BR-BH-31), tổng hóa đơn = tổng các dòng (RB-VL-04)
UPDATE ct SET GiaTri = ROUND(ct.DonGia * ct.SoLuong * (1 - hd.TyLe), 0)
FROM   #CT ct JOIN #HD hd ON hd.MaHD = ct.MaHD;

INSERT INTO HOA_DON (MaHD, MaCN, MaNV, MaHV, ThoiDiemLap, TyLeGiamGia, TongTienThanhToan, PhuongThucThanhToan, MaGiaoDich)
SELECT hd.MaHD,
       'CN' + RIGHT('0' + CAST(hd.SoCN AS VARCHAR(2)), 2),
       'NV' + RIGHT('0000' + CAST((hd.SoCN - 1) * 25 + 12 + ABS(CHECKSUM('nv', hd.MaHD)) % 14 AS VARCHAR(4)), 4),  -- lễ tân/NV bán hàng của CN
       hd.MaHV, hd.ThoiDiemLap, hd.TyLe, t.Tong, hd.PhuongThuc,
       IIF(hd.PhuongThuc = N'Tiền mặt', NULL, 'GD' + RIGHT('0000000000' + CAST(hd.MaHD AS VARCHAR(10)), 10))
FROM   #HD hd
JOIN   (SELECT MaHD, SUM(GiaTri) AS Tong FROM #CT GROUP BY MaHD) t ON t.MaHD = hd.MaHD
ORDER BY hd.MaHD;

INSERT INTO CT_HOA_DON (MaHD, STT, DonGia, LoaiDong, GiaTriThucTra)
SELECT MaHD, STT, DonGia, LoaiDong, GiaTri FROM #CT ORDER BY MaHD, STT;

INSERT INTO GOI_DA_MUA (MaHD, STT, MaGoi, MaHV, LoaiGoi, NgayBatDau, NgayHetHan)
SELECT hd.MaHD, 1, g.MaGoi, g.MaHV, g.LoaiGoi, g.NgayBatDau, g.NgayHetHan
FROM   #HD hd JOIN #Goi g ON hd.Nguon = 'G' AND g.Id = hd.SrcId
UNION ALL
SELECT hd.MaHD, 1, p.MaGoi, p.MaHV, N'PT 1-1', p.NgayBatDau, p.NgayHetHan
FROM   #HD hd JOIN #PT p ON hd.Nguon = 'P' AND p.Id = hd.SrcId;

INSERT INTO GOI_PT_DA_MUA (MaHD, STT, TongSoBuoi, MaHLVPhuTrach)
SELECT hd.MaHD, 1, p.TongSoBuoi, p.MaHLV
FROM   #HD hd JOIN #PT p ON hd.Nguon = 'P' AND p.Id = hd.SrcId;

INSERT INTO DONG_BAN_SAN_PHAM (MaHD, STT, MaSP, SoLuong)
SELECT MaHD, STT, MaSP, SoLuong FROM #CT WHERE LoaiDong = N'Sản phẩm';

-- SEQUENCE tiếp tục sau mã lớn nhất
DECLARE @sql NVARCHAR(200) = N'ALTER SEQUENCE seq_MaHD RESTART WITH '
                           + CAST((SELECT MAX(MaHD) + 1 FROM HOA_DON) AS NVARCHAR(12));
EXEC (@sql);

/* =============================== 9. Lịch hẹn PT =============================== */
-- Mỗi gói PT chọn 2 ca cố định trong tuần của HLV; buổi tập rơi vào 2 ca đó, trong hạn gói,
-- tối đa TongSoBuoi buổi, lịch tương lai chỉ trong 14 ngày tới (BR-PT-17).
-- Trùng suất HLV hoặc trùng giờ hội viên thì bỏ (giữ đúng BR-PT-15, 16).
CREATE TABLE #Ca (MaHLV CHAR(6), k INT, GioBatDau TIME(0), Thu INT, PRIMARY KEY (MaHLV, k));
INSERT #Ca
SELECT MaHLV, ROW_NUMBER() OVER (PARTITION BY MaHLV ORDER BY Thu, GioBatDau) - 1, GioBatDau, Thu
FROM   CA_LAM_VIEC;

CREATE TABLE #Buoi (MaHD INT, MaHV INT, MaHLV CHAR(6), GioBatDau TIME(0), Thu INT, NgayTap DATE,
                    BatDau DATETIME2(0), ThuTuGoi INT, h INT);
INSERT #Buoi
SELECT x.MaHD, x.MaHV, x.MaHLV, x.GioBatDau, x.Thu, x.NgayTap,
       DATEADD(MINUTE, DATEDIFF(MINUTE, CAST('00:00' AS TIME(0)), x.GioBatDau), CAST(x.NgayTap AS DATETIME2(0))),
       x.PtId, ABS(CHECKSUM('b', x.MaHD, x.NgayTap))
FROM (
    SELECT hd.MaHD, p.MaHV, p.MaHLV, c.GioBatDau, c.Thu, n.NgayTap, p.Id AS PtId, p.TongSoBuoi, p.NgayHetHan,
           ROW_NUMBER() OVER (PARTITION BY p.Id ORDER BY n.NgayTap, c.GioBatDau) AS SoThuTu
    FROM   #PT p
    JOIN   #HD hd ON hd.Nguon = 'P' AND hd.SrcId = p.Id
    CROSS APPLY (VALUES (ABS(CHECKSUM('ca1', p.Id)) % 48),
                        ((ABS(CHECKSUM('ca1', p.Id)) % 48 + 1 + ABS(CHECKSUM('ca2', p.Id)) % 47) % 48)) ca(k)
    JOIN   #Ca c ON c.MaHLV = p.MaHLV AND c.k = ca.k
    CROSS APPLY GENERATE_SERIES(0, DATEDIFF(DAY, p.NgayBatDau, p.NgayHetHan) / 7) w
    CROSS APPLY (SELECT DATEADD(DAY, w.value * 7, p.NgayBatDau) AS DauTuan) dt
    CROSS APPLY (SELECT DATEADD(DAY, (c.Thu - (DATEDIFF(DAY, CAST('19000101' AS DATE), dt.DauTuan) % 7 + 2) + 7) % 7,
                                dt.DauTuan) AS NgayTap) n
) x
WHERE x.SoThuTu <= x.TongSoBuoi
  AND x.NgayTap <= x.NgayHetHan
  AND x.NgayTap <= DATEADD(DAY, 13, @Hom);

-- bỏ trùng suất HLV, rồi bỏ trùng giờ hội viên (giữ gói mua trước)
WITH d AS (SELECT ROW_NUMBER() OVER (PARTITION BY MaHLV, NgayTap, GioBatDau ORDER BY ThuTuGoi) AS rn FROM #Buoi)
DELETE FROM d WHERE rn > 1;
WITH d AS (SELECT ROW_NUMBER() OVER (PARTITION BY MaHV, NgayTap, GioBatDau ORDER BY ThuTuGoi) AS rn FROM #Buoi)
DELETE FROM d WHERE rn > 1;

-- trạng thái: ngày đã qua -> 82% hoàn thành, 5% vắng, 6% hội viên hủy, 5% HLV hủy, 2% hệ thống hủy;
-- hôm nay và tương lai -> Đã đặt
CREATE TABLE #LH (MaHD INT, MaHV INT, MaHLV CHAR(6), MaCN CHAR(4), GioBatDau TIME(0), Thu INT, NgayTap DATE,
                  BatDau DATETIME2(0), ThoiDiemDat DATETIME2(0), TrangThai NVARCHAR(20), BenHuy NVARCHAR(10), h INT);
INSERT #LH
SELECT b.MaHD, b.MaHV, b.MaHLV, ls.MaCN, b.GioBatDau, b.Thu, b.NgayTap, b.BatDau,
       DATEADD(MINUTE, -(lo.v + b.h % (20160 - lo.v + 1)), b.BatDau),
       CASE WHEN b.NgayTap >= @Hom THEN N'Đã đặt'
            WHEN b.h % 100 < 82 THEN N'Đã hoàn thành'
            WHEN b.h % 100 < 87 THEN N'Vắng mặt' ELSE N'Đã hủy' END,
       CASE WHEN b.NgayTap >= @Hom OR b.h % 100 < 87 THEN NULL
            WHEN b.h % 100 < 93 THEN N'Hội viên'
            WHEN b.h % 100 < 98 THEN N'HLV' ELSE N'Hệ thống' END,
       b.h
FROM   #Buoi b
JOIN   LICH_SU_CONG_TAC ls ON ls.MaNV = b.MaHLV AND b.NgayTap >= ls.NgayBatDau
                          AND (ls.NgayKetThuc IS NULL OR b.NgayTap <= ls.NgayKetThuc)   -- chi nhánh HLV tại ngày tập (VĐ5)
CROSS APPLY (SELECT GREATEST(2880, DATEDIFF(MINUTE, @Now, b.BatDau) + 1) AS v) lo;          -- đặt trước >= 2 ngày và trước bây giờ

INSERT INTO LICH_HEN_PT (MaHD, STT, MaHV, MaHLV, MaCN, GioBatDau, Thu, NgayTap, ThoiDiemDat, TrangThai,
                         ThoiDiemHuy, BenHuy, GiuChoHLV, DiemDanhGia, NhanXet, ThoiDiemDanhGia)
SELECT l.MaHD, 1, l.MaHV, l.MaHLV, l.MaCN, l.GioBatDau, l.Thu, l.NgayTap, l.ThoiDiemDat, l.TrangThai,
       CASE l.BenHuy WHEN N'Hội viên' THEN DATEADD(HOUR, -24, l.BatDau)
                     WHEN N'HLV'      THEN DATEADD(MINUTE, -(60 + l.h % 1800), l.BatDau)   -- có lần hủy muộn < 12 giờ
                     WHEN N'Hệ thống' THEN DATEADD(HOUR, -36, l.BatDau) END,
       l.BenHuy,
       IIF(l.BenHuy IN (N'Hội viên', N'Hệ thống'), 0, 1),
       dg.Diem, IIF(dg.Diem IS NULL, NULL, CHOOSE(dg.Diem, N'Chưa hài lòng', N'Cần cải thiện', N'Ổn', N'Tốt', N'Rất tốt')),
       dg.ThoiDiem
FROM   #LH l
CROSS APPLY (SELECT DATEADD(MINUTE, 90 + l.h % 2880, l.BatDau) AS t) td
CROSS APPLY (SELECT IIF(l.TrangThai = N'Đã hoàn thành' AND l.h % 10 < 6 AND td.t < @Now,
                        CAST(2 + l.h % 4 AS TINYINT), NULL) AS Diem,
                    IIF(l.TrangThai = N'Đã hoàn thành' AND l.h % 10 < 6 AND td.t < @Now, td.t, NULL) AS ThoiDiem) dg
ORDER BY l.BatDau;

/* =============================== 10. Lượt check-in =============================== */
-- (a) buổi PT Đã hoàn thành có lượt vào khớp (BR-PT-26): vào trước giờ tập tối đa 30 phút, ra sau giờ kết thúc
-- (b) lượt tập thường: mỗi ngày trong hạn gói nền, ~45% có lượt vào; 85% tại chi nhánh nhà;
--     giờ vào theo phân bổ, 17h-20h chiếm ~40% (VĐ1)
DECLARE @PhanBoGio TABLE (Tu INT, Den INT, Gio INT);
INSERT @PhanBoGio VALUES (0,3,5),(4,9,6),(10,17,7),(18,23,8),(24,27,9),(28,30,10),(31,33,11),(34,37,12),(38,40,13),
                         (41,43,14),(44,46,15),(47,51,16),(52,63,17),(64,75,18),(76,85,19),(86,91,20),(92,99,21);

INSERT INTO LUOT_CHECK_IN WITH (TABLOCK) (MaHV, MaCua, MaCN, ThoiGianVao, ThoiGianRa)
SELECT MaHV, MaCua, MaCN, Vao, IIF(Ra > @Now, NULL, Ra)
FROM (
    -- (a)
    SELECT l.MaHV, l.MaCN + LEFT(gp.ChuyenMonPT, 1) + '1' AS MaCua, l.MaCN,
           DATEADD(MINUTE, -(ABS(CHECKSUM('v', l.MaLichHen)) % 30), b.BatDau) AS Vao,
           DATEADD(MINUTE, 60 + ABS(CHECKSUM('r', l.MaLichHen)) % 45, b.BatDau) AS Ra
    FROM   LICH_HEN_PT l
    JOIN   GOI_DA_MUA g ON g.MaHD = l.MaHD AND g.STT = l.STT
    JOIN   GOI_PT gp    ON gp.MaGoi = g.MaGoi
    CROSS APPLY (SELECT DATEADD(MINUTE, DATEDIFF(MINUTE, CAST('00:00' AS TIME(0)), l.GioBatDau),
                                CAST(l.NgayTap AS DATETIME2(0))) AS BatDau) b
    WHERE  l.TrangThai = N'Đã hoàn thành'
    UNION ALL
    -- (b)
    SELECT g.MaHV, cn.MaCN + LEFT(g.LoaiGoi, 1) + IIF(g.LoaiGoi = N'Gym', CAST(1 + x.h2 / 7 % 2 AS CHAR(1)), '1'),
           cn.MaCN, v.Vao,
           LEAST(DATEADD(MINUTE, 45 + x.h2 / 13 % 105, v.Vao), DATEADD(HOUR, 22, CAST(x.Ngay AS DATETIME2(0))))
    FROM   #Goi g
    JOIN   #HV hv ON hv.MaHV = g.MaHV
    CROSS APPLY (SELECT GREATEST(g.NgayBatDau, @Dau) AS Tu, LEAST(g.NgayHetHan, @Hom) AS Den) k
    CROSS APPLY GENERATE_SERIES(0, DATEDIFF(DAY, k.Tu, k.Den), 1) d
    CROSS APPLY (SELECT DATEADD(DAY, d.value, k.Tu) AS Ngay,
                        ABS(CHECKSUM('ci', g.Id, d.value)) AS h,        -- lọc tỷ lệ + chọn chi nhánh
                        ABS(CHECKSUM('gio', g.Id, d.value)) AS h2) x    -- giờ, phút, thời lượng, cửa
    CROSS APPLY (SELECT IIF(x.h / 1000 % 100 < 85, hv.SoCN, 1 + x.h / 100000 % 12) AS SoCN0) c0
    CROSS APPLY (SELECT 'CN' + RIGHT('0' + CAST(IIF(g.LoaiGoi = N'Spa' AND c0.SoCN0 % 2 = 1, c0.SoCN0 + 1, c0.SoCN0)
                                         AS VARCHAR(2)), 2) AS MaCN) cn
    JOIN   @PhanBoGio pg ON x.h2 % 100 BETWEEN pg.Tu AND pg.Den
    CROSS APPLY (SELECT DATEADD(MINUTE, pg.Gio * 60 + x.h2 / 100 % 60, CAST(x.Ngay AS DATETIME2(0))) AS Vao) v
    WHERE  k.Tu <= k.Den
      AND  x.h % 1000 < @TyLeCheckIn
) t
WHERE Vao <= @Now
ORDER BY Vao;

/* =============================== 11. Cột tổng hợp và bảng tổng hợp =============================== */
-- Điểm, chi tiêu 12 tháng, hạng của hội viên (giống job đối soát đầu ngày, VĐ4)
UPDATE hv
SET    DiemLoyaltyHienCo  = ISNULL(t.Diem, 0),
       TongChiTieu12Thang = ISNULL(t.Tong12, 0),
       TenHang            = hg.TenHang
FROM   HOI_VIEN hv
LEFT JOIN (SELECT MaHV,
                  SUM(FLOOR(TongTienThanhToan / 100000)) AS Diem,
                  SUM(IIF(ThoiDiemLap >= DATEADD(MONTH, -12, @Now), TongTienThanhToan, 0)) AS Tong12
           FROM   HOA_DON WHERE MaHV IS NOT NULL GROUP BY MaHV) t ON t.MaHV = hv.MaHV
CROSS APPLY (SELECT TOP (1) TenHang FROM HANG
             WHERE NguongChiTieuToiThieu <= ISNULL(t.Tong12, 0)
             ORDER BY NguongChiTieuToiThieu DESC) hg;

-- THONG_KE_DOANH_THU_THANG (RB-VL-05)
INSERT INTO THONG_KE_DOANH_THU_THANG (MaCN, Nam, Thang, SoHoaDon, TongDoanhThu, DoanhThuGoi, DoanhThuSanPham, LanCapNhatCuoi)
SELECT hd.MaCN, YEAR(hd.ThoiDiemLap), MONTH(hd.ThoiDiemLap),
       COUNT(DISTINCT hd.MaHD),
       SUM(ct.GiaTriThucTra),
       SUM(IIF(ct.LoaiDong = N'Gói', ct.GiaTriThucTra, 0)),
       SUM(IIF(ct.LoaiDong = N'Sản phẩm', ct.GiaTriThucTra, 0)),
       @Now
FROM   HOA_DON hd JOIN CT_HOA_DON ct ON ct.MaHD = hd.MaHD
GROUP BY hd.MaCN, YEAR(hd.ThoiDiemLap), MONTH(hd.ThoiDiemLap);

-- THONG_KE_LAP_DAY_GIO cho các ngày đã qua: mỗi lượt được tính vào mọi giờ nó có mặt
INSERT INTO THONG_KE_LAP_DAY_GIO (MaCN, Ngay, Gio, SoLuotCheckIn, SoHoiVienCoMat, LanCapNhatCuoi)
SELECT ci.MaCN, CAST(ci.ThoiGianVao AS DATE), g.value,
       SUM(IIF(g.value = DATEPART(HOUR, ci.ThoiGianVao), 1, 0)),
       COUNT(DISTINCT ci.MaHV),
       @Now
FROM   LUOT_CHECK_IN ci
CROSS APPLY GENERATE_SERIES(DATEPART(HOUR, ci.ThoiGianVao),
                            DATEPART(HOUR, DATEADD(SECOND, -1, ISNULL(ci.ThoiGianRa, ci.ThoiGianVao))), 1) g
WHERE  ci.ThoiGianVao < @Hom
  AND  g.value BETWEEN 5 AND 21
GROUP BY ci.MaCN, CAST(ci.ThoiGianVao AS DATE), g.value;

/* =============================== Kết thúc =============================== */
DROP TABLE #NV, #HV, #Goi, #HLVChon, #PT, #HD, #CT, #Ca, #Buoi, #LH;

SELECT DATEDIFF(SECOND, @BatDauChay, SYSDATETIME()) AS ThoiGianSinh_Giay;
PRINT N'Đã sinh xong dữ liệu. Chạy tiếp 05_seed/kiem_tra_seed.sql để kiểm tra.';
