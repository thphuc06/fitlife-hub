/* =====================================================================
   03_triggers.sql  –  Nhóm 3: ràng buộc liên dòng, liên bảng, bất biến (theo thiết kế của Kiệt)
   13 nhóm trigger (17 đối tượng trigger vì một số nhóm áp lên nhiều bảng).
   - Chỉ kiểm tra, không tự cộng/trừ dữ liệu: vi phạm thì ROLLBACK và báo lỗi (THROW 51xxx).
   - Xử lý tập hợp qua inserted/deleted, không dùng con trỏ.
   - Chỉ kiểm tra dữ liệu ghi mới, không kiểm tra lại dữ liệu đã sinh ở 05_seed.
   - Không có trigger trên LUOT_CHECK_IN để giữ tốc độ check-in (VĐ1).
   Chạy sau 02_constraints.sql.
   ===================================================================== */
USE FitLifeHub;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

/* ---------- 1. CHI_NHANH: quản lý phải đang công tác tại chính chi nhánh (BR-CN-07) ----------
   Chỉ kiểm tra khi đổi MaQuanLy trên chi nhánh đã có: lúc mới tạo chi nhánh, kỳ công tác của quản lý
   chưa thể tồn tại (LICH_SU_CONG_TAC.MaCN tham chiếu CHI_NHANH). */
CREATE OR ALTER TRIGGER trg_CHI_NHANH_QuanLy ON CHI_NHANH AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT UPDATE(MaQuanLy) RETURN;
    IF EXISTS (SELECT 1 FROM inserted i
               WHERE NOT EXISTS (SELECT 1 FROM LICH_SU_CONG_TAC ls
                                 WHERE ls.MaNV = i.MaQuanLy AND ls.MaCN = i.MaCN AND ls.NgayKetThuc IS NULL))
    BEGIN
        ROLLBACK;
        THROW 51001, N'Quản lý phải đang có kỳ công tác chưa kết thúc tại chính chi nhánh (BR-CN-07).', 1;
    END
END;
GO

/* ---------- 2. Phân cấp nhân viên rời nhau (BR-CN-09): NHAN_VIEN, HLV, QUAN_LY ---------- */
CREATE OR ALTER TRIGGER trg_HLV_PhanCap ON HLV AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM inserted i JOIN NHAN_VIEN nv ON nv.MaNV = i.MaNV
               WHERE nv.ChucVu <> N'HLV' OR EXISTS (SELECT 1 FROM QUAN_LY q WHERE q.MaNV = i.MaNV))
    BEGIN
        ROLLBACK;
        THROW 51002, N'Nhân viên trong HLV phải có chức vụ HLV và không thuộc QUAN_LY (BR-CN-09).', 1;
    END
END;
GO

CREATE OR ALTER TRIGGER trg_QUAN_LY_PhanCap ON QUAN_LY AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM inserted i JOIN NHAN_VIEN nv ON nv.MaNV = i.MaNV
               WHERE nv.ChucVu <> N'Quản lý' OR EXISTS (SELECT 1 FROM HLV h WHERE h.MaNV = i.MaNV))
    BEGIN
        ROLLBACK;
        THROW 51003, N'Nhân viên trong QUAN_LY phải có chức vụ Quản lý và không thuộc HLV (BR-CN-09).', 1;
    END
END;
GO

CREATE OR ALTER TRIGGER trg_NHAN_VIEN_PhanCap ON NHAN_VIEN AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT UPDATE(ChucVu) RETURN;
    IF EXISTS (SELECT 1 FROM inserted i
               WHERE (i.ChucVu <> N'HLV'     AND EXISTS (SELECT 1 FROM HLV h     WHERE h.MaNV = i.MaNV))
                  OR (i.ChucVu <> N'Quản lý' AND EXISTS (SELECT 1 FROM QUAN_LY q WHERE q.MaNV = i.MaNV)))
    BEGIN
        ROLLBACK;
        THROW 51004, N'Không đổi chức vụ trái với bảng HLV/QUAN_LY hiện có (BR-CN-09).', 1;
    END
END;
GO

