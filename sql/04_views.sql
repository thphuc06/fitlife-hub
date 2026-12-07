/* =====================================================================
   04_views.sql  –  5 View báo cáo (mục 4.2 thiết kế vật lý của Kiệt)
   Người phụ trách: Phúc
   Chạy ngay sau 01_create.sql
   ===================================================================== */
USE FitLifeHub;
GO

-- KB-05: tỷ lệ lấp đầy theo giờ (CN-HV-06)
CREATE OR ALTER VIEW vw_BaoCaoLapDayTheoGio AS
SELECT t.MaCN, cn.TenCN, t.Ngay, t.Gio, t.SoLuotCheckIn, t.SoHoiVienCoMat, cn.SucChua,
       CAST(t.SoHoiVienCoMat * 100.0 / cn.SucChua AS DECIMAL(6, 2)) AS TyLeLapDay
FROM   THONG_KE_LAP_DAY_GIO t
JOIN   CHI_NHANH cn ON cn.MaCN = t.MaCN;
GO

-- KB-06: doanh thu tháng / quý / năm theo chi nhánh (CN-BH-07, CN-BH-09)
CREATE OR ALTER VIEW vw_BaoCaoDoanhThuChiNhanh AS
SELECT t.MaCN, cn.TenCN, t.Nam, (t.Thang - 1) / 3 + 1 AS Quy, t.Thang,
       t.SoHoaDon, t.TongDoanhThu, t.DoanhThuGoi, t.DoanhThuSanPham
FROM   THONG_KE_DOANH_THU_THANG t
JOIN   CHI_NHANH cn ON cn.MaCN = t.MaCN;
GO

-- KB-07: hoa hồng PT theo HLV, chi nhánh, tháng (CN-CN-07, CN-CN-08, VĐ5)
CREATE OR ALTER VIEW vw_HoaHongPTTheoChiNhanh AS
SELECT l.MaHLV, nv.HoTen, l.MaCN, YEAR(l.NgayTap) AS Nam, MONTH(l.NgayTap) AS Thang,
       COUNT(*) AS SoBuoiHoanThanh,
       SUM(CAST(r.TyLeHoaHong * ct.GiaTriThucTra / p.TongSoBuoi AS DECIMAL(18, 2))) AS HoaHong
FROM   LICH_HEN_PT l
JOIN   GOI_PT_DA_MUA p ON p.MaHD = l.MaHD AND p.STT = l.STT
JOIN   CT_HOA_DON ct   ON ct.MaHD = p.MaHD AND ct.STT = p.STT
JOIN   NHAN_VIEN nv    ON nv.MaNV = l.MaHLV
CROSS APPLY (SELECT TOP (1) ISNULL(TyLeHoaHong, 0) AS TyLeHoaHong
             FROM   LICH_SU_LUONG
             WHERE  MaNV = l.MaHLV AND NgayHieuLuc <= l.NgayTap
             ORDER BY NgayHieuLuc DESC) r
WHERE  l.TrangThai = N'Đã hoàn thành'
GROUP BY l.MaHLV, nv.HoTen, l.MaCN, YEAR(l.NgayTap), MONTH(l.NgayTap);
GO

-- KB-07: hiệu suất HLV theo chi nhánh, tháng (CN-PT-12)
CREATE OR ALTER VIEW vw_HieuSuatHLV AS
SELECT l.MaCN, l.MaHLV, nv.HoTen, YEAR(l.NgayTap) AS Nam, MONTH(l.NgayTap) AS Thang,
       SUM(CASE WHEN l.TrangThai = N'Đã hoàn thành' THEN 1 ELSE 0 END) AS BuoiDay,
       SUM(CASE WHEN l.TrangThai = N'Vắng mặt' THEN 1 ELSE 0 END)      AS VangMat,
       SUM(CASE WHEN l.TrangThai = N'Đã hủy' AND l.BenHuy = N'HLV' THEN 1 ELSE 0 END) AS HLVHuy,
       SUM(CASE WHEN l.TrangThai = N'Đã hủy' AND l.BenHuy = N'HLV'
                 AND l.ThoiDiemHuy > DATEADD(HOUR, -12, s.BatDau) THEN 1 ELSE 0 END) AS HuyMuon,
       AVG(CAST(l.DiemDanhGia AS DECIMAL(4, 2))) AS DiemDanhGiaTB
FROM   LICH_HEN_PT l
JOIN   NHAN_VIEN nv ON nv.MaNV = l.MaHLV
CROSS APPLY (SELECT DATEADD(MINUTE, DATEDIFF(MINUTE, CAST('00:00' AS TIME(0)), l.GioBatDau),
                            CAST(l.NgayTap AS DATETIME2(0))) AS BatDau) s
GROUP BY l.MaCN, l.MaHLV, nv.HoTen, YEAR(l.NgayTap), MONTH(l.NgayTap);
GO

-- KB-08: cảnh báo tồn kho dưới ngưỡng (CN-CN-16)
CREATE OR ALTER VIEW vw_CanhBaoTonKho AS
SELECT tk.MaCN, cn.TenCN, sp.MaSP, sp.TenSP, tk.SoLuongTon, tk.NguongTonToiThieu,
       IIF(tk.SoLuongTon < tk.NguongTonToiThieu, 1, 0) AS CanhBao
FROM   TON_KHO tk
JOIN   SAN_PHAM sp  ON sp.MaSP = tk.MaSP
JOIN   CHI_NHANH cn ON cn.MaCN = tk.MaCN;
GO

PRINT N'Đã tạo 5 view.';
GO
