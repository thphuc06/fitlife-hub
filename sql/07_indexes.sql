/* =====================================================================
   07_indexes.sql – Chỉ mục phụ (nonclustered) theo đề xuất của Tú
   (tab "Đề xuất chỉ mục", đã chỉnh theo review 08/12).
   Chạy sau 01..06 và sau khi đã đo baseline (09_measure.sql, @GiaiDoan = N'Baseline').
   Khóa chính có sẵn từ 01_create.sql; 4 chỉ mục UX_ (filtered unique) có sẵn từ 02_constraints.sql.
   Không tạo chỉ mục cho CA_LAM_VIEC (bảng nhỏ, PK đã có MaHLV đứng đầu).
   ===================================================================== */
USE FitLifeHub;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;   -- bắt buộc khi chạy bằng sqlcmd (chỉ mục lọc UX_); SSMS mặc định đã ON
SET NOCOUNT ON;
GO

/* ---------- LUOT_CHECK_IN (ghi ~25.000 lượt/ngày: chỉ giữ 2 chỉ mục) ---------- */
-- Q1.3 check-out, Q2.6, Q2.8 khớp check-in buổi PT, Q4.1c lịch sử, Q4.4 chăm sóc (VĐ1, VĐ2)
DROP INDEX IF EXISTS IX_LUOT_CHECK_IN_MaHV_ThoiGianVao ON LUOT_CHECK_IN;
CREATE NONCLUSTERED INDEX IX_LUOT_CHECK_IN_MaHV_ThoiGianVao
    ON LUOT_CHECK_IN (MaHV, ThoiGianVao DESC) INCLUDE (MaCN, ThoiGianRa);

-- Q5.1, Q5.2, Q5.3 báo cáo theo chi nhánh và giờ (VĐ3). Không INCLUDE ThoiGianRa
-- để check-out chỉ phải sửa một chỉ mục.
DROP INDEX IF EXISTS IX_LUOT_CHECK_IN_MaCN_ThoiGianVao ON LUOT_CHECK_IN;
CREATE NONCLUSTERED INDEX IX_LUOT_CHECK_IN_MaCN_ThoiGianVao
    ON LUOT_CHECK_IN (MaCN, ThoiGianVao) INCLUDE (MaHV);
GO

/* ---------- HOA_DON ---------- */
-- Q1.2, Q3.4, Q3.5, Q4.2, Q4.3: hóa đơn và chi tiêu 12 tháng của một hội viên (VĐ4)
DROP INDEX IF EXISTS IX_HOA_DON_MaHV_ThoiDiemLap ON HOA_DON;
CREATE NONCLUSTERED INDEX IX_HOA_DON_MaHV_ThoiDiemLap
    ON HOA_DON (MaHV, ThoiDiemLap) INCLUDE (TongTienThanhToan);

-- Q4.3, Q6.3: hóa đơn của chi nhánh theo khoảng ngày; Q6.4, Q6.6 quét chỉ mục này
-- (đủ MaHD, ThoiDiemLap) thay vì quét cả bảng
DROP INDEX IF EXISTS IX_HOA_DON_MaCN_ThoiDiemLap ON HOA_DON;
CREATE NONCLUSTERED INDEX IX_HOA_DON_MaCN_ThoiDiemLap
    ON HOA_DON (MaCN, ThoiDiemLap);
GO

/* ---------- GOI_DA_MUA ---------- */
-- Q1.1 check-in, Q2.2 gói nền khi đặt PT, Q3.2 gia hạn nối tiếp, Q3.3, Q4.4b (VĐ1, VĐ4)
DROP INDEX IF EXISTS IX_GOI_DA_MUA_MaHV_LoaiGoi_NgayHetHan ON GOI_DA_MUA;
CREATE NONCLUSTERED INDEX IX_GOI_DA_MUA_MaHV_LoaiGoi_NgayHetHan
    ON GOI_DA_MUA (MaHV, LoaiGoi, NgayHetHan) INCLUDE (NgayBatDau);
GO

/* ---------- LICH_HEN_PT ---------- */
-- Q2.2, Q2.4, Q3.3, Q4.2: đếm và liệt kê lịch của một gói PT; chỉ mục cho FK (MaHD, STT)
DROP INDEX IF EXISTS IX_LICH_HEN_PT_MaHD_STT ON LICH_HEN_PT;
CREATE NONCLUSTERED INDEX IX_LICH_HEN_PT_MaHD_STT
    ON LICH_HEN_PT (MaHD, STT) INCLUDE (TrangThai);

-- Q4.1a, Q4.1b: lịch sắp tới và lịch sử của hội viên (cần cả lịch đã hủy nên không dùng UX_..._HV_Slot)
DROP INDEX IF EXISTS IX_LICH_HEN_PT_MaHV_NgayTap ON LICH_HEN_PT;
CREATE NONCLUSTERED INDEX IX_LICH_HEN_PT_MaHV_NgayTap
    ON LICH_HEN_PT (MaHV, NgayTap DESC) INCLUDE (TrangThai, GioBatDau);

-- Q2.8 job chốt lịch 23:59, Q8.3 hủy lịch khi đóng chi nhánh.
-- Q7.5, Q7.6 (báo cáo tháng) không dùng: thiếu cột, tra ngược tốn hơn quét bảng.
DROP INDEX IF EXISTS IX_LICH_HEN_PT_NgayTap ON LICH_HEN_PT;
CREATE NONCLUSTERED INDEX IX_LICH_HEN_PT_NgayTap
    ON LICH_HEN_PT (NgayTap) INCLUDE (TrangThai, MaCN);
GO

/* ---------- Kiểm tra: chỉ mục phụ và dung lượng sau khi tạo ---------- */
SELECT t.name AS Bang, i.name AS ChiMuc, i.is_unique AS Unique_, i.filter_definition AS DieuKienLoc,
       SUM(ps.used_page_count) AS SoTrang,
       CAST(SUM(ps.used_page_count) * 8 / 1024.0 AS DECIMAL(8, 1)) AS DungLuongMB
FROM   sys.indexes i
JOIN   sys.tables  t ON t.object_id = i.object_id
JOIN   sys.dm_db_partition_stats ps ON ps.object_id = i.object_id AND ps.index_id = i.index_id
WHERE  i.type_desc = 'NONCLUSTERED' AND (i.name LIKE 'IX[_]%' OR i.name LIKE 'UX[_]%')
GROUP BY t.name, i.name, i.is_unique, i.filter_definition
ORDER BY t.name, i.name;
GO