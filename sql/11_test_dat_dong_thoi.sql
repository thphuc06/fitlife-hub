/* =====================================================================
   11_test_dat_dong_thoi.sql – VĐ2: hai hội viên đặt CÙNG MỘT suất của CÙNG MỘT HLV cùng lúc
   (TC-07a tab Kiệt). Chạy tay bằng 2 cửa sổ SSMS, tắt Ctrl+M.
     Cửa sổ A: bôi đen PHẦN 1 rồi F5 (chọn dữ liệu, tạo bảng ##DatCung). Giữ cửa sổ A mở tới hết.
     Cửa sổ A: bôi đen PHẦN 2 rồi F5. A đặt suất và giữ giao dịch 8 giây.
     Cửa sổ B: trong vòng 3 giây, bôi đen PHẦN 3 rồi F5. B đặt đúng suất đó cho hội viên khác.
     Chờ cả hai chạy xong, chụp kết quả cả hai cửa sổ.
     Cửa sổ A: bôi đen PHẦN 4 rồi F5 để xóa lịch vừa tạo (dữ liệu trở lại như cũ).
   Kỳ vọng: A thành công. B chờ tới khi A xong rồi không đặt được (RETURN 1),
   hoặc bị UX_LICH_HEN_PT_HLV_GiuCho chặn (lỗi 2601). Không có 2 lịch cùng giữ một suất.
   ===================================================================== */

/* ============================ PHẦN 1 (cửa sổ A) ============================ */
USE FitLifeHub;
SET NOCOUNT ON;
IF OBJECT_ID(N'tempdb..##DatCung') IS NOT NULL DROP TABLE ##DatCung;
DROP TABLE IF EXISTS #Cap, #S1, #S2;          -- chạy lại PHẦN 1 trong cùng tab không bị lỗi
DECLARE @Hom DATE = CAST(SYSDATETIME() AS DATE);
DECLARE @Den DATE = DATEADD(DAY, 14, @Hom);

-- gói PT còn hạn 14 ngày tới, còn buổi, hội viên có gói nền đúng chuyên môn (BR-PT-11)
WITH c AS (
    SELECT p.MaHD, p.STT, g.MaHV, p.MaHLVPhuTrach AS MaHLV
    FROM   GOI_PT_DA_MUA p
    JOIN   GOI_DA_MUA g ON g.MaHD = p.MaHD AND g.STT = p.STT
    JOIN   GOI_PT gp    ON gp.MaGoi = g.MaGoi
    WHERE  p.MaHLVPhuTrach IS NOT NULL
      AND  g.NgayBatDau <= @Hom AND g.NgayHetHan >= @Den
      AND  (SELECT COUNT(*) FROM LICH_HEN_PT x
            WHERE x.MaHD = p.MaHD AND x.STT = p.STT AND x.TrangThai <> N'Đã hủy') < p.TongSoBuoi
      AND  EXISTS (SELECT 1 FROM GOI_DA_MUA b
                   WHERE b.MaHV = g.MaHV AND b.LoaiGoi = gp.ChuyenMonPT
                     AND b.NgayBatDau <= @Hom AND b.NgayHetHan >= @Den))
SELECT TOP (30) IDENTITY(INT, 1, 1) AS Id,
       a.MaHD AS MaHD1, a.STT AS STT1, a.MaHV AS MaHV1,
       b.MaHD AS MaHD2, b.STT AS STT2, b.MaHV AS MaHV2, a.MaHLV
INTO   #Cap
FROM   c a JOIN c b ON b.MaHLV = a.MaHLV AND b.MaHV <> a.MaHV AND b.MaHD > a.MaHD
ORDER BY a.MaHD, b.MaHD;

