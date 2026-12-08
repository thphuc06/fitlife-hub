/* =====================================================================
   09_measure.sql  –  Đo hiệu năng các thao tác của 8 kịch bản (gọi SP ở 06_procedures)
   Người phụ trách: Phúc
   Lần 1 (Baseline): sau 01, 05_seed, 06_procedures; CHƯA chạy 02, 03, 07.
                     Trạng thái lúc này: PK, FK, CHECK/UNIQUE/DEFAULT (Nhóm 1).
   Lần 2 (Sau tối ưu): sau 02_constraints, 03_triggers, 07_indexes -> đổi @GiaiDoan rồi chạy lại.
   Cách đo:
     - Mỗi thao tác chạy 2 lần: lần đầu để SQL Server biên dịch sẵn kế hoạch thực thi,
       lần sau mới đo, trước đó xóa bộ đệm dữ liệu (CHECKPOINT + DBCC DROPCLEANBUFFERS).
     - Thao tác ghi chạy trong BEGIN TRAN ... ROLLBACK: dữ liệu không đổi, đo lại vẫn như cũ.
     - Chỉ số chính: logical reads (số trang 8 KB đọc); CPU và thời gian để tham khảo.
     - Bản gốc RDM GĐ1 (Q1.2, Q3.5, Q4.2, Q5.1A, Q5.2A, Q6.1A, Q6.2A) chạy trực tiếp để đối chứng.
   Kết quả lưu vào bảng KQ_DO_HIEU_NANG (không thuộc thiết kế, chỉ để so sánh 2 lần đo).
   Mẹo: bật Query > Query Options > Results > "Discard results after execution" cho đỡ
   hàng chục bảng kết quả; chạy xong tắt lại rồi chạy riêng câu SELECT cuối file.
   ===================================================================== */
USE FitLifeHub;
SET NOCOUNT ON;

DECLARE @GiaiDoan NVARCHAR(20) = N'Sau tối ưu';          -- lần 2 đổi thành N'Sau tối ưu'

IF OBJECT_ID(N'KQ_DO_HIEU_NANG') IS NULL
    CREATE TABLE KQ_DO_HIEU_NANG (
        GiaiDoan NVARCHAR(20), STT INT, Ma VARCHAR(10), KichBan VARCHAR(5), Loai NVARCHAR(4),
        MoTa NVARCHAR(150), LogicalReads BIGINT, CPU_ms INT, ThoiGian_ms INT,
        Loi NVARCHAR(400), ThoiDiemDo DATETIME2(0) DEFAULT SYSDATETIME());
DELETE KQ_DO_HIEU_NANG WHERE GiaiDoan = @GiaiDoan;

/* ------------------------------ Tham số (chọn từ dữ liệu) ------------------------------ */
DECLARE @Now DATETIME2(0) = SYSDATETIME();
DECLARE @Hom DATE = CAST(@Now AS DATE);
DECLARE @Ngay DATE = '2026-12-06';   -- ngày báo cáo giữ đúng như lần đo Baseline (07/12) để so sánh
DECLARE @MaCN CHAR(4) = 'CN01';
DECLARE @Nam SMALLINT = YEAR(DATEADD(MONTH, -1, @Hom)), @Thang TINYINT = MONTH(DATEADD(MONTH, -1, @Hom));  -- tháng trước
DECLARE @TuNam DATE = DATEFROMPARTS(@Nam, 1, 1), @DenThang DATE = DATEADD(MONTH, 1, DATEFROMPARTS(@Nam, @Thang, 1));
DECLARE @Tu DATE = DATEADD(DAY, -30, @Hom), @Den DATE = @Hom;                  -- 30 ngày gần nhất
DECLARE @NgayHL DATE = DATEADD(DAY, 1, @Hom);