/* ---------- 3. HLV luôn có ít nhất 1 chuyên môn (BR-CN-29) ---------- */
CREATE OR ALTER TRIGGER trg_HLV_CHUYEN_MON_ToiThieu ON HLV_CHUYEN_MON AFTER DELETE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM deleted d
               WHERE EXISTS (SELECT 1 FROM HLV h WHERE h.MaNV = d.MaHLV)
                 AND NOT EXISTS (SELECT 1 FROM HLV_CHUYEN_MON c WHERE c.MaHLV = d.MaHLV))
    BEGIN
        ROLLBACK;
        THROW 51005, N'Không xóa chuyên môn cuối cùng của HLV (BR-CN-29).', 1;
    END
END;
GO

/* ---------- 4. LICH_SU_CONG_TAC: không chồng kỳ (BR-CN-13); không đóng kỳ của quản lý đang đứng tên (BR-CN-07, 15) ---------- */
CREATE OR ALTER TRIGGER trg_LICH_SU_CONG_TAC_KiemTra ON LICH_SU_CONG_TAC AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM inserted i
               JOIN LICH_SU_CONG_TAC x ON x.MaNV = i.MaNV AND x.NgayBatDau <> i.NgayBatDau
               WHERE x.NgayBatDau <= ISNULL(i.NgayKetThuc, '99991231')
                 AND i.NgayBatDau <= ISNULL(x.NgayKetThuc, '99991231'))
    BEGIN
        ROLLBACK;
        THROW 51006, N'Hai kỳ công tác của cùng nhân viên bị chồng ngày (BR-CN-13).', 1;
    END
    IF EXISTS (SELECT 1 FROM inserted i
               JOIN deleted d ON d.MaNV = i.MaNV AND d.NgayBatDau = i.NgayBatDau
               WHERE d.NgayKetThuc IS NULL AND i.NgayKetThuc IS NOT NULL
                 AND EXISTS (SELECT 1 FROM CHI_NHANH cn WHERE cn.MaQuanLy = i.MaNV AND cn.MaCN = i.MaCN))
    BEGIN
        ROLLBACK;
        THROW 51007, N'Không đóng kỳ công tác của quản lý đang đứng tên chi nhánh khi chưa có người thay (BR-CN-07, 15).', 1;
    END
END;
GO

/* ---------- 5. Chỉ HLV có tỷ lệ hoa hồng (BR-CN-19) ---------- */
CREATE OR ALTER TRIGGER trg_LICH_SU_LUONG_HoaHong ON LICH_SU_LUONG AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM inserted i
               WHERE i.TyLeHoaHong IS NOT NULL AND NOT EXISTS (SELECT 1 FROM HLV h WHERE h.MaNV = i.MaNV))
    BEGIN
        ROLLBACK;
        THROW 51008, N'Chỉ HLV mới có tỷ lệ hoa hồng (BR-CN-19).', 1;
    END
END;
GO

/* ---------- 6. KHUNG_GIO: không chồng nhau; không sửa giờ kết thúc khi đã có ca (BR-PT-06, 07) ---------- */
CREATE OR ALTER TRIGGER trg_KHUNG_GIO_KiemTra ON KHUNG_GIO AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM inserted i
               JOIN KHUNG_GIO k ON k.GioBatDau <> i.GioBatDau
               WHERE i.GioBatDau < k.GioKetThuc AND i.GioKetThuc > k.GioBatDau)
    BEGIN
        ROLLBACK;
        THROW 51009, N'Khung giờ bị chồng lên khung giờ khác (BR-PT-06).', 1;
    END
    IF EXISTS (SELECT 1 FROM inserted i JOIN deleted d ON d.GioBatDau = i.GioBatDau
               WHERE d.GioKetThuc <> i.GioKetThuc
                 AND EXISTS (SELECT 1 FROM CA_LAM_VIEC c WHERE c.GioBatDau = i.GioBatDau))
    BEGIN
        ROLLBACK;
        THROW 51010, N'Khung giờ đã được dùng trong ca làm việc, không sửa giờ kết thúc (BR-PT-07).', 1;
    END
END;
GO

