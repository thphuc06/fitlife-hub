/* =====================================================================
   06_procedures.sql  –  Stored procedure cho 8 kịch bản (KB-01..KB-08)
   Người phụ trách: Phúc. Truy vấn lấy nguyên từ phần kịch bản của Tú (tab Tú - fix, Q1.1..Q8.3); các điều kiện kiểm tra
   nằm sẵn trong WHERE của câu ghi nên không có thủ tục kiểm tra riêng.
   Quy ước:
     - Thủ tục ghi trả RETURN 0 = thành công, 1 = không thỏa điều kiện (không ghi gì).
     - Lỗi nghiệp vụ nghiêm trọng (sai nhân viên, thiếu tồn kho...) dùng THROW 5xxxx.
     - Bản "gốc RDM GĐ1" (Q1.2, Q3.5, Q4.2, Q5.1A, Q5.2A, Q6.1A, Q6.2A) chỉ dùng để đo
       đối chứng trong 09_measure.sql, không làm thủ tục.
   Chạy sau 01_create, 05_seed (có thể chạy trước hay sau 02/03/07 đều được).
   ===================================================================== */
USE FitLifeHub;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

/* Giỏ hàng truyền vào khi báo giá, thanh toán (Q3.1, Q3.2) */
IF TYPE_ID(N'GioHang') IS NULL
    CREATE TYPE GioHang AS TABLE (
        STT      TINYINT      NOT NULL PRIMARY KEY,
        LoaiDong NVARCHAR(10) NOT NULL,          -- N'Gói' | N'Sản phẩm'
        MaGoi    CHAR(4)      NULL,
        MaSP     CHAR(5)      NULL,
        SoLuong  INT          NOT NULL DEFAULT 1,
        MaHLV    CHAR(6)      NULL);             -- HLV phụ trách nếu là gói PT
GO

/* =============================== KB-01 =============================== */
-- Q1.1 Check-in tại cửa: RETURN 0 = mở cửa, 1 = từ chối
CREATE OR ALTER PROCEDURE usp_CheckIn @MaHV Member_IDs, @MaCua Gate_IDs
AS
SET NOCOUNT ON;
DECLARE @Now DATETIME2(0) = SYSDATETIME(), @Hom DATE = CAST(SYSDATETIME() AS DATE);
INSERT INTO LUOT_CHECK_IN (MaHV, MaCua, MaCN, ThoiGianVao)
SELECT @MaHV, c.MaCua, c.MaCN, @Now
FROM   CUA_KIEM_SOAT c
JOIN   CHI_NHANH cn ON cn.MaCN = c.MaCN
WHERE  c.MaCua = @MaCua
  AND  c.TrangThaiHoatDong = N'Hoạt động'
  AND  cn.TrangThai = N'Hoạt động'
  AND  EXISTS (SELECT 1 FROM GOI_DA_MUA g
               WHERE g.MaHV = @MaHV AND g.LoaiGoi = c.Khu
                 AND @Hom BETWEEN g.NgayBatDau AND g.NgayHetHan);
RETURN IIF(@@ROWCOUNT = 1, 0, 1);
GO

-- Q1.3 Check-out
CREATE OR ALTER PROCEDURE usp_CheckOut @MaHV Member_IDs
AS
SET NOCOUNT ON;
DECLARE @Now DATETIME2(0) = SYSDATETIME();
WITH LuotMo AS (
    SELECT TOP (1) ThoiGianRa
    FROM   LUOT_CHECK_IN
    WHERE  MaHV = @MaHV AND ThoiGianRa IS NULL AND ThoiGianVao < @Now
    ORDER BY ThoiGianVao DESC)
UPDATE LuotMo SET ThoiGianRa = @Now;
RETURN IIF(@@ROWCOUNT = 1, 0, 1);
GO

/* =============================== KB-02 =============================== */
-- Q2.1 Xem suất trống của HLV phụ trách trong 14 ngày tới
CREATE OR ALTER PROCEDURE usp_XemSuatTrong @MaHD Invoice_Numbers, @STT Line_Numbers
AS
SET NOCOUNT ON;
DECLARE @Now DATETIME2(0) = SYSDATETIME(), @Hom DATE = CAST(SYSDATETIME() AS DATE);
SELECT d.NgayTap, k.GioBatDau, k.GioKetThuc, ls.MaCN
FROM   GOI_PT_DA_MUA p
JOIN   GOI_DA_MUA g ON g.MaHD = p.MaHD AND g.STT = p.STT
CROSS APPLY (SELECT DATEADD(DAY, n, @Hom) AS NgayTap
             FROM (VALUES (0),(1),(2),(3),(4),(5),(6),(7),
                          (8),(9),(10),(11),(12),(13),(14)) v(n)) d
JOIN   CA_LAM_VIEC c ON c.MaHLV = p.MaHLVPhuTrach
                    AND c.TrangThai = N'Đang nhận lịch'
                    AND c.Thu = DATEDIFF(DAY, '19000101', d.NgayTap) % 7 + 2
JOIN   KHUNG_GIO k ON k.GioBatDau = c.GioBatDau
JOIN   LICH_SU_CONG_TAC ls ON ls.MaNV = c.MaHLV
                          AND d.NgayTap >= ls.NgayBatDau
                          AND (ls.NgayKetThuc IS NULL OR d.NgayTap <= ls.NgayKetThuc)
JOIN   CHI_NHANH cn ON cn.MaCN = ls.MaCN AND cn.TrangThai = N'Hoạt động'
                   AND k.GioBatDau >= cn.GioMoCua AND k.GioKetThuc <= cn.GioDongCua
WHERE  p.MaHD = @MaHD AND p.STT = @STT
  AND  d.NgayTap BETWEEN g.NgayBatDau AND g.NgayHetHan
  AND  DATEADD(MINUTE, DATEDIFF(MINUTE, '00:00', k.GioBatDau), CAST(d.NgayTap AS DATETIME2(0)))
         BETWEEN DATEADD(HOUR, 2, @Now) AND DATEADD(DAY, 14, @Now)
  AND  NOT EXISTS (SELECT 1 FROM LICH_HEN_PT l
                   WHERE l.MaHLV = c.MaHLV AND l.NgayTap = d.NgayTap
                     AND l.GioBatDau = k.GioBatDau AND l.GiuChoHLV = 1)
  AND  NOT EXISTS (SELECT 1 FROM LICH_HEN_PT l
                   WHERE l.MaHV = g.MaHV AND l.NgayTap = d.NgayTap
                     AND l.GioBatDau = k.GioBatDau AND l.TrangThai <> N'Đã hủy')
ORDER BY d.NgayTap, k.GioBatDau;
GO

-- Q2.2 Đặt một suất PT. Khóa ứng dụng theo suất (HLV, ngày, giờ) để hai người
-- đặt cùng lúc không cùng giữ một suất (VĐ2). @MaLichHen = NULL nếu không đặt được.
CREATE OR ALTER PROCEDURE usp_DatLichPT
    @MaHD Invoice_Numbers, @STT Line_Numbers, @MaHV Member_IDs,
    @NgayTap DATE, @GioBatDau TIME(0), @MaLichHen Auto_Numbers = NULL OUTPUT
AS
SET NOCOUNT, XACT_ABORT ON;
DECLARE @Now DATETIME2(0) = SYSDATETIME(),
        @Thu TINYINT = DATEDIFF(DAY, '19000101', @NgayTap) % 7 + 2,
        @BatDau DATETIME2(0) = DATEADD(MINUTE, DATEDIFF(MINUTE, '00:00', @GioBatDau), CAST(@NgayTap AS DATETIME2(0))),
        @MaHLV CHAR(6), @Khoa NVARCHAR(100), @KetQuaKhoa INT;