-- KB-01..04: một gói PT còn hạn, còn buổi, có lịch Đã đặt cách hiện tại hơn 13 giờ
DECLARE @MaHD INT, @STT TINYINT, @MaHV INT, @MaHLV CHAR(6), @MaLichHuy INT, @MaCua CHAR(6),
        @NgayTapMoi DATE, @GioMoi TIME(0), @MaLichGhi INT, @MaHLVGhi CHAR(6), @MaLichDG INT, @MaHVDG INT,
        @MaNVBan CHAR(6), @MaGoi CHAR(4), @MaSP1 CHAR(5), @MaSP2 CHAR(5), @MaCNMoi CHAR(4);

SELECT TOP (1) @MaHD = g.MaHD, @STT = g.STT, @MaHV = g.MaHV, @MaHLV = p.MaHLVPhuTrach, @MaLichHuy = f.MaLichHen
FROM   GOI_DA_MUA g
JOIN   GOI_PT_DA_MUA p ON p.MaHD = g.MaHD AND p.STT = g.STT
CROSS APPLY (SELECT TOP (1) l.MaLichHen FROM LICH_HEN_PT l
             WHERE l.MaHD = g.MaHD AND l.STT = g.STT AND l.TrangThai = N'Đã đặt'
               AND DATEADD(MINUTE, DATEDIFF(MINUTE, '00:00', l.GioBatDau), CAST(l.NgayTap AS DATETIME2(0))) > DATEADD(HOUR, 13, @Now)
             ORDER BY l.NgayTap, l.GioBatDau) f
WHERE  g.LoaiGoi = N'PT 1-1' AND @Hom BETWEEN g.NgayBatDau AND g.NgayHetHan AND p.MaHLVPhuTrach IS NOT NULL
  AND  (SELECT COUNT(*) FROM LICH_HEN_PT x WHERE x.MaHD = g.MaHD AND x.STT = g.STT AND x.TrangThai <> N'Đã hủy') < p.TongSoBuoi
ORDER BY g.MaHD;

CREATE TABLE #Suat (NgayTap DATE, GioBatDau TIME(0), GioKetThuc TIME(0), MaCN CHAR(4));
INSERT #Suat EXEC usp_XemSuatTrong @MaHD, @STT;
SELECT TOP (1) @NgayTapMoi = NgayTap, @GioMoi = GioBatDau FROM #Suat ORDER BY NgayTap, GioBatDau;

SELECT TOP (1) @MaCua = c.MaCua
FROM   CUA_KIEM_SOAT c JOIN CHI_NHANH cn ON cn.MaCN = c.MaCN
WHERE  c.TrangThaiHoatDong = N'Hoạt động' AND cn.TrangThai = N'Hoạt động'
  AND  EXISTS (SELECT 1 FROM GOI_DA_MUA g WHERE g.MaHV = @MaHV AND g.LoaiGoi = c.Khu
                 AND @Hom BETWEEN g.NgayBatDau AND g.NgayHetHan)
ORDER BY c.MaCua;

SELECT TOP (1) @MaLichGhi = MaLichHen, @MaHLVGhi = MaHLV FROM LICH_HEN_PT
WHERE  NgayTap = @Ngay AND TrangThai = N'Đã hoàn thành' AND DiemDanhGia IS NULL ORDER BY MaLichHen;
SELECT TOP (1) @MaLichDG = MaLichHen, @MaHVDG = MaHV FROM LICH_HEN_PT
WHERE  NgayTap BETWEEN DATEADD(DAY, -6, @Hom) AND @Hom AND TrangThai = N'Đã hoàn thành' AND DiemDanhGia IS NULL
ORDER BY MaLichHen;

SELECT TOP (1) @MaNVBan = nv.MaNV FROM NHAN_VIEN nv
JOIN   LICH_SU_CONG_TAC ls ON ls.MaNV = nv.MaNV AND ls.MaCN = @MaCN AND ls.NgayKetThuc IS NULL AND ls.NgayBatDau <= @Hom
WHERE  nv.ChucVu IN (N'Lễ tân', N'Nhân viên bán hàng') ORDER BY nv.MaNV;
SELECT TOP (1) @MaGoi = MaGoi FROM DANH_MUC_GOI WHERE LoaiGoi = N'Gym' ORDER BY ThoiHanThang, MaGoi;
SELECT @MaSP1 = MAX(IIF(rn = 1, MaSP, NULL)), @MaSP2 = MAX(IIF(rn = 2, MaSP, NULL))
FROM  (SELECT MaSP, ROW_NUMBER() OVER (ORDER BY MaSP) AS rn FROM TON_KHO WHERE MaCN = @MaCN AND SoLuongTon >= 5) x;
SELECT TOP (1) @MaCNMoi = MaCN FROM CHI_NHANH
WHERE  MaCN <> (SELECT MaCN FROM LICH_SU_CONG_TAC WHERE MaNV = @MaHLV AND NgayKetThuc IS NULL) ORDER BY MaCN;