/* ---------- 7. GOI_PT khớp loại gói; không đổi LoaiGoi của gói đã bán (BR-HV-09, RB-VL-01) ---------- */
CREATE OR ALTER TRIGGER trg_GOI_PT_KiemTra ON GOI_PT AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM inserted i JOIN DANH_MUC_GOI dm ON dm.MaGoi = i.MaGoi
               WHERE dm.LoaiGoi <> N'PT 1-1')
    BEGIN
        ROLLBACK;
        THROW 51011, N'GOI_PT chỉ dành cho gói có LoaiGoi = PT 1-1 (BR-HV-09).', 1;
    END
END;
GO

CREATE OR ALTER TRIGGER trg_DANH_MUC_GOI_PT ON DANH_MUC_GOI AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT UPDATE(LoaiGoi) RETURN;
    IF EXISTS (SELECT 1 FROM inserted i JOIN deleted d ON d.MaGoi = i.MaGoi
               WHERE i.LoaiGoi <> d.LoaiGoi
                 AND EXISTS (SELECT 1 FROM GOI_DA_MUA g WHERE g.MaGoi = i.MaGoi))
    BEGIN
        ROLLBACK;
        THROW 51012, N'Không đổi loại của gói đã có người mua (RB-VL-01).', 1;
    END
END;
GO

/* ---------- 8. HOA_DON: nhân viên lập hợp lệ; hóa đơn bất biến (BR-BH-17, 18, 19) ---------- */
CREATE OR ALTER TRIGGER trg_HOA_DON_KiemTraVaBatBien ON HOA_DON AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM deleted)
    BEGIN
        ROLLBACK;
        THROW 51013, N'Hóa đơn đã ghi nhận không được sửa hoặc xóa (BR-BH-17).', 1;
    END
    IF EXISTS (SELECT 1 FROM inserted i JOIN NHAN_VIEN nv ON nv.MaNV = i.MaNV
               WHERE nv.ChucVu NOT IN (N'Lễ tân', N'Nhân viên bán hàng')
                  OR NOT EXISTS (SELECT 1 FROM LICH_SU_CONG_TAC ls
                                 WHERE ls.MaNV = i.MaNV AND ls.MaCN = i.MaCN
                                   AND CAST(i.ThoiDiemLap AS DATE) >= ls.NgayBatDau
                                   AND (ls.NgayKetThuc IS NULL OR CAST(i.ThoiDiemLap AS DATE) <= ls.NgayKetThuc)))
    BEGIN
        ROLLBACK;
        THROW 51014, N'Người lập phải là lễ tân/nhân viên bán hàng đang công tác tại chi nhánh vào ngày lập (BR-BH-18, 19).', 1;
    END
END;
GO

/* ---------- 9. CT_HOA_DON, DONG_BAN_SAN_PHAM: phân loại dòng; bất biến (BR-BH-07, 17) ---------- */
CREATE OR ALTER TRIGGER trg_CT_HOA_DON_BatBien ON CT_HOA_DON AFTER UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM deleted)
    BEGIN
        ROLLBACK;
        THROW 51015, N'Chi tiết hóa đơn đã ghi nhận không được sửa hoặc xóa (BR-BH-17).', 1;
    END
END;
GO

CREATE OR ALTER TRIGGER trg_DONG_BAN_SAN_PHAM_KiemTra ON DONG_BAN_SAN_PHAM AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM deleted)
    BEGIN
        ROLLBACK;
        THROW 51016, N'Dòng bán sản phẩm đã ghi nhận không được sửa hoặc xóa (BR-BH-17).', 1;
    END
    IF EXISTS (SELECT 1 FROM inserted i JOIN CT_HOA_DON ct ON ct.MaHD = i.MaHD AND ct.STT = i.STT
               WHERE ct.LoaiDong <> N'Sản phẩm'
                  OR EXISTS (SELECT 1 FROM GOI_DA_MUA g WHERE g.MaHD = i.MaHD AND g.STT = i.STT))
    BEGIN
        ROLLBACK;
        THROW 51017, N'Dòng bán sản phẩm phải gắn với dòng hóa đơn loại Sản phẩm (BR-BH-07).', 1;
    END