SET @MaLichHen = NULL;
BEGIN TRAN;
    SELECT @MaHLV = MaHLVPhuTrach FROM GOI_PT_DA_MUA WITH (UPDLOCK)
    WHERE  MaHD = @MaHD AND STT = @STT;
    SET @Khoa = CONCAT(N'PT_', @MaHLV, N'_', CONVERT(CHAR(8), @NgayTap, 112), N'_', CONVERT(CHAR(5), @GioBatDau, 108));
    EXEC @KetQuaKhoa = sp_getapplock @Resource = @Khoa, @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 5000;
    IF @KetQuaKhoa < 0                -- chờ quá 5 giây vẫn chưa lấy được khóa suất: không đặt, báo bận
    BEGIN
        COMMIT;                       -- chưa ghi gì; COMMIT (không ROLLBACK) để không hủy giao dịch của usp_DoiLichPT khi được gọi lồng
        RETURN 1;
    END

    INSERT INTO LICH_HEN_PT (MaHD, STT, MaHV, MaHLV, MaCN, GioBatDau, Thu, NgayTap,
                             ThoiDiemDat, TrangThai, GiuChoHLV)
    SELECT p.MaHD, p.STT, g.MaHV, p.MaHLVPhuTrach, ls.MaCN, @GioBatDau, @Thu, @NgayTap,
           @Now, N'Đã đặt', 1
    FROM   GOI_PT_DA_MUA p WITH (UPDLOCK)
    JOIN   GOI_DA_MUA g ON g.MaHD = p.MaHD AND g.STT = p.STT
    JOIN   GOI_PT gp    ON gp.MaGoi = g.MaGoi
    JOIN   CA_LAM_VIEC c ON c.MaHLV = p.MaHLVPhuTrach AND c.GioBatDau = @GioBatDau
                        AND c.Thu = @Thu AND c.TrangThai = N'Đang nhận lịch'
    JOIN   KHUNG_GIO k ON k.GioBatDau = c.GioBatDau
    JOIN   LICH_SU_CONG_TAC ls ON ls.MaNV = c.MaHLV AND @NgayTap >= ls.NgayBatDau
                              AND (ls.NgayKetThuc IS NULL OR @NgayTap <= ls.NgayKetThuc)
    JOIN   CHI_NHANH cn ON cn.MaCN = ls.MaCN AND cn.TrangThai = N'Hoạt động'
                       AND k.GioBatDau >= cn.GioMoCua AND k.GioKetThuc <= cn.GioDongCua
    WHERE  p.MaHD = @MaHD AND p.STT = @STT AND g.MaHV = @MaHV
      AND  @NgayTap BETWEEN g.NgayBatDau AND g.NgayHetHan
      AND  EXISTS (SELECT 1 FROM GOI_DA_MUA g2
                   WHERE g2.MaHV = g.MaHV AND g2.LoaiGoi = gp.ChuyenMonPT
                     AND @NgayTap BETWEEN g2.NgayBatDau AND g2.NgayHetHan)
      AND  (SELECT COUNT(*) FROM LICH_HEN_PT x
            WHERE x.MaHD = p.MaHD AND x.STT = p.STT
              AND x.TrangThai <> N'Đã hủy') < p.TongSoBuoi
      AND  @BatDau BETWEEN DATEADD(HOUR, 2, @Now) AND DATEADD(DAY, 14, @Now)
      AND  NOT EXISTS (SELECT 1 FROM LICH_HEN_PT l
                       WHERE l.MaHLV = p.MaHLVPhuTrach AND l.NgayTap = @NgayTap
                         AND l.GioBatDau = @GioBatDau AND l.GiuChoHLV = 1)
      AND  NOT EXISTS (SELECT 1 FROM LICH_HEN_PT l
                       WHERE l.MaHV = g.MaHV AND l.NgayTap = @NgayTap
                         AND l.GioBatDau = @GioBatDau AND l.TrangThai <> N'Đã hủy');
    IF @@ROWCOUNT = 1 SET @MaLichHen = SCOPE_IDENTITY();
COMMIT;
RETURN IIF(@MaLichHen IS NULL, 1, 0);
GO

-- Q2.3 Hủy lịch PT (@BenHuy: N'Hội viên' | N'HLV' | N'Hệ thống')
CREATE OR ALTER PROCEDURE usp_HuyLichPT @MaLichHen Auto_Numbers, @BenHuy Short_Labels
AS
SET NOCOUNT ON;
DECLARE @Now DATETIME2(0) = SYSDATETIME();
UPDATE l
SET    TrangThai   = N'Đã hủy',
       ThoiDiemHuy = @Now,
       BenHuy      = @BenHuy,
       GiuChoHLV   = CASE WHEN @BenHuy = N'HLV' THEN 1 ELSE 0 END
FROM   LICH_HEN_PT l
CROSS APPLY (SELECT DATEADD(MINUTE, DATEDIFF(MINUTE, '00:00', l.GioBatDau), CAST(l.NgayTap AS DATETIME2(0))) AS BatDau) s
WHERE  l.MaLichHen = @MaLichHen AND l.TrangThai = N'Đã đặt'
  AND  (   (@BenHuy = N'Hội viên' AND @Now <= DATEADD(HOUR, -12, s.BatDau))
        OR (@BenHuy = N'HLV'      AND @Now <  s.BatDau)
        OR  @BenHuy = N'Hệ thống');
RETURN IIF(@@ROWCOUNT = 1, 0, 1);
GO

-- Q2.4 Đổi lịch PT: hủy lịch cũ rồi đặt suất mới trong cùng giao dịch (BR-PT-36)
CREATE OR ALTER PROCEDURE usp_DoiLichPT
    @MaLichCu Auto_Numbers, @NgayTapMoi DATE, @GioMoi TIME(0), @MaLichMoi Auto_Numbers = NULL OUTPUT
AS
SET NOCOUNT, XACT_ABORT ON;
DECLARE @MaHD INT, @STT TINYINT, @MaHV INT, @rc INT;
SELECT @MaHD = MaHD, @STT = STT, @MaHV = MaHV FROM LICH_HEN_PT WHERE MaLichHen = @MaLichCu;
SET @MaLichMoi = NULL;
BEGIN TRAN;
    EXEC @rc = usp_HuyLichPT @MaLichCu, N'Hội viên';
    IF @rc = 0
        EXEC usp_DatLichPT @MaHD, @STT, @MaHV, @NgayTapMoi, @GioMoi, @MaLichMoi OUTPUT;
    IF @MaLichMoi IS NULL
    BEGIN
        ROLLBACK;                -- suất mới không hợp lệ: giữ nguyên lịch cũ
        RETURN 1;
    END
COMMIT;
RETURN 0;
GO

-- Q2.5 HLV xem lịch dạy trong ngày
CREATE OR ALTER PROCEDURE usp_LichDayHLV @MaHLV Employee_IDs, @Ngay DATE
AS
SET NOCOUNT ON;
SELECT l.MaLichHen, l.NgayTap, l.GioBatDau, k.GioKetThuc,
       l.MaCN, l.MaHV, hv.HoTen, l.TrangThai
FROM   LICH_HEN_PT l
JOIN   KHUNG_GIO k ON k.GioBatDau = l.GioBatDau
JOIN   HOI_VIEN hv ON hv.MaHV = l.MaHV
WHERE  l.MaHLV = @MaHLV AND l.NgayTap = @Ngay AND l.GiuChoHLV = 1 AND l.TrangThai <> N'Đã hủy'
ORDER BY l.GioBatDau;
GO

-- Q2.6 HLV ghi Đã hoàn thành hoặc Vắng mặt
CREATE OR ALTER PROCEDURE usp_GhiKetQuaBuoiPT
    @MaLichHen Auto_Numbers, @MaHLV Employee_IDs, @TrangThaiMoi Category_Labels
AS
SET NOCOUNT ON;
DECLARE @Now DATETIME2(0) = SYSDATETIME();
UPDATE l
SET    TrangThai = @TrangThaiMoi
FROM   LICH_HEN_PT l
JOIN   KHUNG_GIO k ON k.GioBatDau = l.GioBatDau
CROSS APPLY (SELECT DATEADD(MINUTE, DATEDIFF(MINUTE, '00:00', k.GioBatDau), CAST(l.NgayTap AS DATETIME2(0)))  AS BatDau,
                    DATEADD(MINUTE, DATEDIFF(MINUTE, '00:00', k.GioKetThuc), CAST(l.NgayTap AS DATETIME2(0))) AS KetThuc) s
WHERE  l.MaLichHen = @MaLichHen AND l.MaHLV = @MaHLV AND l.TrangThai = N'Đã đặt'
  AND  (   (@TrangThaiMoi = N'Đã hoàn thành' AND @Now >= s.BatDau
            AND EXISTS (SELECT 1 FROM LUOT_CHECK_IN ci
                        WHERE ci.MaHV = l.MaHV AND ci.MaCN = l.MaCN
                          AND ci.ThoiGianVao >= CAST(l.NgayTap AS DATETIME2(0))
                          AND ci.ThoiGianVao <= DATEADD(MINUTE, 15, s.BatDau)
                          AND (ci.ThoiGianRa IS NULL OR ci.ThoiGianRa >= s.KetThuc)))
        OR (@TrangThaiMoi = N'Vắng mặt' AND @Now >= DATEADD(MINUTE, 15, s.BatDau)));
RETURN IIF(@@ROWCOUNT = 1, 0, 1);
GO

-- Q2.7 Hội viên đánh giá buổi Đã hoàn thành
CREATE OR ALTER PROCEDURE usp_DanhGiaBuoiPT
    @MaLichHen Auto_Numbers, @MaHV Member_IDs, @Diem Small_Numbers, @NhanXet Comments = NULL
AS
SET NOCOUNT ON;
DECLARE @Now DATETIME2(0) = SYSDATETIME(), @Hom DATE = CAST(SYSDATETIME() AS DATE);
UPDATE LICH_HEN_PT
SET    DiemDanhGia = @Diem, NhanXet = @NhanXet, ThoiDiemDanhGia = @Now
WHERE  MaLichHen = @MaLichHen AND MaHV = @MaHV
  AND  TrangThai = N'Đã hoàn thành' AND DiemDanhGia IS NULL
  AND  NgayTap BETWEEN DATEADD(DAY, -7, @Hom) AND @Hom;
RETURN IIF(@@ROWCOUNT = 1, 0, 1);
GO

