/* =====================================================================
   10_kiem_chung.sql – Kiểm chứng các vấn đề không đo được bằng tốc độ
   (VĐ1 quyền vào cửa, VĐ2 chống trùng lịch, VĐ3 số liệu bảng tổng hợp, VĐ4 hạng và thanh toán,
   VĐ5 điều chuyển) và một số trigger tiêu biểu (ca kiểm thử TC-xx ở tab Kiệt, mục 7).
   Mọi thao tác ghi chạy trong giao dịch rồi ROLLBACK, dữ liệu không đổi.
   Chạy sau 02, 03, 06, 07. Kết quả: 1 bảng, chụp lại cho báo cáo.
   ===================================================================== */
USE FitLifeHub;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;   -- bắt buộc khi chạy bằng sqlcmd (chỉ mục lọc UX_); SSMS mặc định đã ON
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

/* ------------------------- Trigger, ràng buộc tiêu biểu (TC-xx tab Kiệt) ------------------------- */
DECLARE @HomNay DATE = CAST(SYSDATETIME() AS DATE), @rc INT, @Truoc INT, @Sau INT;

/* 8. TC-03 (BR-CN-09): thêm một quản lý vào bảng HLV */
DECLARE @QL CHAR(6) = (SELECT TOP (1) MaNV FROM QUAN_LY ORDER BY MaNV);
BEGIN TRY
    BEGIN TRAN;
    INSERT INTO HLV (MaNV) VALUES (@QL);
    ROLLBACK;
    INSERT @KQ VALUES (8, N'Trigger', N'TC-03: thêm quản lý ' + @QL + N' vào bảng HLV', N'KHÔNG bị chặn');
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK;
    INSERT @KQ VALUES (8, N'Trigger', N'TC-03: thêm quản lý ' + @QL + N' vào bảng HLV',
                       CONCAT(N'Bị chặn, lỗi ', ERROR_NUMBER(), N': ', LEFT(ERROR_MESSAGE(), 200)));
END CATCH;

/* 9. TC-07b (VĐ2, BR-PT-35): HLV hủy lịch (suất vẫn giữ), rồi đặt người khác vào đúng suất đó */
DECLARE @LH INT = (SELECT TOP (1) MaLichHen FROM LICH_HEN_PT
                   WHERE TrangThai = N'Đã đặt' AND NgayTap > @HomNay ORDER BY MaLichHen DESC);
DECLARE @HVKhac2 INT = (SELECT TOP (1) MaHV FROM HOI_VIEN
                        WHERE MaHV <> (SELECT MaHV FROM LICH_HEN_PT WHERE MaLichHen = @LH) ORDER BY MaHV);
BEGIN TRY
    BEGIN TRAN;
    EXEC usp_HuyLichPT @LH, N'HLV';
    INSERT INTO LICH_HEN_PT (MaHD, STT, MaHV, MaHLV, MaCN, GioBatDau, Thu, NgayTap, ThoiDiemDat, TrangThai, GiuChoHLV)
    SELECT MaHD, STT, @HVKhac2, MaHLV, MaCN, GioBatDau, Thu, NgayTap, ThoiDiemDat, N'Đã đặt', 1
    FROM   LICH_HEN_PT WHERE MaLichHen = @LH;
    ROLLBACK;
    INSERT @KQ VALUES (9, N'VĐ2', N'TC-07b: HLV hủy lịch rồi đặt người khác vào đúng suất đó', N'KHÔNG bị chặn');
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK;
    INSERT @KQ VALUES (9, N'VĐ2', N'TC-07b: HLV hủy lịch rồi đặt người khác vào đúng suất đó',
                       CONCAT(N'Bị chặn, lỗi ', ERROR_NUMBER(), N': ', LEFT(ERROR_MESSAGE(), 200)));
END CATCH;

/* 10. TC-09 (BR-PT-19): đổi trạng thái của lịch đã Đã hoàn thành */
DECLARE @LHT INT = (SELECT TOP (1) MaLichHen FROM LICH_HEN_PT WHERE TrangThai = N'Đã hoàn thành'
                    AND DiemDanhGia IS NULL ORDER BY MaLichHen);   -- buổi chưa đánh giá, để CHECK đánh giá không chặn trước trigger
BEGIN TRY
    BEGIN TRAN;
    UPDATE LICH_HEN_PT SET TrangThai = N'Vắng mặt' WHERE MaLichHen = @LHT;
    ROLLBACK;
    INSERT @KQ VALUES (10, N'Trigger', N'TC-09: đổi lịch Đã hoàn thành thành Vắng mặt', N'KHÔNG bị chặn');
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK;
    INSERT @KQ VALUES (10, N'Trigger', N'TC-09: đổi lịch Đã hoàn thành thành Vắng mặt',
                       CONCAT(N'Bị chặn, lỗi ', ERROR_NUMBER(), N': ', LEFT(ERROR_MESSAGE(), 200)));