END;
GO

/* ---------- 10. GOI_DA_MUA: phân loại dòng, cột giảm chuẩn, ngày bắt đầu, không chồng gói; bất biến ---------- */
CREATE OR ALTER TRIGGER trg_GOI_DA_MUA_KiemTra ON GOI_DA_MUA AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM deleted)
    BEGIN
        ROLLBACK;
        THROW 51018, N'Gói đã mua không được sửa hoặc xóa sau khi ghi nhận (BR-BH-17).', 1;
    END
    IF EXISTS (SELECT 1 FROM inserted i
               JOIN CT_HOA_DON ct   ON ct.MaHD = i.MaHD AND ct.STT = i.STT
               JOIN HOA_DON hd      ON hd.MaHD = i.MaHD
               JOIN DANH_MUC_GOI dm ON dm.MaGoi = i.MaGoi
               WHERE ct.LoaiDong <> N'Gói'                                                       -- BR-BH-07
                  OR EXISTS (SELECT 1 FROM DONG_BAN_SAN_PHAM d WHERE d.MaHD = i.MaHD AND d.STT = i.STT)
                  OR hd.MaHV IS NULL                                                             -- BR-BH-10
                  OR i.MaHV <> hd.MaHV OR i.LoaiGoi <> dm.LoaiGoi                                -- RB-VL-01
                  OR i.NgayBatDau < CAST(hd.ThoiDiemLap AS DATE))                                -- BR-HV-06
    BEGIN
        ROLLBACK;
        THROW 51019, N'Gói đã mua không khớp hóa đơn (loại dòng, hội viên, loại gói hoặc ngày bắt đầu).', 1;
    END
    IF EXISTS (SELECT 1 FROM inserted i
               JOIN GOI_DA_MUA g ON g.MaHV = i.MaHV AND g.LoaiGoi = i.LoaiGoi
                                AND NOT (g.MaHD = i.MaHD AND g.STT = i.STT)
               WHERE i.LoaiGoi <> N'PT 1-1'
                 AND g.NgayBatDau <= i.NgayHetHan AND i.NgayBatDau <= g.NgayHetHan)
    BEGIN
        ROLLBACK;
        THROW 51020, N'Gói cùng loại của hội viên bị chồng ngày (BR-HV-08).', 1;
    END
END;
GO

/* ---------- 11. GOI_PT_DA_MUA: đúng loại PT; HLV phụ trách đang công tác, đúng chuyên môn (BR-HV-01, BR-PT-28, 38) ---------- */
CREATE OR ALTER TRIGGER trg_GOI_PT_DA_MUA_KiemTra ON GOI_PT_DA_MUA AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM inserted i JOIN GOI_DA_MUA g ON g.MaHD = i.MaHD AND g.STT = i.STT
               WHERE g.LoaiGoi <> N'PT 1-1')
    BEGIN
        ROLLBACK;
        THROW 51021, N'GOI_PT_DA_MUA chỉ dành cho gói PT 1-1 (BR-HV-01).', 1;
    END
    IF EXISTS (SELECT 1 FROM inserted i
               JOIN GOI_DA_MUA g ON g.MaHD = i.MaHD AND g.STT = i.STT
               JOIN GOI_PT gp    ON gp.MaGoi = g.MaGoi
               LEFT JOIN deleted d ON d.MaHD = i.MaHD AND d.STT = i.STT
               WHERE i.MaHLVPhuTrach IS NOT NULL
                 AND (d.MaHD IS NULL OR ISNULL(d.MaHLVPhuTrach, '') <> i.MaHLVPhuTrach)
                 AND (   NOT EXISTS (SELECT 1 FROM LICH_SU_CONG_TAC ls WHERE ls.MaNV = i.MaHLVPhuTrach AND ls.NgayKetThuc IS NULL)
                      OR NOT EXISTS (SELECT 1 FROM HLV_CHUYEN_MON cm WHERE cm.MaHLV = i.MaHLVPhuTrach AND cm.ChuyenMon = gp.ChuyenMonPT)))
    BEGIN
        ROLLBACK;
        THROW 51022, N'HLV phụ trách phải đang công tác và có chuyên môn của gói (BR-PT-28, 38).', 1;
    END
