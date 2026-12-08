/* =====================================================================
   10_kiem_chung.sql – Kiểm chứng các vấn đề không đo được bằng tốc độ
   (VĐ2 chống trùng lịch, VĐ3 số liệu bảng tổng hợp, VĐ4 hạng, VĐ5 điều chuyển).
   Mọi thao tác ghi chạy trong giao dịch rồi ROLLBACK, dữ liệu không đổi.
   Chạy sau 02, 03, 06, 07. Kết quả: 1 bảng, chụp lại cho báo cáo.
   ===================================================================== */
SET NOCOUNT ON;
DECLARE @KQ TABLE (STT INT, VanDe NVARCHAR(10), KiemTra NVARCHAR(300), KetQua NVARCHAR(400));
DECLARE @n INT;

/* 1. VĐ2: chèn thẳng lịch thứ hai vào một suất HLV đã có người giữ (bỏ qua thủ tục) */
DECLARE @L INT = (SELECT TOP (1) MaLichHen FROM LICH_HEN_PT
                  WHERE GiuChoHLV = 1 AND TrangThai = N'Đã đặt' ORDER BY MaLichHen DESC);
DECLARE @HVKhac INT = (SELECT TOP (1) MaHV FROM HOI_VIEN
                       WHERE MaHV <> (SELECT MaHV FROM LICH_HEN_PT WHERE MaLichHen = @L) ORDER BY MaHV);
BEGIN TRY
    BEGIN TRAN;
    INSERT INTO LICH_HEN_PT (MaHD, STT, MaHV, MaHLV, MaCN, GioBatDau, Thu, NgayTap, ThoiDiemDat, TrangThai, GiuChoHLV)
    SELECT MaHD, STT, @HVKhac, MaHLV, MaCN, GioBatDau, Thu, NgayTap, ThoiDiemDat, N'Đã đặt', 1
    FROM   LICH_HEN_PT WHERE MaLichHen = @L;
    ROLLBACK;
    INSERT @KQ VALUES (1, N'VĐ2', N'Chèn thẳng lịch thứ hai vào suất HLV đã có người giữ (bỏ qua thủ tục)', N'KHÔNG bị chặn');
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK;
    INSERT @KQ VALUES (1, N'VĐ2', N'Chèn thẳng lịch thứ hai vào suất HLV đã có người giữ (bỏ qua thủ tục)',
                       CONCAT(N'Bị chặn, lỗi ', ERROR_NUMBER(), N': ', LEFT(ERROR_MESSAGE(), 200)));
END CATCH;

/* 2. VĐ5: thêm một kỳ công tác chồng ngày với kỳ đang mở của một HLV */
DECLARE @NV CHAR(6), @Bd DATE, @CNKhac CHAR(4);
SELECT TOP (1) @NV = ls.MaNV, @Bd = ls.NgayBatDau
FROM   LICH_SU_CONG_TAC ls JOIN HLV h ON h.MaNV = ls.MaNV
WHERE  ls.NgayKetThuc IS NULL ORDER BY ls.MaNV;
SET @CNKhac = (SELECT TOP (1) MaCN FROM CHI_NHANH
               WHERE MaCN <> (SELECT MaCN FROM LICH_SU_CONG_TAC WHERE MaNV = @NV AND NgayBatDau = @Bd) ORDER BY MaCN);
BEGIN TRY
    BEGIN TRAN;
    INSERT INTO LICH_SU_CONG_TAC (MaNV, NgayBatDau, MaCN, NgayKetThuc)
    VALUES (@NV, DATEADD(DAY, 1, @Bd), @CNKhac, DATEADD(DAY, 5, @Bd));
    ROLLBACK;
    INSERT @KQ VALUES (2, N'VĐ5', N'Thêm kỳ công tác chồng ngày với kỳ đang mở của HLV ' + @NV, N'KHÔNG bị chặn');
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK;
    INSERT @KQ VALUES (2, N'VĐ5', N'Thêm kỳ công tác chồng ngày với kỳ đang mở của HLV ' + @NV,
                       CONCAT(N'Bị chặn, lỗi ', ERROR_NUMBER(), N': ', LEFT(ERROR_MESSAGE(), 200)));
END CATCH;

/* 3. VĐ5: buổi PT đã hoàn thành có chi nhánh khác chi nhánh công tác của HLV tại ngày tập */
SELECT @n = COUNT(*) FROM LICH_HEN_PT l
WHERE  l.TrangThai = N'Đã hoàn thành'
  AND  NOT EXISTS (SELECT 1 FROM LICH_SU_CONG_TAC ls
                   WHERE ls.MaNV = l.MaHLV AND ls.MaCN = l.MaCN AND l.NgayTap >= ls.NgayBatDau
                     AND (ls.NgayKetThuc IS NULL OR l.NgayTap <= ls.NgayKetThuc));
INSERT @KQ VALUES (3, N'VĐ5', N'Buổi PT đã hoàn thành ghi sai chi nhánh so với kỳ công tác của HLV tại ngày tập',
                   CONCAT(@n, N' buổi sai'));