END CATCH;

/* 11. TC-09 (BR-PT-26): ghi Đã hoàn thành cho buổi chưa có lượt check-in khớp giờ */
DECLARE @LTL INT = (SELECT TOP (1) MaLichHen FROM LICH_HEN_PT
                    WHERE TrangThai = N'Đã đặt' AND NgayTap > @HomNay ORDER BY MaLichHen);
BEGIN TRY
    BEGIN TRAN;
    UPDATE LICH_HEN_PT SET TrangThai = N'Đã hoàn thành' WHERE MaLichHen = @LTL;
    ROLLBACK;
    INSERT @KQ VALUES (11, N'Trigger', N'TC-09: ghi Đã hoàn thành khi hội viên không có check-in khớp buổi', N'KHÔNG bị chặn');
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK;
    INSERT @KQ VALUES (11, N'Trigger', N'TC-09: ghi Đã hoàn thành khi hội viên không có check-in khớp buổi',
                       CONCAT(N'Bị chặn, lỗi ', ERROR_NUMBER(), N': ', LEFT(ERROR_MESSAGE(), 200)));
END CATCH;

/* 12. TC-09 (BR-PT-29): sửa điểm của buổi đã đánh giá */
DECLARE @LDG INT = (SELECT TOP (1) MaLichHen FROM LICH_HEN_PT WHERE DiemDanhGia IS NOT NULL ORDER BY MaLichHen);
BEGIN TRY
    BEGIN TRAN;
    UPDATE LICH_HEN_PT SET DiemDanhGia = IIF(DiemDanhGia = 5, 4, 5) WHERE MaLichHen = @LDG;
    ROLLBACK;
    INSERT @KQ VALUES (12, N'Trigger', N'TC-09: sửa điểm của buổi đã đánh giá', N'KHÔNG bị chặn');
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK;
    INSERT @KQ VALUES (12, N'Trigger', N'TC-09: sửa điểm của buổi đã đánh giá',
                       CONCAT(N'Bị chặn, lỗi ', ERROR_NUMBER(), N': ', LEFT(ERROR_MESSAGE(), 200)));
END CATCH;

/* 13. TC-11 (BR-BH-17): sửa tổng tiền của hóa đơn đã lưu */
DECLARE @HDx INT = (SELECT TOP (1) MaHD FROM HOA_DON ORDER BY MaHD);
BEGIN TRY
    BEGIN TRAN;
    UPDATE HOA_DON SET TongTienThanhToan = TongTienThanhToan + 1 WHERE MaHD = @HDx;
    ROLLBACK;
    INSERT @KQ VALUES (13, N'Trigger', N'TC-11: sửa tổng tiền của hóa đơn đã lưu', N'KHÔNG bị chặn');
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK;
    INSERT @KQ VALUES (13, N'Trigger', N'TC-11: sửa tổng tiền của hóa đơn đã lưu',
                       CONCAT(N'Bị chặn, lỗi ', ERROR_NUMBER(), N': ', LEFT(ERROR_MESSAGE(), 200)));
END CATCH;

/* 14. TC-12 (VĐ4): thanh toán giỏ có 1 gói Gym và 1 sản phẩm vượt tồn kho -> hủy toàn bộ giao dịch */
DECLARE @NVB CHAR(6), @SPx CHAR(5), @Ton INT, @HVx INT, @GoiG CHAR(4),
        @SoHD0 INT, @SoGoi0 INT, @Chi0 DECIMAL(15, 0), @SoHD1 INT, @SoGoi1 INT, @Chi1 DECIMAL(15, 0), @Ton1 INT;
SELECT TOP (1) @NVB = nv.MaNV FROM NHAN_VIEN nv
JOIN   LICH_SU_CONG_TAC ls ON ls.MaNV = nv.MaNV AND ls.MaCN = 'CN01' AND ls.NgayKetThuc IS NULL AND ls.NgayBatDau <= @HomNay
WHERE  nv.ChucVu IN (N'Lễ tân', N'Nhân viên bán hàng') ORDER BY nv.MaNV;
SELECT TOP (1) @SPx = MaSP, @Ton = SoLuongTon FROM TON_KHO WHERE MaCN = 'CN01' ORDER BY MaSP;
SELECT TOP (1) @HVx = MaHV FROM HOI_VIEN ORDER BY MaHV;
SELECT TOP (1) @GoiG = MaGoi FROM DANH_MUC_GOI WHERE LoaiGoi = N'Gym' ORDER BY ThoiHanThang, MaGoi;
SELECT @SoHD0 = COUNT(*) FROM HOA_DON;
SELECT @SoGoi0 = COUNT(*) FROM GOI_DA_MUA WHERE MaHV = @HVx;
SELECT @Chi0 = TongChiTieu12Thang FROM HOI_VIEN WHERE MaHV = @HVx;
DECLARE @G2 GioHang;
INSERT @G2 (STT, LoaiDong, MaGoi, MaSP, SoLuong) VALUES (1, N'Gói', @GoiG, NULL, 1), (2, N'Sản phẩm', NULL, @SPx, @Ton + 1);
DECLARE @Loi14 NVARCHAR(300) = N'KHÔNG bị chặn';
BEGIN TRY
    BEGIN TRAN;                                   -- chốt an toàn: lỡ không bị chặn thì vẫn ROLLBACK
    EXEC usp_ThanhToan 'CN01', @NVB, @HVx, N'Tiền mặt', NULL, @G2;
    ROLLBACK;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK;
    SET @Loi14 = CONCAT(N'Bị chặn, lỗi ', ERROR_NUMBER(), N': ', LEFT(ERROR_MESSAGE(), 150));
