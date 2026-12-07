/* =====================================================================
   05_seed/kiem_tra_seed.sql  –  Kiểm tra dữ liệu sau khi sinh
   Người phụ trách: Phúc
   Chạy sau seed.sql. Chụp 3 kết quả gửi vào report:
     (1) số dòng từng bảng, (2) các mục vi phạm (mong đợi = 0), (3) dung lượng.
   ===================================================================== */
USE FitLifeHub;
SET NOCOUNT ON;

-- (1) Số dòng từng bảng
SELECT t.name AS Bang, SUM(p.rows) AS SoDong
FROM   sys.tables t
JOIN   sys.partitions p ON p.object_id = t.object_id AND p.index_id IN (0, 1)
GROUP BY t.name
ORDER BY SoDong DESC;

-- (2) Kiểm tra tính đúng: mỗi dòng là số bản ghi vi phạm, mong đợi đều = 0
SELECT N'RB-VL-01: GOI_DA_MUA.MaHV khác HOA_DON.MaHV' AS KiemTra, COUNT(*) AS SoViPham
FROM   GOI_DA_MUA g JOIN HOA_DON hd ON hd.MaHD = g.MaHD
WHERE  hd.MaHV IS NULL OR g.MaHV <> hd.MaHV
UNION ALL
SELECT N'RB-VL-01: GOI_DA_MUA.LoaiGoi khác DANH_MUC_GOI.LoaiGoi', COUNT(*)
FROM   GOI_DA_MUA g JOIN DANH_MUC_GOI dm ON dm.MaGoi = g.MaGoi
WHERE  g.LoaiGoi <> dm.LoaiGoi
UNION ALL
SELECT N'RB-VL-02: LUOT_CHECK_IN.MaCN khác MaCN của cửa', COUNT(*)
FROM   LUOT_CHECK_IN ci JOIN CUA_KIEM_SOAT c ON c.MaCua = ci.MaCua
WHERE  ci.MaCN <> c.MaCN
UNION ALL
SELECT N'RB-VL-03: LICH_HEN_PT.MaHV khác chủ gói PT', COUNT(*)
FROM   LICH_HEN_PT l JOIN GOI_DA_MUA g ON g.MaHD = l.MaHD AND g.STT = l.STT
WHERE  l.MaHV <> g.MaHV
UNION ALL
SELECT N'RB-VL-04: Tổng GiaTriThucTra khác TongTienThanhToan', COUNT(*)
FROM   HOA_DON hd
JOIN  (SELECT MaHD, SUM(GiaTriThucTra) AS Tong FROM CT_HOA_DON GROUP BY MaHD) t ON t.MaHD = hd.MaHD
WHERE  t.Tong <> hd.TongTienThanhToan
UNION ALL
SELECT N'RB-VL-05: Bảng doanh thu tháng lệch HOA_DON', COUNT(*)
FROM   THONG_KE_DOANH_THU_THANG t
JOIN  (SELECT MaCN, YEAR(ThoiDiemLap) AS Nam, MONTH(ThoiDiemLap) AS Thang, SUM(TongTienThanhToan) AS Tong
       FROM HOA_DON GROUP BY MaCN, YEAR(ThoiDiemLap), MONTH(ThoiDiemLap)) h
       ON h.MaCN = t.MaCN AND h.Nam = t.Nam AND h.Thang = t.Thang
WHERE  h.Tong <> t.TongDoanhThu
UNION ALL
SELECT N'BR-HV-08: Gói cùng loại (không phải PT) chồng ngày', COUNT(*)
FROM   GOI_DA_MUA a JOIN GOI_DA_MUA b
       ON a.MaHV = b.MaHV AND a.LoaiGoi = b.LoaiGoi AND a.LoaiGoi <> N'PT 1-1'
      AND (a.MaHD < b.MaHD) AND a.NgayBatDau <= b.NgayHetHan AND b.NgayBatDau <= a.NgayHetHan
UNION ALL
SELECT N'BR-PT-15: HLV bị giữ 2 lịch cùng suất', COUNT(*)
FROM  (SELECT MaHLV, NgayTap, GioBatDau FROM LICH_HEN_PT WHERE GiuChoHLV = 1
       GROUP BY MaHLV, NgayTap, GioBatDau HAVING COUNT(*) > 1) x
UNION ALL
SELECT N'BR-PT-16: Hội viên có 2 lịch chưa hủy cùng giờ', COUNT(*)
FROM  (SELECT MaHV, NgayTap, GioBatDau FROM LICH_HEN_PT WHERE TrangThai <> N'Đã hủy'
       GROUP BY MaHV, NgayTap, GioBatDau HAVING COUNT(*) > 1) x