-- Q2.8 Job 23:59 chốt các lịch còn Đã đặt của ngày
CREATE OR ALTER PROCEDURE usp_ChotLichPTCuoiNgay @Ngay DATE
AS
SET NOCOUNT ON;
UPDATE l
SET    TrangThai = CASE WHEN EXISTS (SELECT 1 FROM LUOT_CHECK_IN ci
                                     WHERE ci.MaHV = l.MaHV AND ci.MaCN = l.MaCN
                                       AND ci.ThoiGianVao >= CAST(l.NgayTap AS DATETIME2(0))
                                       AND ci.ThoiGianVao <= DATEADD(MINUTE, 15, s.BatDau)
                                       AND (ci.ThoiGianRa IS NULL OR ci.ThoiGianRa >= s.KetThuc))
                        THEN N'Đã hoàn thành' ELSE N'Vắng mặt' END
FROM   LICH_HEN_PT l
JOIN   KHUNG_GIO k ON k.GioBatDau = l.GioBatDau
CROSS APPLY (SELECT DATEADD(MINUTE, DATEDIFF(MINUTE, '00:00', k.GioBatDau), CAST(l.NgayTap AS DATETIME2(0)))  AS BatDau,
                    DATEADD(MINUTE, DATEDIFF(MINUTE, '00:00', k.GioKetThuc), CAST(l.NgayTap AS DATETIME2(0))) AS KetThuc) s
WHERE  l.NgayTap = @Ngay AND l.TrangThai = N'Đã đặt';
GO

/* =============================== KB-03 =============================== */
-- Q3.1 Kiểm tra nhân viên, tồn kho và báo giá giỏ hàng
CREATE OR ALTER PROCEDURE usp_BaoGiaGioHang
    @MaCN Branch_IDs, @MaNV Employee_IDs, @MaHV Member_IDs = NULL, @Gio GioHang READONLY
AS
SET NOCOUNT ON;
DECLARE @Hom DATE = CAST(SYSDATETIME() AS DATE);
-- (a) nhân viên được lập hóa đơn tại chi nhánh hôm nay
SELECT CAST(IIF(EXISTS (
       SELECT 1
       FROM   NHAN_VIEN nv
       JOIN   LICH_SU_CONG_TAC ls ON ls.MaNV = nv.MaNV AND ls.MaCN = @MaCN
       WHERE  nv.MaNV = @MaNV AND nv.ChucVu IN (N'Lễ tân', N'Nhân viên bán hàng')
         AND  @Hom >= ls.NgayBatDau AND (ls.NgayKetThuc IS NULL OR @Hom <= ls.NgayKetThuc)), 1, 0) AS BIT) AS NhanVienHopLe;
-- (b) đơn giá và tồn kho từng dòng
SELECT g.STT, g.LoaiDong, g.SoLuong,
       COALESCE(dm.GiaBanHienTai, sp.GiaBanHienTai) AS DonGia, tk.SoLuongTon
FROM   @Gio g
LEFT JOIN DANH_MUC_GOI dm ON dm.MaGoi = g.MaGoi
LEFT JOIN SAN_PHAM sp     ON sp.MaSP = g.MaSP
LEFT JOIN TON_KHO tk      ON tk.MaCN = @MaCN AND tk.MaSP = g.MaSP;
-- (c) tỷ lệ giảm giá theo hạng
SELECT ISNULL((SELECT hg.TyLeGiamGia FROM HOI_VIEN hv JOIN HANG hg ON hg.TenHang = hv.TenHang
               WHERE hv.MaHV = @MaHV), 0) AS TyLeGiamGia;
GO

-- Q3.2 Thanh toán và ghi nhận hóa đơn (VĐ4) – một giao dịch
CREATE OR ALTER PROCEDURE usp_ThanhToan
    @MaCN Branch_IDs, @MaNV Employee_IDs, @MaHV Member_IDs = NULL,
    @PhuongThuc Short_Labels, @MaGiaoDich Transaction_IDs = NULL,
    @Gio GioHang READONLY, @MaHD Invoice_Numbers = NULL OUTPUT
AS
SET NOCOUNT, XACT_ABORT ON;
DECLARE @Now DATETIME2(0) = SYSDATETIME(), @Hom DATE = CAST(SYSDATETIME() AS DATE),
        @TyLe DECIMAL(5, 4), @TongTT DECIMAL(15, 0);

-- kiểm tra trước (Q3.1)
IF NOT EXISTS (SELECT 1 FROM NHAN_VIEN nv
               JOIN LICH_SU_CONG_TAC ls ON ls.MaNV = nv.MaNV AND ls.MaCN = @MaCN
               WHERE nv.MaNV = @MaNV AND nv.ChucVu IN (N'Lễ tân', N'Nhân viên bán hàng')
                 AND @Hom >= ls.NgayBatDau AND (ls.NgayKetThuc IS NULL OR @Hom <= ls.NgayKetThuc))
    THROW 50001, N'Nhân viên không được lập hóa đơn tại chi nhánh này hôm nay.', 1;
IF @MaHV IS NULL AND EXISTS (SELECT 1 FROM @Gio WHERE LoaiDong = N'Gói')
    THROW 50002, N'Khách vãng lai không được mua gói.', 1;

SET @TyLe = ISNULL((SELECT hg.TyLeGiamGia FROM HOI_VIEN hv JOIN HANG hg ON hg.TenHang = hv.TenHang
                    WHERE hv.MaHV = @MaHV), 0);

-- tính giá từng dòng; GiaTriThucTra làm tròn từng dòng, dòng STT cuối nhận phần chênh (BR-BH-31)
DECLARE @Dong TABLE (STT TINYINT PRIMARY KEY, LoaiDong NVARCHAR(10), MaGoi CHAR(4), MaSP CHAR(5),
                     SoLuong INT, MaHLV CHAR(6), DonGia DECIMAL(12, 0), GiaTri DECIMAL(15, 0));
INSERT @Dong (STT, LoaiDong, MaGoi, MaSP, SoLuong, MaHLV, DonGia)
SELECT g.STT, g.LoaiDong, g.MaGoi, g.MaSP, IIF(g.LoaiDong = N'Gói', 1, g.SoLuong), g.MaHLV,  -- mỗi dòng gói là đúng 1 gói (BR-BH-12)
       COALESCE(dm.GiaBanHienTai, sp.GiaBanHienTai)
FROM   @Gio g
LEFT JOIN DANH_MUC_GOI dm ON dm.MaGoi = g.MaGoi
LEFT JOIN SAN_PHAM sp     ON sp.MaSP = g.MaSP;

SET @TongTT = ROUND((SELECT SUM(DonGia * SoLuong) FROM @Dong) * (1 - @TyLe), 0);
UPDATE @Dong SET GiaTri = ROUND(DonGia * SoLuong * (1 - @TyLe), 0);
UPDATE @Dong SET GiaTri = GiaTri + (@TongTT - (SELECT SUM(GiaTri) FROM @Dong))
WHERE  STT = (SELECT MAX(STT) FROM @Dong);