END CATCH;
SELECT @SoHD1 = COUNT(*) FROM HOA_DON;
SELECT @SoGoi1 = COUNT(*) FROM GOI_DA_MUA WHERE MaHV = @HVx;
SELECT @Chi1 = TongChiTieu12Thang FROM HOI_VIEN WHERE MaHV = @HVx;
SELECT @Ton1 = SoLuongTon FROM TON_KHO WHERE MaCN = 'CN01' AND MaSP = @SPx;
INSERT @KQ VALUES (14, N'VĐ4',
    CONCAT(N'TC-12: thanh toán 1 gói Gym + ', @Ton + 1, N' sản phẩm ', @SPx, N' (tồn ', @Ton, N') tại CN01'),
    CONCAT(@Loi14, N'. Sau đó: số hóa đơn ', IIF(@SoHD1 = @SoHD0, N'không đổi', N'THAY ĐỔI'),
           N', gói của HV ', IIF(@SoGoi1 = @SoGoi0, N'không đổi', N'THAY ĐỔI'),
           N', chi tiêu HV ', IIF(@Chi1 = @Chi0, N'không đổi', N'THAY ĐỔI'),
           N', tồn kho ', IIF(@Ton1 = @Ton, N'không đổi', N'THAY ĐỔI')));

/* 15. TC-06 (VĐ1): hội viên quét cửa của khu không có gói còn hạn */
DECLARE @HVc INT, @Cuac CHAR(6), @Khuc NVARCHAR(30);
SELECT TOP (1) @HVc = MaHV FROM GOI_DA_MUA
WHERE  LoaiGoi = N'Gym' AND @HomNay BETWEEN NgayBatDau AND NgayHetHan ORDER BY MaHV;
SELECT TOP (1) @Cuac = c.MaCua, @Khuc = c.Khu
FROM   CUA_KIEM_SOAT c JOIN CHI_NHANH cn ON cn.MaCN = c.MaCN
WHERE  c.TrangThaiHoatDong = N'Hoạt động' AND cn.TrangThai = N'Hoạt động'
  AND  NOT EXISTS (SELECT 1 FROM GOI_DA_MUA g WHERE g.MaHV = @HVc AND g.LoaiGoi = c.Khu
                     AND @HomNay BETWEEN g.NgayBatDau AND g.NgayHetHan)
ORDER BY c.MaCua;
SELECT @Truoc = COUNT(*) FROM LUOT_CHECK_IN WHERE MaHV = @HVc;
BEGIN TRAN;
EXEC @rc = usp_CheckIn @HVc, @Cuac;
SELECT @Sau = COUNT(*) FROM LUOT_CHECK_IN WHERE MaHV = @HVc;
ROLLBACK;
INSERT @KQ VALUES (15, N'VĐ1',
    CONCAT(N'TC-06: hội viên ', @HVc, N' (chỉ có gói còn hạn khác khu ', @Khuc, N') quét cửa ', @Cuac),
    CONCAT(IIF(@rc = 1, N'Từ chối mở cửa (RETURN 1)', N'MỞ CỬA'), N', số lượt ghi thêm: ', @Sau - @Truoc));

/* 16. VĐ5 (BR-PT-13): đặt lịch PT ở chi nhánh mà HLV không công tác vào ngày tập.
   Hủy lịch gốc (bên hủy Hệ thống) rồi chèn lại đúng lịch đó, chỉ đổi MaCN sang chi nhánh khác. */