-- tìm một suất còn trống với cả hai gói (dùng chính usp_XemSuatTrong của Q2.1)
CREATE TABLE #S1 (NgayTap DATE, GioBatDau TIME(0), GioKetThuc TIME(0), MaCN CHAR(4));
CREATE TABLE #S2 (NgayTap DATE, GioBatDau TIME(0), GioKetThuc TIME(0), MaCN CHAR(4));
DECLARE @i INT = 1, @k INT = (SELECT COUNT(*) FROM #Cap),
        @h1 INT, @s1 TINYINT, @h2 INT, @s2 TINYINT;
WHILE @i <= @k AND OBJECT_ID(N'tempdb..##DatCung') IS NULL
BEGIN
    SELECT @h1 = MaHD1, @s1 = STT1, @h2 = MaHD2, @s2 = STT2 FROM #Cap WHERE Id = @i;
    TRUNCATE TABLE #S1; TRUNCATE TABLE #S2;
    INSERT #S1 EXEC usp_XemSuatTrong @h1, @s1;
    INSERT #S2 EXEC usp_XemSuatTrong @h2, @s2;
    IF EXISTS (SELECT 1 FROM #S1 x JOIN #S2 y ON y.NgayTap = x.NgayTap AND y.GioBatDau = x.GioBatDau)
        SELECT TOP (1) c.MaHLV, c.MaHD1, c.STT1, c.MaHV1, c.MaHD2, c.STT2, c.MaHV2,
               x.NgayTap, x.GioBatDau, CAST(NULL AS INT) AS LichA, CAST(NULL AS INT) AS LichB
        INTO   ##DatCung
        FROM   #Cap c
        CROSS JOIN #S1 x JOIN #S2 y ON y.NgayTap = x.NgayTap AND y.GioBatDau = x.GioBatDau
        WHERE  c.Id = @i
        ORDER BY x.NgayTap DESC, x.GioBatDau;
    SET @i += 1;
END
IF OBJECT_ID(N'tempdb..##DatCung') IS NULL PRINT N'Không tìm được cặp gói phù hợp'
ELSE SELECT * FROM ##DatCung;     -- chụp lại: cùng MaHLV, 2 hội viên khác nhau, 1 suất
GO

/* ============================ PHẦN 2 (cửa sổ A) ============================ */
DECLARE @MaHD INT, @STT TINYINT, @MaHV INT, @Ngay DATE, @Gio TIME(0), @L INT, @rc INT,
        @BatDau DATETIME2(3) = SYSDATETIME();
SELECT @MaHD = MaHD1, @STT = STT1, @MaHV = MaHV1, @Ngay = NgayTap, @Gio = GioBatDau FROM ##DatCung;
BEGIN TRAN;
    EXEC @rc = usp_DatLichPT @MaHD, @STT, @MaHV, @Ngay, @Gio, @L OUTPUT;
    WAITFOR DELAY '00:00:08';        -- giữ khóa 8 giây: chạy PHẦN 3 ở cửa sổ B ngay lúc này
COMMIT;
UPDATE ##DatCung SET LichA = @L;
SELECT N'A' AS CuaSo, @MaHV AS MaHV, @Ngay AS NgayTap, @Gio AS GioBatDau,
       @BatDau AS BatDau, SYSDATETIME() AS KetThuc,
       IIF(@rc = 0, CONCAT(N'Đặt được, MaLichHen = ', @L), N'Không đặt được') AS KetQua;
GO

/* ============================ PHẦN 3 (cửa sổ B) ============================ */
USE FitLifeHub;
SET NOCOUNT ON;
DECLARE @MaHD INT, @STT TINYINT, @MaHV INT, @Ngay DATE, @Gio TIME(0), @L INT, @rc INT,
        @BatDau DATETIME2(3) = SYSDATETIME(), @KQ NVARCHAR(300);
SELECT @MaHD = MaHD2, @STT = STT2, @MaHV = MaHV2, @Ngay = NgayTap, @Gio = GioBatDau FROM ##DatCung;
BEGIN TRY
    EXEC @rc = usp_DatLichPT @MaHD, @STT, @MaHV, @Ngay, @Gio, @L OUTPUT;
    SET @KQ = IIF(@rc = 0, CONCAT(N'Đặt được, MaLichHen = ', @L), N'Không đặt được (RETURN 1)');
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK;
    SET @KQ = CONCAT(N'Bị chặn, lỗi ', ERROR_NUMBER(), N': ', LEFT(ERROR_MESSAGE(), 200));
END CATCH;
UPDATE ##DatCung SET LichB = @L;
SELECT N'B' AS CuaSo, @MaHV AS MaHV, @Ngay AS NgayTap, @Gio AS GioBatDau,
       @BatDau AS BatDau, SYSDATETIME() AS KetThuc, @KQ AS KetQua;
-- số lịch đang giữ suất này: phải bằng 1
SELECT COUNT(*) AS SoLichGiuSuat
FROM   LICH_HEN_PT l JOIN ##DatCung d ON l.MaHLV = d.MaHLV AND l.NgayTap = d.NgayTap AND l.GioBatDau = d.GioBatDau
WHERE  l.GiuChoHLV = 1;
GO

/* ============================ PHẦN 4 (cửa sổ A, dọn dữ liệu) ============================ */
DELETE FROM LICH_HEN_PT
WHERE  MaLichHen IN (SELECT LichA FROM ##DatCung UNION SELECT LichB FROM ##DatCung);
SELECT @@ROWCOUNT AS SoLichDaXoa;
DROP TABLE ##DatCung;
GO