BEGIN TRAN;
    -- 1. trừ tồn kho, chỉ trừ khi đủ hàng (BR-CN-25)
    UPDATE tk SET SoLuongTon = tk.SoLuongTon - d.SoLuong
    FROM   TON_KHO tk
    JOIN   (SELECT MaSP, SUM(SoLuong) AS SoLuong FROM @Dong
            WHERE LoaiDong = N'Sản phẩm' GROUP BY MaSP) d ON d.MaSP = tk.MaSP
    WHERE  tk.MaCN = @MaCN AND tk.SoLuongTon >= d.SoLuong;
    IF @@ROWCOUNT <> (SELECT COUNT(DISTINCT MaSP) FROM @Dong WHERE LoaiDong = N'Sản phẩm')
        THROW 50003, N'Không đủ tồn kho tại chi nhánh.', 1;

    -- 2. hóa đơn và chi tiết
    SET @MaHD = NEXT VALUE FOR seq_MaHD;
    INSERT INTO HOA_DON (MaHD, MaCN, MaNV, MaHV, ThoiDiemLap, TyLeGiamGia,
                         TongTienThanhToan, PhuongThucThanhToan, MaGiaoDich)
    VALUES (@MaHD, @MaCN, @MaNV, @MaHV, @Now, @TyLe, @TongTT, @PhuongThuc, @MaGiaoDich);
    INSERT INTO CT_HOA_DON (MaHD, STT, DonGia, LoaiDong, GiaTriThucTra)
    SELECT @MaHD, STT, DonGia, LoaiDong, GiaTri FROM @Dong;

    -- 3. gói đã mua kèm MaHV, LoaiGoi (RB-VL-01); gói không phải PT nối tiếp gói cùng loại còn hạn
    INSERT INTO GOI_DA_MUA (MaHD, STT, MaGoi, MaHV, LoaiGoi, NgayBatDau, NgayHetHan)
    SELECT @MaHD, d.STT, d.MaGoi, @MaHV, dm.LoaiGoi, b.NgayBatDau,
           DATEADD(MONTH, dm.ThoiHanThang, b.NgayBatDau)
    FROM   @Dong d
    JOIN   DANH_MUC_GOI dm ON dm.MaGoi = d.MaGoi
    CROSS APPLY (SELECT CASE WHEN dm.LoaiGoi = N'PT 1-1' THEN @Hom
                             ELSE ISNULL((SELECT DATEADD(DAY, 1, MAX(g.NgayHetHan))
                                          FROM GOI_DA_MUA g
                                          WHERE g.MaHV = @MaHV AND g.LoaiGoi = dm.LoaiGoi
                                            AND g.NgayHetHan >= @Hom), @Hom)
                        END AS NgayBatDau) b
    WHERE  d.LoaiDong = N'Gói';
    INSERT INTO GOI_PT_DA_MUA (MaHD, STT, TongSoBuoi, MaHLVPhuTrach)
    SELECT @MaHD, d.STT, gp.SoBuoiPT, d.MaHLV
    FROM   @Dong d JOIN GOI_PT gp ON gp.MaGoi = d.MaGoi;
    INSERT INTO DONG_BAN_SAN_PHAM (MaHD, STT, MaSP, SoLuong)
    SELECT @MaHD, STT, MaSP, SoLuong FROM @Dong WHERE LoaiDong = N'Sản phẩm';

    -- 4. cộng điểm, chi tiêu và đổi hạng ngay (VĐ4)
    IF @MaHV IS NOT NULL
        UPDATE hv
        SET    DiemLoyaltyHienCo  = hv.DiemLoyaltyHienCo + FLOOR(@TongTT / 100000),
               TongChiTieu12Thang = hv.TongChiTieu12Thang + @TongTT,
               TenHang = (SELECT TOP (1) TenHang FROM HANG
                          WHERE NguongChiTieuToiThieu <= hv.TongChiTieu12Thang + @TongTT
                          ORDER BY NguongChiTieuToiThieu DESC)
        FROM   HOI_VIEN hv
        WHERE  hv.MaHV = @MaHV;

    -- 5. cộng dồn bảng tổng hợp doanh thu tháng (VĐ3)
    MERGE THONG_KE_DOANH_THU_THANG AS t
    USING (SELECT @MaCN AS MaCN, YEAR(@Now) AS Nam, MONTH(@Now) AS Thang,
                  SUM(GiaTri) AS Tong,
                  SUM(IIF(LoaiDong = N'Gói', GiaTri, 0)) AS Goi,
                  SUM(IIF(LoaiDong = N'Sản phẩm', GiaTri, 0)) AS SP
           FROM @Dong) s
    ON t.MaCN = s.MaCN AND t.Nam = s.Nam AND t.Thang = s.Thang
    WHEN MATCHED THEN UPDATE SET SoHoaDon = t.SoHoaDon + 1, TongDoanhThu = t.TongDoanhThu + s.Tong,
                                 DoanhThuGoi = t.DoanhThuGoi + s.Goi,
                                 DoanhThuSanPham = t.DoanhThuSanPham + s.SP, LanCapNhatCuoi = @Now
    WHEN NOT MATCHED THEN INSERT (MaCN, Nam, Thang, SoHoaDon, TongDoanhThu, DoanhThuGoi, DoanhThuSanPham, LanCapNhatCuoi)
         VALUES (s.MaCN, s.Nam, s.Thang, 1, s.Tong, s.Goi, s.SP, @Now);
COMMIT;
GO

-- Q3.3 Hội viên xem hạng, điểm, gói đang dùng và số buổi PT còn lại
CREATE OR ALTER PROCEDURE usp_XemHangVaGoi @MaHV Member_IDs
AS
SET NOCOUNT ON;
DECLARE @Hom DATE = CAST(SYSDATETIME() AS DATE);
SELECT hv.MaHV, hv.HoTen, hv.TenHang, hv.DiemLoyaltyHienCo, hv.TongChiTieu12Thang,
       nx.TenHang AS HangKeTiep,
       nx.NguongChiTieuToiThieu - hv.TongChiTieu12Thang AS CanChiTieuThem
FROM   HOI_VIEN hv
OUTER APPLY (SELECT TOP (1) TenHang, NguongChiTieuToiThieu FROM HANG
             WHERE NguongChiTieuToiThieu > hv.TongChiTieu12Thang
             ORDER BY NguongChiTieuToiThieu) nx
WHERE  hv.MaHV = @MaHV;

SELECT g.MaHD, g.STT, dm.TenGoi, g.LoaiGoi, g.NgayBatDau, g.NgayHetHan,
       p.TongSoBuoi - l.SoLich AS SoBuoiConLai
FROM   GOI_DA_MUA g
JOIN   DANH_MUC_GOI dm ON dm.MaGoi = g.MaGoi
LEFT JOIN GOI_PT_DA_MUA p ON p.MaHD = g.MaHD AND p.STT = g.STT
OUTER APPLY (SELECT COUNT(*) AS SoLich FROM LICH_HEN_PT x
             WHERE x.MaHD = g.MaHD AND x.STT = g.STT
               AND x.TrangThai <> N'Đã hủy') l
WHERE  g.MaHV = @MaHV AND g.NgayHetHan >= @Hom
ORDER BY g.NgayHetHan;
GO

-- Q3.4 Job đầu ngày: đối soát chi tiêu 12 tháng và xét lại hạng
CREATE OR ALTER PROCEDURE usp_XetHangDauNgay
AS
SET NOCOUNT ON;
DECLARE @Hom DATE = CAST(SYSDATETIME() AS DATE);
WITH t AS (
    SELECT hv.MaHV, ISNULL(SUM(hd.TongTienThanhToan), 0) AS Tong
    FROM   HOI_VIEN hv
    LEFT JOIN HOA_DON hd ON hd.MaHV = hv.MaHV
                        AND hd.ThoiDiemLap >= DATEADD(MONTH, -12, @Hom)
                        AND hd.ThoiDiemLap <  DATEADD(DAY, 1, @Hom)
    GROUP BY hv.MaHV)
UPDATE hv
SET    TongChiTieu12Thang = t.Tong, TenHang = hg.TenHang
FROM   HOI_VIEN hv
JOIN   t ON t.MaHV = hv.MaHV
CROSS APPLY (SELECT TOP (1) TenHang FROM HANG
             WHERE NguongChiTieuToiThieu <= t.Tong
             ORDER BY NguongChiTieuToiThieu DESC) hg
WHERE  hv.TongChiTieu12Thang <> t.Tong OR hv.TenHang <> hg.TenHang;
GO

/* =============================== KB-04 =============================== */
-- Q4.1 (a) lịch hẹn PT sắp tới
CREATE OR ALTER PROCEDURE usp_LichPTSapToi @MaHV Member_IDs
AS
SET NOCOUNT ON;
DECLARE @Hom DATE = CAST(SYSDATETIME() AS DATE);
SELECT l.MaLichHen, l.NgayTap, l.GioBatDau, cn.TenCN, nv.HoTen AS HLV, l.TrangThai
FROM   LICH_HEN_PT l
JOIN   CHI_NHANH cn ON cn.MaCN = l.MaCN
JOIN   NHAN_VIEN nv ON nv.MaNV = l.MaHLV
WHERE  l.MaHV = @MaHV AND l.TrangThai = N'Đã đặt' AND l.NgayTap >= @Hom
ORDER BY l.NgayTap, l.GioBatDau;
GO

-- Q4.1 (b) lịch sử buổi PT kèm điểm đánh giá
CREATE OR ALTER PROCEDURE usp_LichSuBuoiPT @MaHV Member_IDs
AS
SET NOCOUNT ON;
SELECT l.MaLichHen, l.NgayTap, l.GioBatDau, cn.TenCN, nv.HoTen AS HLV,
       l.TrangThai, l.BenHuy, l.DiemDanhGia
FROM   LICH_HEN_PT l
JOIN   CHI_NHANH cn ON cn.MaCN = l.MaCN
JOIN   NHAN_VIEN nv ON nv.MaNV = l.MaHLV
WHERE  l.MaHV = @MaHV AND l.TrangThai <> N'Đã đặt'
ORDER BY l.NgayTap DESC, l.GioBatDau DESC;
GO

-- Q4.1 (c) 50 lượt check-in gần nhất
CREATE OR ALTER PROCEDURE usp_LichSuCheckIn @MaHV Member_IDs
AS
SET NOCOUNT ON;
SELECT TOP (50) ci.ThoiGianVao, ci.ThoiGianRa, cn.TenCN, c.Khu
FROM   LUOT_CHECK_IN ci
JOIN   CHI_NHANH cn     ON cn.MaCN = ci.MaCN
JOIN   CUA_KIEM_SOAT c  ON c.MaCua = ci.MaCua
WHERE  ci.MaHV = @MaHV
ORDER BY ci.ThoiGianVao DESC;
GO

-- Q4.3 Tra cứu hóa đơn (tham số NULL = bỏ qua điều kiện) và xem chi tiết
CREATE OR ALTER PROCEDURE usp_TraCuuHoaDon
    @TuNgay DATE, @DenNgay DATE, @MaHV Member_IDs = NULL, @MaCN Branch_IDs = NULL,
    @MaNV Employee_IDs = NULL, @PhuongThuc Short_Labels = NULL
AS
SET NOCOUNT ON;
SELECT TOP (100) MaHD, ThoiDiemLap, MaCN, MaNV, MaHV, TyLeGiamGia,
       TongTienThanhToan, PhuongThucThanhToan
FROM   HOA_DON
WHERE  ThoiDiemLap >= @TuNgay AND ThoiDiemLap < DATEADD(DAY, 1, @DenNgay)
  AND  (@MaHV IS NULL OR MaHV = @MaHV)
  AND  (@MaCN IS NULL OR MaCN = @MaCN)
  AND  (@MaNV IS NULL OR MaNV = @MaNV)
  AND  (@PhuongThuc IS NULL OR PhuongThucThanhToan = @PhuongThuc)