DECLARE @LG INT, @CNGoc CHAR(4), @CNSai CHAR(4);
SELECT TOP (1) @LG = MaLichHen, @CNGoc = MaCN FROM LICH_HEN_PT
WHERE  TrangThai = N'Đã đặt' AND NgayTap > DATEADD(DAY, 1, @HomNay) ORDER BY MaLichHen DESC;
SELECT TOP (1) @CNSai = MaCN FROM CHI_NHANH
WHERE  TrangThai = N'Hoạt động' AND MaCN <> @CNGoc ORDER BY MaCN;
BEGIN TRY
    BEGIN TRAN;
    EXEC usp_HuyLichPT @LG, N'Hệ thống';
    INSERT INTO LICH_HEN_PT (MaHD, STT, MaHV, MaHLV, MaCN, GioBatDau, Thu, NgayTap, ThoiDiemDat, TrangThai, GiuChoHLV)
    SELECT MaHD, STT, MaHV, MaHLV, @CNSai, GioBatDau, Thu, NgayTap, ThoiDiemDat, N'Đã đặt', 1
    FROM   LICH_HEN_PT WHERE MaLichHen = @LG;
    ROLLBACK;
    INSERT @KQ VALUES (16, N'VĐ5', CONCAT(N'TC-14: đặt lịch của HLV (đang công tác ở ', @CNGoc, N') nhưng ghi chi nhánh ', @CNSai), N'KHÔNG bị chặn');
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK;
    INSERT @KQ VALUES (16, N'VĐ5', CONCAT(N'TC-14: đặt lịch của HLV (đang công tác ở ', @CNGoc, N') nhưng ghi chi nhánh ', @CNSai),
                       CONCAT(N'Bị chặn, lỗi ', ERROR_NUMBER(), N': ', LEFT(ERROR_MESSAGE(), 200)));
END CATCH;

/* 17. VĐ5: chạy thật usp_HoaHongPT cho một HLV có điều chuyển trong tháng; hoa hồng phải tách theo chi nhánh
   và số buổi mỗi chi nhánh phải bằng số buổi đếm trực tiếp theo kỳ công tác */
DECLARE @HLVdc CHAR(6), @NamDc SMALLINT, @ThangDc TINYINT, @NgayDc DATE, @HH NVARCHAR(400), @Lech INT;
SELECT TOP (1) @HLVdc = MaHLV, @NamDc = YEAR(NgayTap), @ThangDc = MONTH(NgayTap)
FROM   LICH_HEN_PT WHERE TrangThai = N'Đã hoàn thành'
GROUP BY MaHLV, YEAR(NgayTap), MONTH(NgayTap) HAVING COUNT(DISTINCT MaCN) > 1
ORDER BY YEAR(NgayTap) DESC, MONTH(NgayTap) DESC, MaHLV;
SELECT TOP (1) @NgayDc = NgayKetThuc FROM LICH_SU_CONG_TAC
WHERE  MaNV = @HLVdc AND YEAR(NgayKetThuc) = @NamDc AND MONTH(NgayKetThuc) = @ThangDc;
CREATE TABLE #HH (MaHLV CHAR(6), HoTen NVARCHAR(200), MaCN CHAR(4), SoBuoi INT, HoaHong DECIMAL(18, 2));
INSERT #HH EXEC usp_HoaHongPT @NamDc, @ThangDc;
SELECT @HH = STRING_AGG(CONCAT(MaCN, N': ', SoBuoi, N' buổi, hoa hồng ', FORMAT(HoaHong, 'N0')), N'; ')
FROM   #HH WHERE MaHLV = @HLVdc;
-- đếm lại trực tiếp: mỗi buổi hoàn thành thuộc chi nhánh HLV công tác vào ngày tập
SELECT @Lech = COUNT(*) FROM #HH h
WHERE  h.MaHLV = @HLVdc
  AND  h.SoBuoi <> (SELECT COUNT(*) FROM LICH_HEN_PT l
                    JOIN LICH_SU_CONG_TAC ls ON ls.MaNV = l.MaHLV AND ls.MaCN = h.MaCN
                                            AND l.NgayTap >= ls.NgayBatDau
                                            AND (ls.NgayKetThuc IS NULL OR l.NgayTap <= ls.NgayKetThuc)
                    WHERE l.MaHLV = @HLVdc AND l.TrangThai = N'Đã hoàn thành'
                      AND YEAR(l.NgayTap) = @NamDc AND MONTH(l.NgayTap) = @ThangDc);
INSERT @KQ VALUES (17, N'VĐ5',
    CONCAT(N'Chạy usp_HoaHongPT tháng ', @ThangDc, N'/', @NamDc, N' cho HLV ', @HLVdc,
           N' (điều chuyển, kỳ cũ kết thúc ', FORMAT(@NgayDc, 'dd/MM/yyyy'), N')'),
    CONCAT(@HH, N'. Số buổi lệch so với kỳ công tác: ', @Lech, N' chi nhánh'));
DROP TABLE #HH;

SELECT STT, VanDe AS [Vấn đề], KiemTra AS [Kiểm tra], KetQua AS [Kết quả] FROM @KQ ORDER BY STT;