PRINT CONCAT(N'Tham số: MaHV=', @MaHV, N', MaHD=', @MaHD, N', STT=', @STT, N', MaHLV=', @MaHLV,
             N', MaCua=', @MaCua, N', LichHuy=', @MaLichHuy, N', SuatMoi=', @NgayTapMoi, N' ', @GioMoi,
             N', LichGhi=', @MaLichGhi, N', LichDanhGia=', @MaLichDG, N', NVBan=', @MaNVBan,
             N', Goi=', @MaGoi, N', SP=', @MaSP1, N'/', @MaSP2, N', MaCN=', @MaCN, N', CNMoi=', @MaCNMoi,
             N', Ngay=', @Ngay, N', Thang=', @Thang, N'/', @Nam);

/* ------------------------------ Danh sách thao tác cần đo ------------------------------ */
CREATE TABLE #KB (STT INT IDENTITY, Ma VARCHAR(10), KichBan VARCHAR(5), Loai NVARCHAR(4), MoTa NVARCHAR(150),
                  ChuanBi NVARCHAR(MAX) NULL, Lenh NVARCHAR(MAX));
DECLARE @GioHang NVARCHAR(400) = N'DECLARE @G GioHang;
INSERT @G (STT, LoaiDong, MaGoi, MaSP, SoLuong) VALUES (1, N''Gói'', @MaGoi, NULL, 1),
       (2, N''Sản phẩm'', NULL, @MaSP1, 2), (3, N''Sản phẩm'', NULL, @MaSP2, 1);
';

INSERT #KB (Ma, KichBan, Loai, MoTa, ChuanBi, Lenh) VALUES
-- KB-01
('Q1.1',  'KB-01', N'GHI', N'Check-in tại cửa (kiểm tra quyền + ghi lượt)', NULL,
 N'EXEC usp_CheckIn @MaHV, @MaCua;'),