ORDER BY ThoiDiemLap DESC
OPTION (RECOMPILE);
GO

CREATE OR ALTER PROCEDURE usp_XemChiTietHoaDon @MaHD Invoice_Numbers
AS
SET NOCOUNT ON;
SELECT ct.STT, ct.LoaiDong, COALESCE(dm.TenGoi, sp.TenSP) AS Ten,
       ct.DonGia, ISNULL(d.SoLuong, 1) AS SoLuong, ct.GiaTriThucTra
FROM   CT_HOA_DON ct
LEFT JOIN GOI_DA_MUA g         ON g.MaHD = ct.MaHD AND g.STT = ct.STT
LEFT JOIN DANH_MUC_GOI dm      ON dm.MaGoi = g.MaGoi
LEFT JOIN DONG_BAN_SAN_PHAM d  ON d.MaHD = ct.MaHD AND d.STT = ct.STT
LEFT JOIN SAN_PHAM sp          ON sp.MaSP = d.MaSP
WHERE  ct.MaHD = @MaHD
ORDER BY ct.STT;
GO

-- Q4.4 Danh sách nhắc gia hạn đầu ngày
CREATE OR ALTER PROCEDURE usp_NhacGiaHan
AS
SET NOCOUNT ON;
DECLARE @Hom DATE = CAST(SYSDATETIME() AS DATE);
-- (a) gói sắp hết hạn, chưa mua gói cùng loại nối tiếp
SELECT g.MaHV, hv.HoTen, hv.SoDienThoai, g.LoaiGoi, g.NgayHetHan
FROM   GOI_DA_MUA g
JOIN   HOI_VIEN hv ON hv.MaHV = g.MaHV
WHERE  g.NgayHetHan BETWEEN @Hom AND DATEADD(DAY, 7, @Hom)
  AND  NOT EXISTS (SELECT 1 FROM GOI_DA_MUA n
                   WHERE n.MaHV = g.MaHV AND n.LoaiGoi = g.LoaiGoi
                     AND n.NgayHetHan > g.NgayHetHan);
-- (b) còn gói hiệu lực nhưng 30 ngày không check-in
SELECT hv.MaHV, hv.HoTen, hv.SoDienThoai
FROM   HOI_VIEN hv
WHERE  EXISTS (SELECT 1 FROM GOI_DA_MUA g
               WHERE g.MaHV = hv.MaHV AND @Hom BETWEEN g.NgayBatDau AND g.NgayHetHan)
  AND  NOT EXISTS (SELECT 1 FROM LUOT_CHECK_IN ci
                   WHERE ci.MaHV = hv.MaHV
                     AND ci.ThoiGianVao >= DATEADD(DAY, -30, @Hom));
GO

/* =============================== KB-05 =============================== */
-- Q5.1 (B) Danh sách hội viên check-in trong ngày theo giờ
CREATE OR ALTER PROCEDURE usp_CheckInTrongNgay @MaCN Branch_IDs, @Ngay DATE
AS
SET NOCOUNT ON;
SELECT DATEPART(HOUR, ci.ThoiGianVao) AS Gio, ci.MaHV, hv.HoTen, COUNT(*) AS SoLuot
FROM   LUOT_CHECK_IN ci
JOIN   HOI_VIEN hv ON hv.MaHV = ci.MaHV
WHERE  ci.MaCN = @MaCN
  AND  ci.ThoiGianVao >= @Ngay AND ci.ThoiGianVao < DATEADD(DAY, 1, @Ngay)
GROUP BY DATEPART(HOUR, ci.ThoiGianVao), ci.MaHV, hv.HoTen
ORDER BY Gio, ci.MaHV;
GO

-- Q5.2 (B) Tỷ lệ lấp đầy theo giờ: giờ đã kết thúc đọc bảng tổng hợp, giờ đang diễn ra tính trực tiếp
CREATE OR ALTER PROCEDURE usp_TyLeLapDay @MaCN Branch_IDs, @Ngay DATE
AS
SET NOCOUNT ON;
DECLARE @Now DATETIME2(0) = SYSDATETIME(), @Hom DATE = CAST(SYSDATETIME() AS DATE);
DECLARE @GioNay TINYINT = DATEPART(HOUR, @Now);
SELECT x.Gio, x.SoHoiVienCoMat,
       CAST(x.SoHoiVienCoMat * 100.0 / cn.SucChua AS DECIMAL(5, 2)) AS TyLeLapDay
FROM  (SELECT t.Gio, t.SoHoiVienCoMat
       FROM   THONG_KE_LAP_DAY_GIO t
       WHERE  t.MaCN = @MaCN AND t.Ngay = @Ngay AND (@Ngay < @Hom OR t.Gio < @GioNay)
       UNION ALL
       SELECT @GioNay, COUNT(DISTINCT ci.MaHV)
       FROM   LUOT_CHECK_IN ci
       WHERE  @Ngay = @Hom AND ci.MaCN = @MaCN
         AND  ci.ThoiGianVao >= @Ngay
         AND  ci.ThoiGianVao < DATEADD(HOUR, @GioNay + 1, CAST(@Ngay AS DATETIME2(0)))
         AND  (ci.ThoiGianRa IS NULL OR ci.ThoiGianRa > DATEADD(HOUR, @GioNay, CAST(@Ngay AS DATETIME2(0))))
       HAVING @Ngay = @Hom AND @GioNay BETWEEN 5 AND 21) x
CROSS JOIN (SELECT SucChua FROM CHI_NHANH WHERE MaCN = @MaCN) cn
ORDER BY x.Gio;
GO

-- Q5.3 Job mỗi giờ và 23:30: nạp THONG_KE_LAP_DAY_GIO
CREATE OR ALTER PROCEDURE usp_NapThongKeLapDay @Ngay DATE, @GioTu TINYINT = 5, @GioDen TINYINT = 21
AS
SET NOCOUNT ON;
DECLARE @Now DATETIME2(0) = SYSDATETIME();
MERGE THONG_KE_LAP_DAY_GIO AS t
USING (
    SELECT cn.MaCN, @Ngay AS Ngay, h.Gio,
           COUNT(DISTINCT CASE WHEN ci.ThoiGianVao >= w.HS THEN ci.MaCheckIn END) AS SoLuotCheckIn,
           COUNT(DISTINCT ci.MaHV) AS SoHoiVienCoMat
    FROM   CHI_NHANH cn
    CROSS JOIN (VALUES (5),(6),(7),(8),(9),(10),(11),(12),(13),
                       (14),(15),(16),(17),(18),(19),(20),(21)) h(Gio)
    CROSS APPLY (SELECT DATEADD(HOUR, h.Gio,     CAST(@Ngay AS DATETIME2(0))) AS HS,
                        DATEADD(HOUR, h.Gio + 1, CAST(@Ngay AS DATETIME2(0))) AS HE) w
    LEFT JOIN LUOT_CHECK_IN ci ON ci.MaCN = cn.MaCN
                              AND ci.ThoiGianVao >= @Ngay AND ci.ThoiGianVao < w.HE
                              AND (ci.ThoiGianRa IS NULL OR ci.ThoiGianRa > w.HS)
    WHERE  h.Gio BETWEEN @GioTu AND @GioDen
    GROUP BY cn.MaCN, h.Gio) s
ON t.MaCN = s.MaCN AND t.Ngay = s.Ngay AND t.Gio = s.Gio
WHEN MATCHED THEN UPDATE SET SoLuotCheckIn = s.SoLuotCheckIn,
                             SoHoiVienCoMat = s.SoHoiVienCoMat, LanCapNhatCuoi = @Now
WHEN NOT MATCHED THEN INSERT (MaCN, Ngay, Gio, SoLuotCheckIn, SoHoiVienCoMat, LanCapNhatCuoi)
     VALUES (s.MaCN, s.Ngay, s.Gio, s.SoLuotCheckIn, s.SoHoiVienCoMat, @Now);
GO

/* =============================== KB-06 =============================== */
-- Q6.1 (B) Doanh thu chi nhánh theo tháng, quý, năm
CREATE OR ALTER PROCEDURE usp_DoanhThuChiNhanh @MaCN Branch_IDs, @Nam SMALLINT
AS
SET NOCOUNT ON;
SELECT Nam, (Thang - 1) / 3 + 1 AS Quy, Thang,
       SUM(SoHoaDon) AS SoHoaDon, SUM(TongDoanhThu) AS DoanhThu,
       SUM(DoanhThuGoi) AS DoanhThuGoi, SUM(DoanhThuSanPham) AS DoanhThuSanPham
FROM   THONG_KE_DOANH_THU_THANG
WHERE  MaCN = @MaCN AND Nam = @Nam
GROUP BY GROUPING SETS ((Nam, (Thang - 1) / 3 + 1, Thang),
                        (Nam, (Thang - 1) / 3 + 1),
                        (Nam));
GO