UNION ALL
SELECT N'BR-PT-12: Gói PT có số lịch chưa hủy vượt tổng số buổi', COUNT(*)
FROM   GOI_PT_DA_MUA p
WHERE  (SELECT COUNT(*) FROM LICH_HEN_PT l WHERE l.MaHD = p.MaHD AND l.STT = p.STT
                                          AND l.TrangThai <> N'Đã hủy') > p.TongSoBuoi
UNION ALL
SELECT N'BR-PT-10: Ngày tập ngoài hạn gói PT', COUNT(*)
FROM   LICH_HEN_PT l JOIN GOI_DA_MUA g ON g.MaHD = l.MaHD AND g.STT = l.STT
WHERE  l.NgayTap NOT BETWEEN g.NgayBatDau AND g.NgayHetHan
UNION ALL
SELECT N'BR-PT-13: HLV không công tác tại chi nhánh vào ngày tập', COUNT(*)
FROM   LICH_HEN_PT l
WHERE  NOT EXISTS (SELECT 1 FROM LICH_SU_CONG_TAC ls
                   WHERE ls.MaNV = l.MaHLV AND ls.MaCN = l.MaCN AND l.NgayTap >= ls.NgayBatDau
                     AND (ls.NgayKetThuc IS NULL OR l.NgayTap <= ls.NgayKetThuc))
UNION ALL
SELECT N'BR-PT-26: Buổi Đã hoàn thành không có check-in khớp', COUNT(*)
FROM   LICH_HEN_PT l
JOIN   KHUNG_GIO k ON k.GioBatDau = l.GioBatDau
CROSS APPLY (SELECT DATEADD(MINUTE, DATEDIFF(MINUTE, CAST('00:00' AS TIME(0)), k.GioBatDau),  CAST(l.NgayTap AS DATETIME2(0))) AS BatDau,
                    DATEADD(MINUTE, DATEDIFF(MINUTE, CAST('00:00' AS TIME(0)), k.GioKetThuc), CAST(l.NgayTap AS DATETIME2(0))) AS KetThuc) s
WHERE  l.TrangThai = N'Đã hoàn thành'
  AND  NOT EXISTS (SELECT 1 FROM LUOT_CHECK_IN ci
                   WHERE ci.MaHV = l.MaHV AND ci.MaCN = l.MaCN
                     AND ci.ThoiGianVao >= CAST(l.NgayTap AS DATETIME2(0))
                     AND ci.ThoiGianVao <= DATEADD(MINUTE, 15, s.BatDau)
                     AND (ci.ThoiGianRa IS NULL OR ci.ThoiGianRa >= s.KetThuc))
UNION ALL
SELECT N'BR-HV-12: Lượt check-in không có gói cùng loại khu còn hạn', COUNT(*)
FROM   LUOT_CHECK_IN ci JOIN CUA_KIEM_SOAT c ON c.MaCua = ci.MaCua
WHERE  NOT EXISTS (SELECT 1 FROM GOI_DA_MUA g
                   WHERE g.MaHV = ci.MaHV AND g.LoaiGoi = c.Khu
                     AND CAST(ci.ThoiGianVao AS DATE) BETWEEN g.NgayBatDau AND g.NgayHetHan);

-- Tỷ lệ tham khảo
-- trong 360 ngày gần nhất (không tính hôm nay)
SELECT CAST(COUNT(*) / 360.0 AS DECIMAL(10, 0)) AS LuotCheckInTrungBinhNgay,
       CAST(SUM(IIF(DATEPART(HOUR, ThoiGianVao) BETWEEN 17 AND 19, 1, 0)) * 100.0 / COUNT(*) AS DECIMAL(5, 2)) AS PhanTram17h20h
FROM   LUOT_CHECK_IN
WHERE  ThoiGianVao >= DATEADD(DAY, -360, CAST(SYSDATETIME() AS DATE))
  AND  ThoiGianVao <  CAST(SYSDATETIME() AS DATE);

SELECT GioiTinh, COUNT(*) AS SoHoiVien FROM HOI_VIEN GROUP BY GioiTinh;
SELECT DiemDanhGia, COUNT(*) AS SoBuoi FROM LICH_HEN_PT WHERE DiemDanhGia IS NOT NULL GROUP BY DiemDanhGia;

SELECT TenHang, COUNT(*) AS SoHoiVien FROM HOI_VIEN GROUP BY TenHang;

-- (3) Dung lượng CSDL
EXEC sp_spaceused;
