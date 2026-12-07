/* =====================================================================
   02_constraints.sql  –  Nhóm 2: Filtered Unique Index (theo hệ thống ràng buộc của Kiệt)
   Người phụ trách: Phúc
   Chạy SAU khi đã đo baseline (09_measure.sql lần 1), vì đây là index thật
   và có thể làm thay đổi kế hoạch thực thi của truy vấn.
   ===================================================================== */
USE FitLifeHub;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- BR-PT-15, BR-PT-35 (VĐ2): một suất của HLV chỉ có tối đa 1 lịch đang giữ chỗ
-- (gồm lịch chưa hủy và lịch do HLV hủy)
CREATE UNIQUE NONCLUSTERED INDEX UX_LICH_HEN_PT_HLV_GiuCho
    ON LICH_HEN_PT (MaHLV, NgayTap, GioBatDau)
    WHERE GiuChoHLV = 1;

-- BR-PT-16: một hội viên không có 2 lịch chưa hủy cùng ngày, cùng khung giờ
CREATE UNIQUE NONCLUSTERED INDEX UX_LICH_HEN_PT_HV_Slot
    ON LICH_HEN_PT (MaHV, NgayTap, GioBatDau)
    WHERE TrangThai <> N'Đã hủy';

-- BR-CN-14: mỗi nhân viên có tối đa 1 kỳ công tác chưa kết thúc
CREATE UNIQUE NONCLUSTERED INDEX UX_LICH_SU_CONG_TAC_Mo
    ON LICH_SU_CONG_TAC (MaNV)
    WHERE NgayKetThuc IS NULL;

-- BR-BH-16: một mã giao dịch VNPay/Thẻ chỉ thuộc 1 hóa đơn (tiền mặt để NULL)
CREATE UNIQUE NONCLUSTERED INDEX UX_HOA_DON_MaGiaoDich
    ON HOA_DON (MaGiaoDich)
    WHERE MaGiaoDich IS NOT NULL;
GO

-- Kiểm tra: liệt kê 4 index vừa tạo
SELECT OBJECT_NAME(i.object_id) AS Bang, i.name AS TenIndex, i.filter_definition AS DieuKienLoc
FROM   sys.indexes i
WHERE  i.has_filter = 1
ORDER BY Bang, TenIndex;
GO