-- Q6.2 (B) So sánh doanh thu 12 chi nhánh và toàn hệ thống
CREATE OR ALTER PROCEDURE usp_SoSanhDoanhThu @Nam SMALLINT, @ThangTu TINYINT, @ThangDen TINYINT
AS
SET NOCOUNT ON;
WITH dt AS (
    SELECT cn.MaCN, cn.TenCN, ISNULL(SUM(t.TongDoanhThu), 0) AS DoanhThu
    FROM   CHI_NHANH cn
    LEFT JOIN THONG_KE_DOANH_THU_THANG t ON t.MaCN = cn.MaCN
                                        AND t.Nam = @Nam AND t.Thang BETWEEN @ThangTu AND @ThangDen
    GROUP BY cn.MaCN, cn.TenCN)
SELECT MaCN, TenCN, DoanhThu,
       RANK() OVER (ORDER BY DoanhThu DESC) AS Hang,
       SUM(DoanhThu) OVER () AS TongHeThong,
       CAST(DoanhThu * 100.0 / NULLIF(SUM(DoanhThu) OVER (), 0) AS DECIMAL(5, 2)) AS TyTrong
FROM   dt
ORDER BY Hang;
GO

-- Q6.3 Top 10 sản phẩm bán chạy tại chi nhánh
CREATE OR ALTER PROCEDURE usp_SanPhamBanChay @MaCN Branch_IDs, @Tu DATE, @Den DATE
AS
SET NOCOUNT ON;
SELECT TOP (10) sp.MaSP, sp.TenSP, SUM(d.SoLuong) AS SoLuongBan,
       SUM(ct.GiaTriThucTra) AS DoanhThu
FROM   HOA_DON hd
JOIN   CT_HOA_DON ct         ON ct.MaHD = hd.MaHD AND ct.LoaiDong = N'Sản phẩm'
JOIN   DONG_BAN_SAN_PHAM d   ON d.MaHD = ct.MaHD AND d.STT = ct.STT
JOIN   SAN_PHAM sp           ON sp.MaSP = d.MaSP
WHERE  hd.MaCN = @MaCN AND hd.ThoiDiemLap >= @Tu AND hd.ThoiDiemLap < @Den
GROUP BY sp.MaSP, sp.TenSP
ORDER BY SoLuongBan DESC, DoanhThu DESC;
GO

-- Q6.4 Top 5 gói doanh thu cao nhất 6 tháng gần nhất
CREATE OR ALTER PROCEDURE usp_GoiDoanhThuCao
AS
SET NOCOUNT ON;
DECLARE @Hom DATE = CAST(SYSDATETIME() AS DATE);
SELECT TOP (5) dm.MaGoi, dm.TenGoi, dm.LoaiGoi, COUNT(*) AS SoLuotBan,
       SUM(ct.GiaTriThucTra) AS DoanhThu
FROM   HOA_DON hd
JOIN   CT_HOA_DON ct   ON ct.MaHD = hd.MaHD AND ct.LoaiDong = N'Gói'
JOIN   GOI_DA_MUA g    ON g.MaHD = ct.MaHD AND g.STT = ct.STT
JOIN   DANH_MUC_GOI dm ON dm.MaGoi = g.MaGoi
WHERE  hd.ThoiDiemLap >= DATEADD(MONTH, -6, @Hom)
  AND  hd.ThoiDiemLap <  DATEADD(DAY, 1, @Hom)
GROUP BY dm.MaGoi, dm.TenGoi, dm.LoaiGoi
ORDER BY DoanhThu DESC;
GO

-- Q6.5 Phân bổ hội viên theo hạng
CREATE OR ALTER PROCEDURE usp_PhanBoHang
AS
SET NOCOUNT ON;
SELECT hg.TenHang, COUNT(hv.MaHV) AS SoHoiVien,
       CAST(COUNT(hv.MaHV) * 100.0 / NULLIF(SUM(COUNT(hv.MaHV)) OVER (), 0)
            AS DECIMAL(5, 2)) AS TyLePhanBo
FROM   HANG hg
LEFT JOIN HOI_VIEN hv ON hv.TenHang = hg.TenHang
GROUP BY hg.TenHang, hg.NguongChiTieuToiThieu
ORDER BY hg.NguongChiTieuToiThieu;
GO

-- Q6.6 Job cuối tháng: nạp và đối soát THONG_KE_DOANH_THU_THANG
CREATE OR ALTER PROCEDURE usp_NapThongKeDoanhThu @Nam SMALLINT, @Thang TINYINT
AS
SET NOCOUNT ON;
DECLARE @Dau DATE = DATEFROMPARTS(@Nam, @Thang, 1);
DECLARE @Cuoi DATE = DATEADD(MONTH, 1, @Dau);
MERGE THONG_KE_DOANH_THU_THANG AS t
USING (
    SELECT hd.MaCN, YEAR(@Dau) AS Nam, MONTH(@Dau) AS Thang,
           COUNT(DISTINCT hd.MaHD) AS SoHoaDon,
           SUM(ct.GiaTriThucTra) AS TongDoanhThu,
           SUM(CASE WHEN ct.LoaiDong = N'Gói'      THEN ct.GiaTriThucTra ELSE 0 END) AS DoanhThuGoi,
           SUM(CASE WHEN ct.LoaiDong = N'Sản phẩm' THEN ct.GiaTriThucTra ELSE 0 END) AS DoanhThuSanPham
    FROM   HOA_DON hd
    JOIN   CT_HOA_DON ct ON ct.MaHD = hd.MaHD
    WHERE  hd.ThoiDiemLap >= @Dau AND hd.ThoiDiemLap < @Cuoi
    GROUP BY hd.MaCN) s
ON t.MaCN = s.MaCN AND t.Nam = s.Nam AND t.Thang = s.Thang
WHEN MATCHED THEN UPDATE SET SoHoaDon = s.SoHoaDon, TongDoanhThu = s.TongDoanhThu,
     DoanhThuGoi = s.DoanhThuGoi, DoanhThuSanPham = s.DoanhThuSanPham,
     LanCapNhatCuoi = SYSDATETIME()
WHEN NOT MATCHED THEN INSERT (MaCN, Nam, Thang, SoHoaDon, TongDoanhThu,
                              DoanhThuGoi, DoanhThuSanPham, LanCapNhatCuoi)
     VALUES (s.MaCN, s.Nam, s.Thang, s.SoHoaDon, s.TongDoanhThu,
             s.DoanhThuGoi, s.DoanhThuSanPham, SYSDATETIME());
GO

/* =============================== KB-07 =============================== */
-- Q7.1 Chi nhánh công tác của nhân viên tại một ngày (VĐ5)
CREATE OR ALTER PROCEDURE usp_ChiNhanhCuaNV @MaNV Employee_IDs, @Ngay DATE
AS
SET NOCOUNT ON;
SELECT MaNV, MaCN, NgayBatDau, NgayKetThuc
FROM   LICH_SU_CONG_TAC
WHERE  MaNV = @MaNV AND @Ngay >= NgayBatDau
  AND  (NgayKetThuc IS NULL OR @Ngay <= NgayKetThuc);
GO

-- Q7.2 Kiểm tra trước khi điều chuyển hoặc cho nghỉ việc
CREATE OR ALTER PROCEDURE usp_KiemTraDieuChuyen @MaNV Employee_IDs, @NgayHieuLuc DATE
AS
SET NOCOUNT ON;
SELECT nv.MaNV, ls.MaCN AS MaCNCu,
       IIF(EXISTS (SELECT 1 FROM CHI_NHANH WHERE MaQuanLy = @MaNV), 0, 1) AS KhongPhaiQuanLy,
       IIF((SELECT COUNT(*) FROM LICH_SU_CONG_TAC x
            WHERE x.MaNV = @MaNV AND x.NgayKetThuc IS NULL) = 1, 1, 0)   AS CoDungMotKyMo,
       IIF(ls.NgayBatDau < @NgayHieuLuc, 1, 0)                           AS NgayHieuLucHopLe,
       (SELECT COUNT(*) FROM LICH_HEN_PT l
        WHERE l.MaHLV = @MaNV AND l.MaCN = ls.MaCN
          AND l.NgayTap >= @NgayHieuLuc AND l.GiuChoHLV = 1 AND l.TrangThai = N'Đã đặt')      AS SoLichPTSeBiHuy
FROM   NHAN_VIEN nv
JOIN   LICH_SU_CONG_TAC ls ON ls.MaNV = nv.MaNV AND ls.NgayKetThuc IS NULL
WHERE  nv.MaNV = @MaNV;
GO

-- Q7.3 Điều chuyển (@MaCNMoi) hoặc cho nghỉ việc (@MaCNMoi = NULL)
CREATE OR ALTER PROCEDURE usp_DieuChuyenNV
    @MaNV Employee_IDs, @MaCNMoi Branch_IDs = NULL, @NgayHieuLuc DATE
AS
SET NOCOUNT, XACT_ABORT ON;
DECLARE @Now DATETIME2(0) = SYSDATETIME(), @MaCNCu CHAR(4), @BatDauCu DATE;
IF EXISTS (SELECT 1 FROM CHI_NHANH WHERE MaQuanLy = @MaNV)
    THROW 50011, N'Nhân viên đang là quản lý chi nhánh (BR-CN-15).', 1;
SELECT @MaCNCu = MaCN, @BatDauCu = NgayBatDau
FROM   LICH_SU_CONG_TAC WHERE MaNV = @MaNV AND NgayKetThuc IS NULL;
IF @MaCNCu IS NULL OR @BatDauCu >= @NgayHieuLuc
    THROW 50012, N'Không có kỳ công tác đang mở hoặc ngày hiệu lực không hợp lệ.', 1;