/* 4. VĐ5: HLV điều chuyển giữa tháng có buổi dạy ở 2 chi nhánh trong cùng tháng (hoa hồng tách theo chi nhánh) */
SELECT @n = COUNT(*) FROM (
    SELECT MaHLV FROM LICH_HEN_PT WHERE TrangThai = N'Đã hoàn thành'
    GROUP BY MaHLV, YEAR(NgayTap), MONTH(NgayTap) HAVING COUNT(DISTINCT MaCN) > 1) x;
INSERT @KQ VALUES (4, N'VĐ5', N'Cặp (HLV, tháng) có buổi dạy ở 2 chi nhánh: usp_HoaHongPT tách thành 2 dòng theo l.MaCN',
                   CONCAT(@n, N' cặp'));

/* 5. VĐ4: hạng đang lưu khớp ngưỡng của chi tiêu 12 tháng đang lưu */
SELECT @n = COUNT(*) FROM HOI_VIEN hv
CROSS APPLY (SELECT TOP (1) TenHang FROM HANG WHERE NguongChiTieuToiThieu <= hv.TongChiTieu12Thang
             ORDER BY NguongChiTieuToiThieu DESC) hg
WHERE  hv.TenHang <> hg.TenHang;
INSERT @KQ VALUES (5, N'VĐ4', N'Hội viên có hạng không khớp ngưỡng chi tiêu 12 tháng', CONCAT(@n, N' hội viên sai'));

/* 6. VĐ3: THONG_KE_DOANH_THU_THANG khớp với cộng lại từ hóa đơn (các tháng đã qua) */
WITH tinh AS (
    SELECT hd.MaCN, YEAR(hd.ThoiDiemLap) AS Nam, MONTH(hd.ThoiDiemLap) AS Thang,
           COUNT(DISTINCT hd.MaHD) AS SoHD, SUM(ct.GiaTriThucTra) AS Tong
    FROM   HOA_DON hd JOIN CT_HOA_DON ct ON ct.MaHD = hd.MaHD
    WHERE  hd.ThoiDiemLap < DATEFROMPARTS(YEAR(SYSDATETIME()), MONTH(SYSDATETIME()), 1)
    GROUP BY hd.MaCN, YEAR(hd.ThoiDiemLap), MONTH(hd.ThoiDiemLap))
SELECT @n = COUNT(*) FROM tinh
FULL JOIN (SELECT * FROM THONG_KE_DOANH_THU_THANG
           WHERE DATEFROMPARTS(Nam, Thang, 1) < DATEFROMPARTS(YEAR(SYSDATETIME()), MONTH(SYSDATETIME()), 1)) t
       ON t.MaCN = tinh.MaCN AND t.Nam = tinh.Nam AND t.Thang = tinh.Thang
WHERE  t.MaCN IS NULL OR tinh.MaCN IS NULL OR t.SoHoaDon <> tinh.SoHD OR t.TongDoanhThu <> tinh.Tong;
INSERT @KQ VALUES (6, N'VĐ3', N'Tháng của THONG_KE_DOANH_THU_THANG lệch so với cộng lại từ HOA_DON, CT_HOA_DON',
                   CONCAT(@n, N' tháng lệch / ', (SELECT COUNT(*) FROM THONG_KE_DOANH_THU_THANG), N' dòng'));

/* 7. VĐ3: THONG_KE_LAP_DAY_GIO của ngày gần nhất khớp với tính lại từ LUOT_CHECK_IN */
DECLARE @Ngay DATE = (SELECT MAX(Ngay) FROM THONG_KE_LAP_DAY_GIO WHERE Ngay < CAST(SYSDATETIME() AS DATE));
WITH tinh AS (
    SELECT cn.MaCN, h.Gio, COUNT(DISTINCT ci.MaHV) AS SoHV
    FROM   CHI_NHANH cn
    CROSS JOIN (VALUES (5),(6),(7),(8),(9),(10),(11),(12),(13),(14),(15),(16),(17),(18),(19),(20),(21)) h(Gio)
    CROSS APPLY (SELECT DATEADD(HOUR, h.Gio, CAST(@Ngay AS DATETIME2(0))) AS HS,
                        DATEADD(HOUR, h.Gio + 1, CAST(@Ngay AS DATETIME2(0))) AS HE) w
    LEFT JOIN LUOT_CHECK_IN ci ON ci.MaCN = cn.MaCN AND ci.ThoiGianVao >= @Ngay AND ci.ThoiGianVao < w.HE
                              AND (ci.ThoiGianRa IS NULL OR ci.ThoiGianRa > w.HS)
    GROUP BY cn.MaCN, h.Gio)
SELECT @n = COUNT(*) FROM tinh
LEFT JOIN THONG_KE_LAP_DAY_GIO t ON t.MaCN = tinh.MaCN AND t.Ngay = @Ngay AND t.Gio = tinh.Gio
WHERE  t.MaCN IS NULL OR t.SoHoiVienCoMat <> tinh.SoHV;
INSERT @KQ VALUES (7, N'VĐ3', CONCAT(N'Giờ của THONG_KE_LAP_DAY_GIO ngày ', CONVERT(CHAR(10), @Ngay, 103),
                                     N' lệch so với tính lại từ LUOT_CHECK_IN (12 CN x 17 giờ)'),
                   CONCAT(@n, N' giờ lệch / 204'));

SELECT STT, VanDe AS [Vấn đề], KiemTra AS [Kiểm tra], KetQua AS [Kết quả] FROM @KQ ORDER BY STT;