('Q1.2',  'KB-01', N'ĐỌC', N'Kiểm tra quyền vào – bản gốc RDM (qua HOA_DON)', NULL,
 N'SELECT TOP (1) 1 AS HopLe
   FROM CUA_KIEM_SOAT c JOIN CHI_NHANH cn ON cn.MaCN = c.MaCN
   JOIN HOA_DON hd ON hd.MaHV = @MaHV
   JOIN CT_HOA_DON ct ON ct.MaHD = hd.MaHD AND ct.LoaiDong = N''Gói''
   JOIN GOI_DA_MUA g ON g.MaHD = ct.MaHD AND g.STT = ct.STT
   JOIN DANH_MUC_GOI dm ON dm.MaGoi = g.MaGoi AND dm.LoaiGoi = c.Khu
   WHERE c.MaCua = @MaCua AND c.TrangThaiHoatDong = N''Hoạt động'' AND cn.TrangThai = N''Hoạt động''
     AND @Hom BETWEEN g.NgayBatDau AND g.NgayHetHan OPTION (RECOMPILE);'),
('Q1.3',  'KB-01', N'GHI', N'Check-out (ghi giờ ra lượt đang mở)',
 N'INSERT INTO LUOT_CHECK_IN (MaHV, MaCua, MaCN, ThoiGianVao)
   SELECT @MaHV, MaCua, MaCN, DATEADD(HOUR, -1, @Now) FROM CUA_KIEM_SOAT WHERE MaCua = @MaCua;',
 N'EXEC usp_CheckOut @MaHV;'),
-- KB-02
('Q2.1',  'KB-02', N'ĐỌC', N'Xem suất trống của HLV trong 14 ngày', NULL, N'EXEC usp_XemSuatTrong @MaHD, @STT;'),
('Q2.2',  'KB-02', N'GHI', N'Đặt một suất PT', NULL, N'EXEC usp_DatLichPT @MaHD, @STT, @MaHV, @NgayTapMoi, @GioMoi;'),
('Q2.3',  'KB-02', N'GHI', N'Hội viên hủy lịch PT', NULL, N'EXEC usp_HuyLichPT @MaLichHuy, N''Hội viên'';'),
('Q2.4',  'KB-02', N'GHI', N'Đổi lịch PT (hủy cũ + đặt mới)', NULL, N'EXEC usp_DoiLichPT @MaLichHuy, @NgayTapMoi, @GioMoi;'),
('Q2.5',  'KB-02', N'ĐỌC', N'HLV xem lịch dạy trong ngày', NULL, N'EXEC usp_LichDayHLV @MaHLV, @Ngay;'),
('Q2.6',  'KB-02', N'GHI', N'HLV ghi Đã hoàn thành (kiểm tra check-in khớp)',
 N'ALTER TABLE LICH_HEN_PT DISABLE TRIGGER ALL;  -- chỉ trong bước chuẩn bị, ROLLBACK sẽ hoàn lại
   UPDATE LICH_HEN_PT SET TrangThai = N''Đã đặt'' WHERE MaLichHen = @MaLichGhi;
   ALTER TABLE LICH_HEN_PT ENABLE TRIGGER ALL;',
 N'EXEC usp_GhiKetQuaBuoiPT @MaLichGhi, @MaHLVGhi, N''Đã hoàn thành'';'),
('Q2.7',  'KB-02', N'GHI', N'Hội viên đánh giá buổi PT', NULL, N'EXEC usp_DanhGiaBuoiPT @MaLichDG, @MaHVDG, 5, N''Tốt'';'),
('Q2.8',  'KB-02', N'GHI', N'Job 23:59 chốt lịch Đã đặt của ngày', NULL, N'EXEC usp_ChotLichPTCuoiNgay @Hom;'),
-- KB-03
('Q3.1',  'KB-03', N'ĐỌC', N'Kiểm tra nhân viên, tồn kho, báo giá giỏ hàng', NULL,
 @GioHang + N'EXEC usp_BaoGiaGioHang @MaCN, @MaNVBan, @MaHV, @G;'),
('Q3.2',  'KB-03', N'GHI', N'Thanh toán: hóa đơn, gói, tồn kho, điểm, hạng, thống kê', NULL,
 @GioHang + N'EXEC usp_ThanhToan @MaCN, @MaNVBan, @MaHV, N''Tiền mặt'', NULL, @G;'),
('Q3.3',  'KB-03', N'ĐỌC', N'Hội viên xem hạng, điểm, gói, số buổi PT còn lại', NULL, N'EXEC usp_XemHangVaGoi @MaHV;'),
('Q3.4',  'KB-03', N'GHI', N'Job đầu ngày đối soát chi tiêu 12 tháng, xét hạng', NULL, N'EXEC usp_XetHangDauNgay;'),
('Q3.5',  'KB-03', N'ĐỌC', N'Xét hạng kiểu cũ: cộng hóa đơn 12 tháng (bản gốc)', NULL,
 N'SELECT hv.MaHV, x.Tong, hg.TenHang FROM HOI_VIEN hv
   CROSS APPLY (SELECT ISNULL(SUM(TongTienThanhToan), 0) AS Tong FROM HOA_DON
                WHERE MaHV = hv.MaHV AND ThoiDiemLap >= DATEADD(MONTH, -12, @Now)) x
   CROSS APPLY (SELECT TOP (1) TenHang FROM HANG WHERE NguongChiTieuToiThieu <= x.Tong
                ORDER BY NguongChiTieuToiThieu DESC) hg
   WHERE hv.MaHV = @MaHV OPTION (RECOMPILE);'),
-- KB-04
('Q4.1a', 'KB-04', N'ĐỌC', N'Lịch hẹn PT sắp tới của hội viên', NULL, N'EXEC usp_LichPTSapToi @MaHV;'),
('Q4.1b', 'KB-04', N'ĐỌC', N'Lịch sử buổi PT của hội viên', NULL, N'EXEC usp_LichSuBuoiPT @MaHV;'),
('Q4.1c', 'KB-04', N'ĐỌC', N'50 lượt check-in gần nhất', NULL, N'EXEC usp_LichSuCheckIn @MaHV;'),
('Q4.2',  'KB-04', N'ĐỌC', N'Lịch PT của hội viên – bản gốc RDM (qua HOA_DON)', NULL,
 N'SELECT l.MaLichHen, l.NgayTap, l.GioBatDau, l.MaCN, l.MaHLV, l.TrangThai
   FROM HOA_DON hd
   JOIN CT_HOA_DON ct ON ct.MaHD = hd.MaHD AND ct.LoaiDong = N''Gói''
   JOIN GOI_PT_DA_MUA p ON p.MaHD = ct.MaHD AND p.STT = ct.STT
   JOIN LICH_HEN_PT l ON l.MaHD = p.MaHD AND l.STT = p.STT
   WHERE hd.MaHV = @MaHV ORDER BY l.NgayTap DESC, l.GioBatDau DESC OPTION (RECOMPILE);'),
('Q4.3',  'KB-04', N'ĐỌC', N'Tra cứu hóa đơn của hội viên trong 90 ngày', NULL,
 N'DECLARE @TuNgay DATE = DATEADD(DAY, -90, @Hom); EXEC usp_TraCuuHoaDon @TuNgay, @Hom, @MaHV;'),
('Q4.4',  'KB-04', N'ĐỌC', N'Job đầu ngày: danh sách nhắc gia hạn', NULL, N'EXEC usp_NhacGiaHan;'),
-- KB-05
('Q5.1A', 'KB-05', N'ĐỌC', N'Check-in trong ngày theo giờ – bản gốc (qua CUA_KIEM_SOAT)', NULL,
 N'SELECT DATEPART(HOUR, ci.ThoiGianVao) AS Gio, ci.MaHV, hv.HoTen, COUNT(*) AS SoLuot
   FROM LUOT_CHECK_IN ci JOIN CUA_KIEM_SOAT c ON c.MaCua = ci.MaCua JOIN HOI_VIEN hv ON hv.MaHV = ci.MaHV
   WHERE c.MaCN = @MaCN AND ci.ThoiGianVao >= @Ngay AND ci.ThoiGianVao < DATEADD(DAY, 1, @Ngay)
   GROUP BY DATEPART(HOUR, ci.ThoiGianVao), ci.MaHV, hv.HoTen ORDER BY Gio, ci.MaHV OPTION (RECOMPILE);'),
('Q5.1B', 'KB-05', N'ĐỌC', N'Check-in trong ngày theo giờ (LUOT_CHECK_IN.MaCN)', NULL, N'EXEC usp_CheckInTrongNgay @MaCN, @Ngay;'),
('Q5.2A', 'KB-05', N'ĐỌC', N'Tỷ lệ lấp đầy theo giờ – bản gốc (quét LUOT_CHECK_IN)', NULL,
 N'SELECT h.Gio, COUNT(DISTINCT ci.MaHV) AS SoHoiVienCoMat,
          CAST(COUNT(DISTINCT ci.MaHV) * 100.0 / cn.SucChua AS DECIMAL(5, 2)) AS TyLeLapDay
   FROM CHI_NHANH cn
   CROSS JOIN (VALUES (5),(6),(7),(8),(9),(10),(11),(12),(13),(14),(15),(16),(17),(18),(19),(20),(21)) h(Gio)
   CROSS APPLY (SELECT DATEADD(HOUR, h.Gio, CAST(@Ngay AS DATETIME2(0))) AS HS,
                       DATEADD(HOUR, h.Gio + 1, CAST(@Ngay AS DATETIME2(0))) AS HE) w
   LEFT JOIN CUA_KIEM_SOAT c ON c.MaCN = cn.MaCN
   LEFT JOIN LUOT_CHECK_IN ci ON ci.MaCua = c.MaCua AND ci.ThoiGianVao >= @Ngay AND ci.ThoiGianVao < w.HE
                             AND (ci.ThoiGianRa IS NULL OR ci.ThoiGianRa > w.HS)
   WHERE cn.MaCN = @MaCN GROUP BY h.Gio, cn.SucChua ORDER BY h.Gio OPTION (RECOMPILE);'),
('Q5.2B', 'KB-05', N'ĐỌC', N'Tỷ lệ lấp đầy theo giờ (bảng tổng hợp)', NULL, N'EXEC usp_TyLeLapDay @MaCN, @Ngay;'),
('Q5.3',  'KB-05', N'GHI', N'Job nạp THONG_KE_LAP_DAY_GIO (12 CN x 17 giờ)', NULL, N'EXEC usp_NapThongKeLapDay @Ngay;'),
-- KB-06
('Q6.1A', 'KB-06', N'ĐỌC', N'Doanh thu tháng/quý/năm – bản gốc (cộng HOA_DON)', NULL,
 N'SELECT YEAR(ThoiDiemLap) AS Nam, DATEPART(QUARTER, ThoiDiemLap) AS Quy, MONTH(ThoiDiemLap) AS Thang,
          COUNT(*) AS SoHoaDon, SUM(TongTienThanhToan) AS DoanhThu
   FROM HOA_DON
   WHERE MaCN = @MaCN AND ThoiDiemLap >= DATEFROMPARTS(@Nam, 1, 1) AND ThoiDiemLap < DATEFROMPARTS(@Nam + 1, 1, 1)
   GROUP BY GROUPING SETS ((YEAR(ThoiDiemLap), DATEPART(QUARTER, ThoiDiemLap), MONTH(ThoiDiemLap)),
                           (YEAR(ThoiDiemLap), DATEPART(QUARTER, ThoiDiemLap)), (YEAR(ThoiDiemLap)))
   OPTION (RECOMPILE);'),
('Q6.1B', 'KB-06', N'ĐỌC', N'Doanh thu tháng/quý/năm (bảng tổng hợp)', NULL, N'EXEC usp_DoanhThuChiNhanh @MaCN, @Nam;'),
('Q6.2A', 'KB-06', N'ĐỌC', N'So sánh doanh thu 12 chi nhánh – bản gốc (cộng HOA_DON)', NULL,
 N'WITH dt AS (SELECT cn.MaCN, cn.TenCN, ISNULL(SUM(hd.TongTienThanhToan), 0) AS DoanhThu
               FROM CHI_NHANH cn LEFT JOIN HOA_DON hd ON hd.MaCN = cn.MaCN
                                  AND hd.ThoiDiemLap >= @TuNam AND hd.ThoiDiemLap < @DenThang
               GROUP BY cn.MaCN, cn.TenCN)
   SELECT MaCN, TenCN, DoanhThu, RANK() OVER (ORDER BY DoanhThu DESC) AS Hang,
          SUM(DoanhThu) OVER () AS TongHeThong,
          CAST(DoanhThu * 100.0 / NULLIF(SUM(DoanhThu) OVER (), 0) AS DECIMAL(5, 2)) AS TyTrong
   FROM dt ORDER BY Hang OPTION (RECOMPILE);'),
('Q6.2B', 'KB-06', N'ĐỌC', N'So sánh doanh thu 12 chi nhánh (bảng tổng hợp)', NULL, N'EXEC usp_SoSanhDoanhThu @Nam, 1, @Thang;'),
('Q6.3',  'KB-06', N'ĐỌC', N'Top 10 sản phẩm bán chạy tại chi nhánh (30 ngày)', NULL, N'EXEC usp_SanPhamBanChay @MaCN, @Tu, @Den;'),
('Q6.4',  'KB-06', N'ĐỌC', N'Top 5 gói doanh thu cao nhất 6 tháng', NULL, N'EXEC usp_GoiDoanhThuCao;'),
('Q6.5',  'KB-06', N'ĐỌC', N'Phân bổ hội viên theo hạng', NULL, N'EXEC usp_PhanBoHang;'),
('Q6.6',  'KB-06', N'GHI', N'Job cuối tháng nạp THONG_KE_DOANH_THU_THANG', NULL, N'EXEC usp_NapThongKeDoanhThu @Nam, @Thang;'),
-- KB-07
('Q7.1',  'KB-07', N'ĐỌC', N'Chi nhánh công tác của nhân viên tại một ngày', NULL, N'EXEC usp_ChiNhanhCuaNV @MaHLV, @Hom;'),
('Q7.2',  'KB-07', N'ĐỌC', N'Kiểm tra trước khi điều chuyển', NULL, N'EXEC usp_KiemTraDieuChuyen @MaHLV, @NgayHL;'),
('Q7.3',  'KB-07', N'GHI', N'Điều chuyển HLV (đóng kỳ, mở kỳ, hủy lịch PT)', NULL, N'EXEC usp_DieuChuyenNV @MaHLV, @MaCNMoi, @NgayHL;'),
('Q7.4',  'KB-07', N'GHI', N'Thêm mức lương, hoa hồng mới', NULL, N'EXEC usp_ThemMucLuong @MaHLV, @NgayHL, 15000000, 0.1;'),
('Q7.5',  'KB-07', N'ĐỌC', N'Hoa hồng PT theo HLV, chi nhánh trong tháng', NULL, N'EXEC usp_HoaHongPT @Nam, @Thang;'),
('Q7.6',  'KB-07', N'ĐỌC', N'Hiệu suất HLV theo chi nhánh trong tháng', NULL, N'EXEC usp_HieuSuatHLV @Nam, @Thang;'),
('Q7.7',  'KB-07', N'ĐỌC', N'Báo cáo điều chuyển nhân sự trong tháng', NULL, N'EXEC usp_BaoCaoDieuChuyen @Nam, @Thang;'),
-- KB-08
('Q8.1',  'KB-08', N'ĐỌC', N'Báo cáo tồn kho chi nhánh', NULL, N'EXEC usp_BaoCaoTonKho @MaCN;'),
('Q8.2',  'KB-08', N'GHI', N'Nhập hàng', NULL, N'EXEC usp_NhapHang @MaCN, @MaSP1, 20;'),
('Q8.3',  'KB-08', N'GHI', N'Tạm đóng chi nhánh, hủy lịch PT chưa diễn ra', NULL, N'EXEC usp_DoiTrangThaiChiNhanh @MaCN, N''Tạm đóng'';');

/* ------------------------------ Vòng đo ------------------------------ */
DECLARE @P NVARCHAR(MAX) = N'@Now DATETIME2(0), @Hom DATE, @Ngay DATE, @MaCN CHAR(4), @Nam SMALLINT, @Thang TINYINT,
  @TuNam DATE, @DenThang DATE, @Tu DATE, @Den DATE, @NgayHL DATE, @MaHD INT, @STT TINYINT, @MaHV INT, @MaHLV CHAR(6),
  @MaLichHuy INT, @MaCua CHAR(6), @NgayTapMoi DATE, @GioMoi TIME(0), @MaLichGhi INT, @MaHLVGhi CHAR(6),
  @MaLichDG INT, @MaHVDG INT, @MaNVBan CHAR(6), @MaGoi CHAR(4), @MaSP1 CHAR(5), @MaSP2 CHAR(5), @MaCNMoi CHAR(4)';
DECLARE @i INT = 1, @Max INT = (SELECT MAX(STT) FROM #KB), @Lan INT, @Ma VARCHAR(10), @Loai NVARCHAR(4),
        @ChuanBi NVARCHAR(MAX), @Lenh NVARCHAR(MAX), @Sql NVARCHAR(MAX),
        @r0 BIGINT, @c0 INT, @t0 DATETIME2(7), @r1 BIGINT, @c1 INT, @ms INT;

WHILE @i <= @Max
BEGIN
    SELECT @Ma = Ma, @Loai = Loai, @ChuanBi = ChuanBi, @Lenh = Lenh FROM #KB WHERE STT = @i;
    SET @Lan = 0;
    WHILE @Lan < 2                      -- lần 0: chạy nóng (biên dịch kế hoạch); lần 1: đo
    BEGIN
        BEGIN TRY
            IF @Lan = 1 BEGIN CHECKPOINT; DBCC DROPCLEANBUFFERS WITH NO_INFOMSGS; END
            IF @Loai = N'GHI' BEGIN TRAN;
            IF @ChuanBi IS NOT NULL
                EXEC sp_executesql @ChuanBi, @P, @Now, @Hom, @Ngay, @MaCN, @Nam, @Thang, @TuNam, @DenThang, @Tu, @Den,
                     @NgayHL, @MaHD, @STT, @MaHV, @MaHLV, @MaLichHuy, @MaCua, @NgayTapMoi, @GioMoi, @MaLichGhi, @MaHLVGhi,
                     @MaLichDG, @MaHVDG, @MaNVBan, @MaGoi, @MaSP1, @MaSP2, @MaCNMoi;

            SELECT @r0 = logical_reads, @c0 = cpu_time FROM sys.dm_exec_requests WHERE session_id = @@SPID;
            SET @t0 = SYSDATETIME();
            EXEC sp_executesql @Lenh, @P, @Now, @Hom, @Ngay, @MaCN, @Nam, @Thang, @TuNam, @DenThang, @Tu, @Den,
                 @NgayHL, @MaHD, @STT, @MaHV, @MaHLV, @MaLichHuy, @MaCua, @NgayTapMoi, @GioMoi, @MaLichGhi, @MaHLVGhi,
                 @MaLichDG, @MaHVDG, @MaNVBan, @MaGoi, @MaSP1, @MaSP2, @MaCNMoi;
            SET @ms = DATEDIFF(MILLISECOND, @t0, SYSDATETIME());
            SELECT @r1 = logical_reads, @c1 = cpu_time FROM sys.dm_exec_requests WHERE session_id = @@SPID;

            IF @@TRANCOUNT > 0 ROLLBACK;
            IF @Lan = 1
                INSERT KQ_DO_HIEU_NANG (GiaiDoan, STT, Ma, KichBan, Loai, MoTa, LogicalReads, CPU_ms, ThoiGian_ms)
                SELECT @GiaiDoan, STT, Ma, KichBan, Loai, MoTa, @r1 - @r0, @c1 - @c0, @ms FROM #KB WHERE STT = @i;
        END TRY
        BEGIN CATCH
            IF @@TRANCOUNT > 0 ROLLBACK;
            IF @Lan = 1
                INSERT KQ_DO_HIEU_NANG (GiaiDoan, STT, Ma, KichBan, Loai, MoTa, Loi)
                SELECT @GiaiDoan, STT, Ma, KichBan, Loai, MoTa, ERROR_MESSAGE() FROM #KB WHERE STT = @i;
        END CATCH;
        SET @Lan = @Lan + 1;
    END
    SET @i = @i + 1;
END

DROP TABLE #KB, #Suat;
PRINT N'Đo xong. Chạy câu SELECT bên dưới để xem kết quả.';
GO

/* ------------------------------ Kết quả: chụp bảng này ------------------------------ */
SELECT Ma, KichBan, Loai, MoTa, LogicalReads, CPU_ms, ThoiGian_ms, Loi
FROM   KQ_DO_HIEU_NANG WHERE GiaiDoan = N'Baseline' ORDER BY STT;   -- lần 2: N'Sau tối ưu'

/* So sánh 2 lần đo (dùng sau khi đã đo lần 2):
SELECT b.Ma, b.MoTa, b.LogicalReads AS Reads_Truoc, s.LogicalReads AS Reads_Sau,
       b.ThoiGian_ms AS ms_Truoc, s.ThoiGian_ms AS ms_Sau
FROM   KQ_DO_HIEU_NANG b
JOIN   KQ_DO_HIEU_NANG s ON s.STT = b.STT AND s.GiaiDoan = N'Sau tối ưu'
WHERE  b.GiaiDoan = N'Baseline' ORDER BY b.STT;
*/