BEGIN TRAN;
    UPDATE LICH_SU_CONG_TAC
    SET    NgayKetThuc = DATEADD(DAY, -1, @NgayHieuLuc)
    WHERE  MaNV = @MaNV AND NgayKetThuc IS NULL;

    IF @MaCNMoi IS NOT NULL
        INSERT INTO LICH_SU_CONG_TAC (MaNV, NgayBatDau, MaCN, NgayKetThuc)
        VALUES (@MaNV, @NgayHieuLuc, @MaCNMoi, NULL);

    UPDATE LICH_HEN_PT
    SET    TrangThai = N'Đã hủy', ThoiDiemHuy = @Now, BenHuy = N'Hệ thống', GiuChoHLV = 0
    WHERE  MaHLV = @MaNV AND MaCN = @MaCNCu
      AND  NgayTap >= @NgayHieuLuc AND GiuChoHLV = 1 AND TrangThai = N'Đã đặt';
COMMIT;
GO

-- Q7.4 Thêm mức lương mới; thêm ca; ngừng hoặc xóa ca (BR-PT-43)
CREATE OR ALTER PROCEDURE usp_ThemMucLuong
    @MaNV Employee_IDs, @NgayHieuLuc DATE, @Luong Money_Amounts, @TyLeHoaHong Rates = NULL
AS
SET NOCOUNT ON;
INSERT INTO LICH_SU_LUONG (MaNV, NgayHieuLuc, LuongCoBan, TyLeHoaHong)
VALUES (@MaNV, @NgayHieuLuc, @Luong, @TyLeHoaHong);
GO

CREATE OR ALTER PROCEDURE usp_ThemCaLamViec @MaHLV Employee_IDs, @GioBatDau TIME(0), @Thu Small_Numbers
AS
SET NOCOUNT ON;
INSERT INTO CA_LAM_VIEC (MaHLV, GioBatDau, Thu, TrangThai)
VALUES (@MaHLV, @GioBatDau, @Thu, N'Đang nhận lịch');
GO

CREATE OR ALTER PROCEDURE usp_BoCaLamViec @MaHLV Employee_IDs, @GioBatDau TIME(0), @Thu Small_Numbers
AS
SET NOCOUNT ON;
IF EXISTS (SELECT 1 FROM LICH_HEN_PT
           WHERE MaHLV = @MaHLV AND GioBatDau = @GioBatDau AND Thu = @Thu)
    UPDATE CA_LAM_VIEC SET TrangThai = N'Ngừng'
    WHERE  MaHLV = @MaHLV AND GioBatDau = @GioBatDau AND Thu = @Thu;
ELSE
    DELETE FROM CA_LAM_VIEC
    WHERE  MaHLV = @MaHLV AND GioBatDau = @GioBatDau AND Thu = @Thu;
GO

-- Q7.5 Hoa hồng PT theo HLV, chi nhánh trong tháng (VĐ5)
CREATE OR ALTER PROCEDURE usp_HoaHongPT @Nam SMALLINT, @Thang TINYINT
AS
SET NOCOUNT ON;
DECLARE @Dau DATE = DATEFROMPARTS(@Nam, @Thang, 1);
DECLARE @Cuoi DATE = EOMONTH(@Dau);
SELECT l.MaHLV, nv.HoTen, l.MaCN, COUNT(*) AS SoBuoiHoanThanh,
       SUM(CAST(r.TyLeHoaHong * ct.GiaTriThucTra * 1.0 / p.TongSoBuoi
                AS DECIMAL(18, 2))) AS HoaHong
FROM   LICH_HEN_PT l
JOIN   GOI_PT_DA_MUA p ON p.MaHD = l.MaHD AND p.STT = l.STT
JOIN   CT_HOA_DON ct   ON ct.MaHD = p.MaHD AND ct.STT = p.STT
JOIN   NHAN_VIEN nv    ON nv.MaNV = l.MaHLV
CROSS APPLY (SELECT TOP (1) TyLeHoaHong FROM LICH_SU_LUONG
             WHERE MaNV = l.MaHLV AND NgayHieuLuc <= l.NgayTap
             ORDER BY NgayHieuLuc DESC) r
WHERE  l.TrangThai = N'Đã hoàn thành' AND l.NgayTap BETWEEN @Dau AND @Cuoi
GROUP BY l.MaHLV, nv.HoTen, l.MaCN
ORDER BY l.MaHLV, l.MaCN;
GO

-- Q7.6 Hiệu suất HLV theo chi nhánh trong tháng
CREATE OR ALTER PROCEDURE usp_HieuSuatHLV @Nam SMALLINT, @Thang TINYINT
AS
SET NOCOUNT ON;
DECLARE @Dau DATE = DATEFROMPARTS(@Nam, @Thang, 1);
DECLARE @Cuoi DATE = EOMONTH(@Dau);
SELECT l.MaCN, l.MaHLV, nv.HoTen,
       SUM(CASE WHEN l.TrangThai = N'Đã hoàn thành' THEN 1 ELSE 0 END) AS BuoiDay,
       SUM(CASE WHEN l.TrangThai = N'Vắng mặt'      THEN 1 ELSE 0 END) AS VangMat,
       SUM(CASE WHEN l.TrangThai = N'Đã hủy' AND l.BenHuy = N'HLV' THEN 1 ELSE 0 END) AS HLVHuy,
       SUM(CASE WHEN l.TrangThai = N'Đã hủy' AND l.BenHuy = N'HLV'
                 AND l.ThoiDiemHuy > DATEADD(HOUR, -12, s.BatDau) THEN 1 ELSE 0 END) AS HuyMuon,
       AVG(CAST(l.DiemDanhGia AS DECIMAL(4, 2))) AS DiemDanhGiaTB
FROM   LICH_HEN_PT l
JOIN   NHAN_VIEN nv ON nv.MaNV = l.MaHLV
CROSS APPLY (SELECT DATEADD(MINUTE, DATEDIFF(MINUTE, '00:00', l.GioBatDau), CAST(l.NgayTap AS DATETIME2(0))) AS BatDau) s
WHERE  l.NgayTap BETWEEN @Dau AND @Cuoi
GROUP BY l.MaCN, l.MaHLV, nv.HoTen
ORDER BY l.MaCN, l.MaHLV;
GO

-- Q7.7 Báo cáo điều chuyển nhân sự trong tháng
CREATE OR ALTER PROCEDURE usp_BaoCaoDieuChuyen @Nam SMALLINT, @Thang TINYINT
AS
SET NOCOUNT ON;
DECLARE @Dau DATE = DATEFROMPARTS(@Nam, @Thang, 1);
DECLARE @Cuoi DATE = EOMONTH(@Dau);
SELECT x.MaNV, nv.HoTen, x.NgayBatDau AS NgayHieuLuc,
       x.ChiNhanhTruoc, x.MaCN AS ChiNhanhMoi
FROM  (SELECT MaNV, NgayBatDau, MaCN,
              LAG(MaCN) OVER (PARTITION BY MaNV ORDER BY NgayBatDau) AS ChiNhanhTruoc
       FROM   LICH_SU_CONG_TAC) x
JOIN   NHAN_VIEN nv ON nv.MaNV = x.MaNV
WHERE  x.ChiNhanhTruoc IS NOT NULL AND x.NgayBatDau BETWEEN @Dau AND @Cuoi
ORDER BY x.NgayBatDau, x.MaNV;
GO

/* =============================== KB-08 =============================== */
-- Q8.1 Báo cáo tồn kho chi nhánh, cờ dưới ngưỡng
CREATE OR ALTER PROCEDURE usp_BaoCaoTonKho @MaCN Branch_IDs
AS
SET NOCOUNT ON;
SELECT tk.MaCN, sp.MaSP, sp.TenSP, tk.SoLuongTon, tk.NguongTonToiThieu,
       IIF(tk.SoLuongTon < tk.NguongTonToiThieu, 1, 0) AS CanhBao
FROM   TON_KHO tk
JOIN   SAN_PHAM sp ON sp.MaSP = tk.MaSP
WHERE  tk.MaCN = @MaCN
ORDER BY CanhBao DESC, sp.TenSP;
GO

-- Q8.2 Nhập hàng (cộng thêm) và kiểm kê (ghi đè)
CREATE OR ALTER PROCEDURE usp_NhapHang
    @MaCN Branch_IDs, @MaSP Product_IDs, @SoLuongNhap Quantities, @Nguong Quantities = 0
AS
SET NOCOUNT ON;
IF @SoLuongNhap IS NULL OR @SoLuongNhap <= 0
    THROW 50040, N'Số lượng nhập phải lớn hơn 0.', 1;
UPDATE TON_KHO SET SoLuongTon = SoLuongTon + @SoLuongNhap
WHERE  MaCN = @MaCN AND MaSP = @MaSP;
IF @@ROWCOUNT = 0
    INSERT INTO TON_KHO (MaCN, MaSP, SoLuongTon, NguongTonToiThieu)
    VALUES (@MaCN, @MaSP, @SoLuongNhap, @Nguong);
GO