END;
GO

/* ---------- 12. LICH_HEN_PT: điều kiện đặt lịch; chuyển trạng thái; đánh giá một lần ---------- */
CREATE OR ALTER TRIGGER trg_LICH_HEN_PT_KiemTra ON LICH_HEN_PT AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    -- (1) lịch mới
    IF EXISTS (SELECT 1 FROM inserted i
               LEFT JOIN deleted d ON d.MaLichHen = i.MaLichHen
               JOIN GOI_PT_DA_MUA p ON p.MaHD = i.MaHD AND p.STT = i.STT
               JOIN GOI_DA_MUA g    ON g.MaHD = i.MaHD AND g.STT = i.STT
               JOIN GOI_PT gp       ON gp.MaGoi = g.MaGoi
               JOIN KHUNG_GIO k     ON k.GioBatDau = i.GioBatDau
               JOIN CHI_NHANH cn    ON cn.MaCN = i.MaCN
               WHERE d.MaLichHen IS NULL
                 AND (   p.MaHLVPhuTrach IS NULL OR p.MaHLVPhuTrach <> i.MaHLV                      -- BR-PT-08, 09
                      OR i.TrangThai <> N'Đã đặt'                                                   -- BR-PT-18
                      OR i.MaHV <> g.MaHV                                                           -- RB-VL-03
                      OR i.NgayTap NOT BETWEEN g.NgayBatDau AND g.NgayHetHan                        -- BR-PT-10
                      OR NOT EXISTS (SELECT 1 FROM CA_LAM_VIEC c                                    -- BR-PT-42
                                     WHERE c.MaHLV = i.MaHLV AND c.GioBatDau = i.GioBatDau AND c.Thu = i.Thu
                                       AND c.TrangThai = N'Đang nhận lịch')
                      OR NOT EXISTS (SELECT 1 FROM GOI_DA_MUA g2                                    -- BR-PT-11
                                     WHERE g2.MaHV = g.MaHV AND g2.LoaiGoi = gp.ChuyenMonPT
                                       AND i.NgayTap BETWEEN g2.NgayBatDau AND g2.NgayHetHan)
                      OR (SELECT COUNT(*) FROM LICH_HEN_PT x                                        -- BR-PT-12
                          WHERE x.MaHD = i.MaHD AND x.STT = i.STT AND x.TrangThai <> N'Đã hủy') > p.TongSoBuoi
                      OR NOT EXISTS (SELECT 1 FROM LICH_SU_CONG_TAC ls                              -- BR-PT-13
                                     WHERE ls.MaNV = i.MaHLV AND ls.MaCN = i.MaCN AND i.NgayTap >= ls.NgayBatDau
                                       AND (ls.NgayKetThuc IS NULL OR i.NgayTap <= ls.NgayKetThuc))
                      OR cn.TrangThai <> N'Hoạt động'                                               -- BR-PT-14
                      OR k.GioBatDau < cn.GioMoCua OR k.GioKetThuc > cn.GioDongCua))
    BEGIN
        ROLLBACK;
        THROW 51023, N'Lịch PT không thỏa điều kiện đặt lịch (BR-PT-08..14, 18, 42; RB-VL-03).', 1;
    END
    -- (2) chỉ đổi trạng thái từ Đã đặt (BR-PT-19)
    IF EXISTS (SELECT 1 FROM inserted i JOIN deleted d ON d.MaLichHen = i.MaLichHen
               WHERE i.TrangThai <> d.TrangThai AND d.TrangThai <> N'Đã đặt')
    BEGIN
        ROLLBACK;
        THROW 51024, N'Chỉ được đổi trạng thái của lịch đang ở trạng thái Đã đặt (BR-PT-19).', 1;
    END
    -- (3) Đã hoàn thành phải có lượt check-in khớp buổi (BR-PT-26)
    IF EXISTS (SELECT 1 FROM inserted i JOIN deleted d ON d.MaLichHen = i.MaLichHen
               JOIN KHUNG_GIO k ON k.GioBatDau = i.GioBatDau
               CROSS APPLY (SELECT DATEADD(MINUTE, DATEDIFF(MINUTE, '00:00', k.GioBatDau),  CAST(i.NgayTap AS DATETIME2(0))) AS BatDau,
                                   DATEADD(MINUTE, DATEDIFF(MINUTE, '00:00', k.GioKetThuc), CAST(i.NgayTap AS DATETIME2(0))) AS KetThuc) s
               WHERE i.TrangThai = N'Đã hoàn thành' AND d.TrangThai <> N'Đã hoàn thành'
                 AND NOT EXISTS (SELECT 1 FROM LUOT_CHECK_IN ci
                                 WHERE ci.MaHV = i.MaHV AND ci.MaCN = i.MaCN
                                   AND ci.ThoiGianVao >= CAST(i.NgayTap AS DATETIME2(0))
                                   AND ci.ThoiGianVao <= DATEADD(MINUTE, 15, s.BatDau)
                                   AND (ci.ThoiGianRa IS NULL OR ci.ThoiGianRa >= s.KetThuc)))
    BEGIN
        ROLLBACK;
        THROW 51025, N'Không có lượt check-in khớp buổi tập nên không ghi Đã hoàn thành (BR-PT-26).', 1;
    END
    -- (4) đã đánh giá thì không sửa lại (BR-PT-29)
    IF EXISTS (SELECT 1 FROM inserted i JOIN deleted d ON d.MaLichHen = i.MaLichHen
               WHERE d.DiemDanhGia IS NOT NULL
                 AND EXISTS (SELECT d.DiemDanhGia, d.NhanXet, d.ThoiDiemDanhGia
                             EXCEPT SELECT i.DiemDanhGia, i.NhanXet, i.ThoiDiemDanhGia))
    BEGIN
        ROLLBACK;
        THROW 51026, N'Buổi tập đã được đánh giá, không sửa lại đánh giá (BR-PT-29).', 1;
    END
    -- (5) lịch đã đặt không được sửa gói, hội viên, HLV, chi nhánh, giờ, ngày (VĐ5: MaCN giữ đúng lúc đặt).
    --     Muốn đổi thì hủy rồi đặt lại (usp_DoiLichPT). UPDATE() không đọc bảng nên không tốn thêm trang.
    IF UPDATE(MaHD) OR UPDATE(STT) OR UPDATE(MaHV) OR UPDATE(MaHLV) OR UPDATE(MaCN)
       OR UPDATE(GioBatDau) OR UPDATE(Thu) OR UPDATE(NgayTap) OR UPDATE(ThoiDiemDat)
        IF EXISTS (SELECT 1 FROM deleted)
        BEGIN
            ROLLBACK;
            THROW 51028, N'Không sửa thông tin cố định của lịch PT; hãy hủy và đặt lịch mới (BR-PT-13, RB-VL-03).', 1;
        END
END;
GO

/* ---------- 13. HANG: Silver ngưỡng 0, ngưỡng tăng dần Silver < Gold < Platinum (BR-BH-21) ---------- */
CREATE OR ALTER TRIGGER trg_HANG_ThuTuNguong ON HANG AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @S DECIMAL(15, 0) = (SELECT NguongChiTieuToiThieu FROM HANG WHERE TenHang = N'Silver'),
            @G DECIMAL(15, 0) = (SELECT NguongChiTieuToiThieu FROM HANG WHERE TenHang = N'Gold'),
            @P DECIMAL(15, 0) = (SELECT NguongChiTieuToiThieu FROM HANG WHERE TenHang = N'Platinum');
    IF @S <> 0 OR @G <= @S OR @P <= @G
    BEGIN
        ROLLBACK;
        THROW 51027, N'Ngưỡng hạng phải là Silver = 0 < Gold < Platinum (BR-BH-21).', 1;
    END
END;
GO

SELECT OBJECT_NAME(parent_id) AS Bang, name AS TenTrigger
FROM   sys.triggers WHERE parent_class = 1 ORDER BY Bang, TenTrigger;
GO