CREATE OR ALTER PROCEDURE usp_KiemKe @MaCN Branch_IDs, @MaSP Product_IDs, @SoLuongKiemKe Quantities
AS
SET NOCOUNT ON;
UPDATE TON_KHO SET SoLuongTon = @SoLuongKiemKe
WHERE  MaCN = @MaCN AND MaSP = @MaSP;
RETURN IIF(@@ROWCOUNT = 1, 0, 1);
GO

-- Q8.3 (a) Đổi trạng thái chi nhánh; tạm đóng thì hủy lịch PT chưa diễn ra
CREATE OR ALTER PROCEDURE usp_DoiTrangThaiChiNhanh @MaCN Branch_IDs, @TrangThai Category_Labels
AS
SET NOCOUNT, XACT_ABORT ON;
DECLARE @Now DATETIME2(0) = SYSDATETIME();
BEGIN TRAN;
    UPDATE CHI_NHANH SET TrangThai = @TrangThai
    WHERE  MaCN = @MaCN AND TrangThai <> @TrangThai;

    IF @@ROWCOUNT = 1 AND @TrangThai = N'Tạm đóng'
        UPDATE l
        SET    TrangThai = N'Đã hủy', ThoiDiemHuy = @Now, BenHuy = N'Hệ thống', GiuChoHLV = 0
        FROM   LICH_HEN_PT l
        CROSS APPLY (SELECT DATEADD(MINUTE, DATEDIFF(MINUTE, '00:00', l.GioBatDau), CAST(l.NgayTap AS DATETIME2(0))) AS BatDau) s
        WHERE  l.MaCN = @MaCN AND l.TrangThai = N'Đã đặt'
          AND l.NgayTap >= CAST(@Now AS DATE) AND s.BatDau > @Now;
COMMIT;
GO

-- Q8.3 (b) Gán, gỡ tiện ích; (c) thêm cửa kiểm soát
CREATE OR ALTER PROCEDURE usp_GanTienIch @MaCN Branch_IDs, @TenTienIch Category_Labels
AS
SET NOCOUNT ON;
INSERT INTO CN_TIEN_ICH (MaCN, TenTienIch) VALUES (@MaCN, @TenTienIch);
GO

CREATE OR ALTER PROCEDURE usp_GoTienIch @MaCN Branch_IDs, @TenTienIch Category_Labels
AS
SET NOCOUNT ON;
DELETE FROM CN_TIEN_ICH WHERE MaCN = @MaCN AND TenTienIch = @TenTienIch;   -- còn cửa thuộc khu: FK chặn
GO

CREATE OR ALTER PROCEDURE usp_ThemCua
    @MaCua Gate_IDs, @TenCua Descriptions, @ViTri Descriptions = NULL, @Khu Category_Labels, @MaCN Branch_IDs
AS
SET NOCOUNT ON;
INSERT INTO CUA_KIEM_SOAT (MaCua, TenCua, ViTri, Khu, TrangThaiHoatDong, MaCN)
VALUES (@MaCua, @TenCua, @ViTri, @Khu, N'Hoạt động', @MaCN);
GO

/* ================= Nhóm 4 (thiết kế ràng buộc), ngoài 8 kịch bản ================= */
-- CN-CN-04 Tiếp nhận nhân viên: NHAN_VIEN + HLV/QUAN_LY (+ chuyên môn) + kỳ công tác + mức lương đầu tiên
CREATE OR ALTER PROCEDURE usp_TiepNhanNhanVien
    @MaNV Employee_IDs, @HoTen Person_Names, @SoDienThoai Phone_Numbers, @CCCD Citizen_IDs,
    @NgaySinh DATE, @GioiTinh Short_Labels, @NgayVaoLam DATE, @ChucVu Category_Labels,
    @MaCN Branch_IDs, @LuongCoBan Money_Amounts, @TyLeHoaHong Rates = NULL,
    @ChuyenMon Category_Labels = NULL, @ChungChi Descriptions = NULL, @CapBac Category_Labels = NULL
AS
SET NOCOUNT, XACT_ABORT ON;
IF @ChucVu = N'HLV' AND @ChuyenMon IS NULL
    THROW 50021, N'HLV phải có ít nhất một chuyên môn (BR-CN-29).', 1;
BEGIN TRAN;
    INSERT INTO NHAN_VIEN (MaNV, HoTen, SoDienThoai, CCCD, NgaySinh, GioiTinh, NgayVaoLam, ChucVu)
    VALUES (@MaNV, @HoTen, @SoDienThoai, @CCCD, @NgaySinh, @GioiTinh, @NgayVaoLam, @ChucVu);
    IF @ChucVu = N'HLV'
    BEGIN
        INSERT INTO HLV (MaNV, ChungChi, CapBac) VALUES (@MaNV, @ChungChi, @CapBac);
        INSERT INTO HLV_CHUYEN_MON (MaHLV, ChuyenMon) VALUES (@MaNV, @ChuyenMon);
    END
    ELSE IF @ChucVu = N'Quản lý'
        INSERT INTO QUAN_LY (MaNV) VALUES (@MaNV);
    INSERT INTO LICH_SU_CONG_TAC (MaNV, NgayBatDau, MaCN, NgayKetThuc) VALUES (@MaNV, @NgayVaoLam, @MaCN, NULL);
    INSERT INTO LICH_SU_LUONG (MaNV, NgayHieuLuc, LuongCoBan, TyLeHoaHong) VALUES (@MaNV, @NgayVaoLam, @LuongCoBan, @TyLeHoaHong);
COMMIT;
GO

-- CN-PT-06 Đổi HLV phụ trách gói PT: hủy các lịch Đã đặt chưa diễn ra của gói (Hệ thống), rồi gán HLV mới
CREATE OR ALTER PROCEDURE usp_DoiHLVPhuTrach @MaHD Invoice_Numbers, @STT Line_Numbers, @MaHLVMoi Employee_IDs
AS
SET NOCOUNT, XACT_ABORT ON;
DECLARE @Now DATETIME2(0) = SYSDATETIME();
IF NOT EXISTS (SELECT 1 FROM GOI_PT_DA_MUA p
               JOIN GOI_DA_MUA g ON g.MaHD = p.MaHD AND g.STT = p.STT
               JOIN GOI_PT gp ON gp.MaGoi = g.MaGoi
               JOIN HLV_CHUYEN_MON cm ON cm.MaHLV = @MaHLVMoi AND cm.ChuyenMon = gp.ChuyenMonPT
               JOIN LICH_SU_CONG_TAC ls ON ls.MaNV = @MaHLVMoi AND ls.NgayKetThuc IS NULL
               WHERE p.MaHD = @MaHD AND p.STT = @STT)
    THROW 50031, N'HLV mới không đang công tác hoặc không đúng chuyên môn của gói (BR-PT-28, 38).', 1;
BEGIN TRAN;
    UPDATE l
    SET    TrangThai = N'Đã hủy', ThoiDiemHuy = @Now, BenHuy = N'Hệ thống', GiuChoHLV = 0
    FROM   LICH_HEN_PT l
    CROSS APPLY (SELECT DATEADD(MINUTE, DATEDIFF(MINUTE, '00:00', l.GioBatDau), CAST(l.NgayTap AS DATETIME2(0))) AS BatDau) s
    WHERE  l.MaHD = @MaHD AND l.STT = @STT AND l.TrangThai = N'Đã đặt' AND s.BatDau > @Now;
    UPDATE GOI_PT_DA_MUA SET MaHLVPhuTrach = @MaHLVMoi WHERE MaHD = @MaHD AND STT = @STT;
COMMIT;
GO

-- CN-CN-08 Bảng lương tháng: lương cơ bản hiệu lực cuối tháng + hoa hồng PT (vw_HoaHongPTTheoChiNhanh)
CREATE OR ALTER PROCEDURE usp_TinhLuongThang @Nam SMALLINT, @Thang TINYINT
AS
SET NOCOUNT ON;
DECLARE @Dau DATE = DATEFROMPARTS(@Nam, @Thang, 1);
DECLARE @Cuoi DATE = EOMONTH(@Dau);
WITH hh AS (SELECT MaHLV, SUM(HoaHong) AS HoaHong FROM vw_HoaHongPTTheoChiNhanh
            WHERE Nam = @Nam AND Thang = @Thang GROUP BY MaHLV)
SELECT nv.MaNV, nv.HoTen, nv.ChucVu, l.LuongCoBan, ISNULL(hh.HoaHong, 0) AS HoaHong,
       l.LuongCoBan + ISNULL(hh.HoaHong, 0) AS TongLuong
FROM   NHAN_VIEN nv
CROSS APPLY (SELECT TOP (1) LuongCoBan FROM LICH_SU_LUONG
             WHERE MaNV = nv.MaNV AND NgayHieuLuc <= @Cuoi ORDER BY NgayHieuLuc DESC) l
LEFT JOIN hh ON hh.MaHLV = nv.MaNV
WHERE  EXISTS (SELECT 1 FROM LICH_SU_CONG_TAC ls WHERE ls.MaNV = nv.MaNV
               AND ls.NgayBatDau <= @Cuoi AND (ls.NgayKetThuc IS NULL OR ls.NgayKetThuc >= @Dau))
ORDER BY nv.MaNV;
GO

SELECT name AS ThuTuc FROM sys.procedures WHERE name LIKE 'usp[_]%' ORDER BY name;
GO