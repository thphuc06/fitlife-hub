/* =====================================================================
   01_create.sql  –  Tạo CSDL FitLifeHub (27 bảng)
   Người phụ trách: Phúc
   Nội dung: 25 miền giá trị (CREATE TYPE) + PK, FK, NOT NULL, DEFAULT, UNIQUE, CHECK
             (Nhóm 1 trong hệ thống ràng buộc của Kiệt).
   Chưa có: Filtered Unique Index, Trigger (02, 03) và index của Tú (07)
             -> đây là trạng thái BASELINE.
   Thứ tự chạy: 01_create -> 04_views -> 05_seed -> 09_measure (baseline)
                -> 02, 03, 07 -> 09_measure (sau)
   Yêu cầu: SQL Server 2022 trở lên (dùng GENERATE_SERIES, GREATEST, LEAST).
   ===================================================================== */
USE master;
GO
IF DB_ID(N'FitLifeHub') IS NOT NULL
BEGIN
    ALTER DATABASE FitLifeHub SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
    DROP DATABASE FitLifeHub;
END
GO
CREATE DATABASE FitLifeHub;
GO
ALTER DATABASE FitLifeHub SET RECOVERY SIMPLE;   -- nạp dữ liệu lớn nhanh hơn
GO
USE FitLifeHub;
GO

/* ---------- Miền giá trị (domain): kiểu bí danh, dùng làm kiểu cột ----------
   Kiểu bí danh không gắn được CHECK nên ràng buộc miền giá trị khai báo bằng CHECK trên bảng. */
CREATE TYPE Branch_IDs       FROM CHAR(4);
CREATE TYPE Employee_IDs     FROM CHAR(6);
CREATE TYPE Member_IDs       FROM INT;
CREATE TYPE Invoice_Numbers  FROM INT;
CREATE TYPE Auto_Numbers     FROM INT;
CREATE TYPE Package_IDs      FROM CHAR(4);
CREATE TYPE Product_IDs      FROM CHAR(5);
CREATE TYPE Gate_IDs         FROM CHAR(6);
CREATE TYPE Line_Numbers     FROM TINYINT;
CREATE TYPE Person_Names     FROM NVARCHAR(50);
CREATE TYPE Descriptions     FROM NVARCHAR(100);
CREATE TYPE Addresses        FROM NVARCHAR(200);
CREATE TYPE Phone_Numbers    FROM VARCHAR(11);
CREATE TYPE Citizen_IDs      FROM CHAR(12);
CREATE TYPE Email_Addresses  FROM VARCHAR(100);
CREATE TYPE Short_Labels     FROM NVARCHAR(10);
CREATE TYPE Category_Labels  FROM NVARCHAR(30);
CREATE TYPE Money_Amounts    FROM DECIMAL(12,0);
CREATE TYPE Total_Amounts    FROM DECIMAL(15,0);
CREATE TYPE Rates            FROM DECIMAL(5,4);
CREATE TYPE Quantities       FROM INT;
CREATE TYPE Session_Counts   FROM SMALLINT;
CREATE TYPE Small_Numbers    FROM TINYINT;
CREATE TYPE Transaction_IDs  FROM VARCHAR(50);
CREATE TYPE Comments         FROM NVARCHAR(500);
GO

/* ---------- Mã hóa đơn: cấp bằng SEQUENCE (SP thanh toán lấy NEXT VALUE) ---------- */
CREATE SEQUENCE seq_MaHD AS INT START WITH 1 INCREMENT BY 1;
GO

/* =========================== M1 – Vận hành chi nhánh =========================== */
CREATE TABLE TIEN_ICH (
    TenTienIch  Category_Labels NOT NULL,
    CONSTRAINT PK_TIEN_ICH PRIMARY KEY (TenTienIch),
    CONSTRAINT CK_TIEN_ICH_Ten CHECK (TenTienIch IN (N'Gym', N'Yoga', N'GroupX', N'Spa', N'Sauna'))
);

CREATE TABLE NHAN_VIEN (
    MaNV         Employee_IDs       NOT NULL,
    HoTen        Person_Names        NOT NULL,
    SoDienThoai  Phone_Numbers   NOT NULL,
    CCCD         Citizen_IDs       NOT NULL,
    NgaySinh     DATE          NOT NULL,
    GioiTinh     Short_Labels     NOT NULL,
    NgayVaoLam   DATE          NOT NULL,
    ChucVu       Category_Labels  NOT NULL,
    CONSTRAINT PK_NHAN_VIEN PRIMARY KEY (MaNV),
    CONSTRAINT UQ_NHAN_VIEN_CCCD UNIQUE (CCCD),
    CONSTRAINT CK_NHAN_VIEN_MaNV   CHECK (MaNV LIKE 'NV[0-9][0-9][0-9][0-9]'),
    CONSTRAINT CK_NHAN_VIEN_SDT    CHECK (SoDienThoai NOT LIKE '%[^0-9]%' AND LEN(SoDienThoai) BETWEEN 10 AND 11),
    CONSTRAINT CK_NHAN_VIEN_CCCD   CHECK (CCCD NOT LIKE '%[^0-9]%'),
    CONSTRAINT CK_NHAN_VIEN_GioiTinh CHECK (GioiTinh IN (N'Nam', N'Nữ')),
    CONSTRAINT CK_NHAN_VIEN_ChucVu CHECK (ChucVu IN (N'HLV', N'Quản lý', N'Lễ tân', N'Nhân viên bán hàng'))
);

CREATE TABLE QUAN_LY (
    MaNV  Employee_IDs NOT NULL,
    CONSTRAINT PK_QUAN_LY PRIMARY KEY (MaNV),
    CONSTRAINT FK_QUAN_LY_NV FOREIGN KEY (MaNV) REFERENCES NHAN_VIEN (MaNV)
);

CREATE TABLE HLV (
    MaNV      Employee_IDs       NOT NULL,
    ChungChi  Descriptions      NULL,
    CapBac    Category_Labels  NULL,
    CONSTRAINT PK_HLV PRIMARY KEY (MaNV),
    CONSTRAINT FK_HLV_NV FOREIGN KEY (MaNV) REFERENCES NHAN_VIEN (MaNV)
);

CREATE TABLE HLV_CHUYEN_MON (
    MaHLV      Employee_IDs      NOT NULL,
    ChuyenMon  Category_Labels NOT NULL,
    CONSTRAINT PK_HLV_CHUYEN_MON PRIMARY KEY (MaHLV, ChuyenMon),
    CONSTRAINT FK_HLVCM_HLV FOREIGN KEY (MaHLV) REFERENCES HLV (MaNV),
    CONSTRAINT CK_HLVCM_ChuyenMon CHECK (ChuyenMon IN (N'Gym', N'Yoga'))
);

CREATE TABLE CHI_NHANH (
    MaCN         Branch_IDs       NOT NULL,
    TenCN        Descriptions      NOT NULL,
    DiaChi       Addresses       NOT NULL,
    SoDienThoai  Phone_Numbers   NOT NULL,
    GioMoCua     TIME(0)       NOT NULL,
    GioDongCua   TIME(0)       NOT NULL,
    SucChua      Quantities           NOT NULL,
    TrangThai    Category_Labels  NOT NULL CONSTRAINT DF_CHI_NHANH_TrangThai DEFAULT N'Hoạt động',
    MaQuanLy     Employee_IDs       NOT NULL,
    CONSTRAINT PK_CHI_NHANH PRIMARY KEY (MaCN),
    CONSTRAINT UQ_CHI_NHANH_QuanLy UNIQUE (MaQuanLy),
    CONSTRAINT FK_CHI_NHANH_QL FOREIGN KEY (MaQuanLy) REFERENCES QUAN_LY (MaNV),
    CONSTRAINT CK_CHI_NHANH_MaCN  CHECK (MaCN LIKE 'CN[0-9][0-9]'),
    CONSTRAINT CK_CHI_NHANH_SDT   CHECK (SoDienThoai NOT LIKE '%[^0-9]%' AND LEN(SoDienThoai) BETWEEN 10 AND 11),
    CONSTRAINT CK_CHI_NHANH_Gio   CHECK (GioDongCua > GioMoCua),
    CONSTRAINT CK_CHI_NHANH_SucChua CHECK (SucChua > 0),
    CONSTRAINT CK_CHI_NHANH_TrangThai CHECK (TrangThai IN (N'Hoạt động', N'Tạm đóng'))
);

CREATE TABLE CN_TIEN_ICH (
    MaCN        Branch_IDs      NOT NULL,
    TenTienIch  Category_Labels NOT NULL,
    CONSTRAINT PK_CN_TIEN_ICH PRIMARY KEY (MaCN, TenTienIch),
    CONSTRAINT FK_CNTI_CN FOREIGN KEY (MaCN) REFERENCES CHI_NHANH (MaCN),
    CONSTRAINT FK_CNTI_TI FOREIGN KEY (TenTienIch) REFERENCES TIEN_ICH (TenTienIch)
);

CREATE TABLE LICH_SU_CONG_TAC (
    MaNV         Employee_IDs NOT NULL,
    NgayBatDau   DATE    NOT NULL,
    MaCN         Branch_IDs NOT NULL,
    NgayKetThuc  DATE    NULL,
    CONSTRAINT PK_LICH_SU_CONG_TAC PRIMARY KEY (MaNV, NgayBatDau),
    CONSTRAINT FK_LSCT_NV FOREIGN KEY (MaNV) REFERENCES NHAN_VIEN (MaNV),
    CONSTRAINT FK_LSCT_CN FOREIGN KEY (MaCN) REFERENCES CHI_NHANH (MaCN),
    CONSTRAINT CK_LSCT_Ngay CHECK (NgayKetThuc IS NULL OR NgayKetThuc >= NgayBatDau)
);

CREATE TABLE LICH_SU_LUONG (
    MaNV         Employee_IDs        NOT NULL,
    NgayHieuLuc  DATE           NOT NULL,
    LuongCoBan   Money_Amounts    NOT NULL,
    TyLeHoaHong  Rates          NULL,
    CONSTRAINT PK_LICH_SU_LUONG PRIMARY KEY (MaNV, NgayHieuLuc),
    CONSTRAINT FK_LSL_NV FOREIGN KEY (MaNV) REFERENCES NHAN_VIEN (MaNV),
    CONSTRAINT CK_LSL_Luong CHECK (LuongCoBan > 0),
    CONSTRAINT CK_LSL_HoaHong CHECK (TyLeHoaHong IS NULL OR (TyLeHoaHong >= 0 AND TyLeHoaHong < 1))
);

CREATE TABLE SAN_PHAM (
    MaSP           Product_IDs        NOT NULL,
    TenSP          Descriptions       NOT NULL,
    Loai           Category_Labels   NOT NULL,
    DonViTinh      Category_Labels   NOT NULL,
    GiaBanHienTai  Money_Amounts    NOT NULL,
    CONSTRAINT PK_SAN_PHAM PRIMARY KEY (MaSP),
    CONSTRAINT CK_SAN_PHAM_MaSP CHECK (MaSP LIKE 'SP[0-9][0-9][0-9]'),
    CONSTRAINT CK_SAN_PHAM_Gia  CHECK (GiaBanHienTai >= 0)
);

CREATE TABLE TON_KHO (
    MaCN               Branch_IDs NOT NULL,
    MaSP               Product_IDs NOT NULL,
    SoLuongTon         Quantities     NOT NULL CONSTRAINT DF_TON_KHO_SoLuong DEFAULT 0,
    NguongTonToiThieu  Quantities     NOT NULL CONSTRAINT DF_TON_KHO_Nguong DEFAULT 0,
    CONSTRAINT PK_TON_KHO PRIMARY KEY (MaCN, MaSP),
    CONSTRAINT FK_TK_CN FOREIGN KEY (MaCN) REFERENCES CHI_NHANH (MaCN),
    CONSTRAINT FK_TK_SP FOREIGN KEY (MaSP) REFERENCES SAN_PHAM (MaSP),
    CONSTRAINT CK_TK_SoLuong CHECK (SoLuongTon >= 0),
    CONSTRAINT CK_TK_Nguong  CHECK (NguongTonToiThieu >= 0)
);

/* =========================== M4 (trước) – Hạng =========================== */
CREATE TABLE HANG (
    TenHang                Short_Labels      NOT NULL,
    NguongChiTieuToiThieu  Total_Amounts      NOT NULL,
    TyLeGiamGia            Rates          NOT NULL,
    CONSTRAINT PK_HANG PRIMARY KEY (TenHang),
    CONSTRAINT UQ_HANG_Nguong UNIQUE (NguongChiTieuToiThieu),
    CONSTRAINT CK_HANG_Ten    CHECK (TenHang IN (N'Silver', N'Gold', N'Platinum')),
    CONSTRAINT CK_HANG_Nguong CHECK (NguongChiTieuToiThieu >= 0),
    CONSTRAINT CK_HANG_TyLe   CHECK (TyLeGiamGia >= 0 AND TyLeGiamGia < 1)
);

/* =========================== M2 – Hội viên và ra vào =========================== */
CREATE TABLE HOI_VIEN (
    MaHV                Member_IDs IDENTITY(1, 1) NOT NULL,
    HoTen               Person_Names         NOT NULL,
    SoDienThoai         Phone_Numbers    NOT NULL,
    Email               Email_Addresses   NULL,
    CCCD                Citizen_IDs        NOT NULL,
    GioiTinh            Short_Labels      NOT NULL,
    NgaySinh            DATE           NOT NULL,
    NgayDangKy          DATE           NOT NULL CONSTRAINT DF_HOI_VIEN_NgayDK DEFAULT CAST(SYSDATETIME() AS DATE),
    DiemLoyaltyHienCo   Quantities            NOT NULL CONSTRAINT DF_HOI_VIEN_Diem DEFAULT 0,
    TongChiTieu12Thang  Total_Amounts      NOT NULL CONSTRAINT DF_HOI_VIEN_ChiTieu DEFAULT 0,
    TenHang             Short_Labels      NOT NULL CONSTRAINT DF_HOI_VIEN_Hang DEFAULT N'Silver',
    CONSTRAINT PK_HOI_VIEN PRIMARY KEY (MaHV),
    CONSTRAINT UQ_HOI_VIEN_SDT  UNIQUE (SoDienThoai),
    CONSTRAINT UQ_HOI_VIEN_CCCD UNIQUE (CCCD),
    CONSTRAINT FK_HOI_VIEN_HANG FOREIGN KEY (TenHang) REFERENCES HANG (TenHang),
    CONSTRAINT CK_HOI_VIEN_SDT   CHECK (SoDienThoai NOT LIKE '%[^0-9]%' AND LEN(SoDienThoai) BETWEEN 10 AND 11),
    CONSTRAINT CK_HOI_VIEN_CCCD  CHECK (CCCD NOT LIKE '%[^0-9]%'),
    CONSTRAINT CK_HOI_VIEN_Email CHECK (Email IS NULL OR Email LIKE '%_@_%._%'),
    CONSTRAINT CK_HOI_VIEN_GioiTinh CHECK (GioiTinh IN (N'Nam', N'Nữ')),
    CONSTRAINT CK_HOI_VIEN_Diem  CHECK (DiemLoyaltyHienCo >= 0 AND TongChiTieu12Thang >= 0)
);

CREATE TABLE DANH_MUC_GOI (
    MaGoi          Package_IDs         NOT NULL,
    TenGoi         Descriptions       NOT NULL,
    ThoiHanThang   Small_Numbers         NOT NULL,
    GiaBanHienTai  Money_Amounts    NOT NULL,
    LoaiGoi        Short_Labels      NOT NULL,
    CONSTRAINT PK_DANH_MUC_GOI PRIMARY KEY (MaGoi),
    CONSTRAINT CK_DMG_MaGoi   CHECK (MaGoi LIKE 'G[0-9][0-9][0-9]'),
    CONSTRAINT CK_DMG_LoaiGoi CHECK (LoaiGoi IN (N'Gym', N'Yoga', N'PT 1-1', N'Spa')),
    CONSTRAINT CK_DMG_ThoiHan CHECK (ThoiHanThang > 0),
    CONSTRAINT CK_DMG_Gia     CHECK (GiaBanHienTai >= 0)
);

CREATE TABLE GOI_PT (
    MaGoi        Package_IDs       NOT NULL,
    SoBuoiPT     Session_Counts      NOT NULL,
    ChuyenMonPT  Category_Labels NOT NULL,
    CONSTRAINT PK_GOI_PT PRIMARY KEY (MaGoi),
    CONSTRAINT FK_GOI_PT_DMG FOREIGN KEY (MaGoi) REFERENCES DANH_MUC_GOI (MaGoi),
    CONSTRAINT CK_GOI_PT_SoBuoi CHECK (SoBuoiPT > 0),
    CONSTRAINT CK_GOI_PT_ChuyenMon CHECK (ChuyenMonPT IN (N'Gym', N'Yoga'))
);

CREATE TABLE CUA_KIEM_SOAT (
    MaCua              Gate_IDs        NOT NULL,
    TenCua             Descriptions      NOT NULL,
    ViTri              Descriptions      NULL,
    Khu                Category_Labels  NOT NULL,
    TrangThaiHoatDong  Category_Labels  NOT NULL CONSTRAINT DF_CUA_TrangThai DEFAULT N'Hoạt động',
    MaCN               Branch_IDs       NOT NULL,
    CONSTRAINT PK_CUA_KIEM_SOAT PRIMARY KEY (MaCua),
    CONSTRAINT FK_CUA_CN FOREIGN KEY (MaCN) REFERENCES CHI_NHANH (MaCN),
    CONSTRAINT FK_CUA_CNTI FOREIGN KEY (MaCN, Khu) REFERENCES CN_TIEN_ICH (MaCN, TenTienIch),   -- BR-HV-11
    CONSTRAINT CK_CUA_Khu CHECK (Khu IN (N'Gym', N'Yoga', N'Spa')),
    CONSTRAINT CK_CUA_TrangThai CHECK (TrangThaiHoatDong IN (N'Hoạt động', N'Ngừng'))
);

/* =========================== M3 – Dịch vụ PT (khung giờ, ca) =========================== */
CREATE TABLE KHUNG_GIO (
    GioBatDau   TIME(0) NOT NULL,
    GioKetThuc  TIME(0) NOT NULL,
    CONSTRAINT PK_KHUNG_GIO PRIMARY KEY (GioBatDau),
    CONSTRAINT CK_KHUNG_GIO_60 CHECK (DATEDIFF(MINUTE, GioBatDau, GioKetThuc) = 60)
);

CREATE TABLE CA_LAM_VIEC (
    MaHLV      Employee_IDs      NOT NULL,
    GioBatDau  TIME(0)      NOT NULL,
    Thu        Small_Numbers       NOT NULL,          -- 2 = Thứ 2 ... 8 = Chủ nhật
    TrangThai  Category_Labels NOT NULL CONSTRAINT DF_CA_TrangThai DEFAULT N'Đang nhận lịch',
    CONSTRAINT PK_CA_LAM_VIEC PRIMARY KEY (MaHLV, GioBatDau, Thu),
    CONSTRAINT FK_CA_HLV FOREIGN KEY (MaHLV) REFERENCES HLV (MaNV),
    CONSTRAINT FK_CA_KG  FOREIGN KEY (GioBatDau) REFERENCES KHUNG_GIO (GioBatDau),
    CONSTRAINT CK_CA_Thu CHECK (Thu BETWEEN 2 AND 8),
    CONSTRAINT CK_CA_TrangThai CHECK (TrangThai IN (N'Đang nhận lịch', N'Ngừng'))
);

/* =========================== M4 – Bán hàng =========================== */
CREATE TABLE HOA_DON (
    MaHD                 Invoice_Numbers            NOT NULL CONSTRAINT DF_HOA_DON_MaHD DEFAULT (NEXT VALUE FOR seq_MaHD),
    MaCN                 Branch_IDs        NOT NULL,
    MaNV                 Employee_IDs        NOT NULL,
    MaHV                 Member_IDs            NULL,              -- NULL = khách vãng lai
    ThoiDiemLap          DATETIME2(0)   NOT NULL,
    TyLeGiamGia          Rates          NOT NULL CONSTRAINT DF_HOA_DON_TyLe DEFAULT 0,
    TongTienThanhToan    Total_Amounts      NOT NULL,
    PhuongThucThanhToan  Short_Labels      NOT NULL,
    MaGiaoDich           Transaction_IDs    NULL,
    CONSTRAINT PK_HOA_DON PRIMARY KEY (MaHD),
    CONSTRAINT FK_HD_CN FOREIGN KEY (MaCN) REFERENCES CHI_NHANH (MaCN),
    CONSTRAINT FK_HD_NV FOREIGN KEY (MaNV) REFERENCES NHAN_VIEN (MaNV),
    CONSTRAINT FK_HD_HV FOREIGN KEY (MaHV) REFERENCES HOI_VIEN (MaHV),
    CONSTRAINT CK_HD_Tong  CHECK (TongTienThanhToan >= 0),
    CONSTRAINT CK_HD_TyLe  CHECK (TyLeGiamGia >= 0 AND TyLeGiamGia < 1),
    CONSTRAINT CK_HD_VangLai CHECK (MaHV IS NOT NULL OR TyLeGiamGia = 0),
    CONSTRAINT CK_HD_PhuongThuc CHECK (PhuongThucThanhToan IN (N'Tiền mặt', N'VNPay', N'Thẻ')),
    CONSTRAINT CK_HD_MaGiaoDich CHECK ((PhuongThucThanhToan = N'Tiền mặt' AND MaGiaoDich IS NULL)
                                    OR (PhuongThucThanhToan IN (N'VNPay', N'Thẻ') AND MaGiaoDich IS NOT NULL))
);

CREATE TABLE CT_HOA_DON (
    MaHD           Invoice_Numbers            NOT NULL,
    STT            Line_Numbers        NOT NULL,
    DonGia         Money_Amounts    NOT NULL,
    LoaiDong       Short_Labels      NOT NULL,
    GiaTriThucTra  Total_Amounts      NOT NULL,     -- cột mới (BR-BH-31, RB-VL-04)
    CONSTRAINT PK_CT_HOA_DON PRIMARY KEY (MaHD, STT),
    CONSTRAINT FK_CTHD_HD FOREIGN KEY (MaHD) REFERENCES HOA_DON (MaHD),
    CONSTRAINT CK_CTHD_DonGia CHECK (DonGia >= 0),
    CONSTRAINT CK_CTHD_GiaTri CHECK (GiaTriThucTra >= 0),
    CONSTRAINT CK_CTHD_LoaiDong CHECK (LoaiDong IN (N'Gói', N'Sản phẩm'))
);

CREATE TABLE GOI_DA_MUA (
    MaHD        Invoice_Numbers          NOT NULL,
    STT         Line_Numbers      NOT NULL,
    MaGoi       Package_IDs       NOT NULL,
    MaHV        Member_IDs          NOT NULL,          -- cột mới (RB-VL-01)
    LoaiGoi     Short_Labels    NOT NULL,          -- cột mới (RB-VL-01)
    NgayBatDau  DATE         NOT NULL,
    NgayHetHan  DATE         NOT NULL,
    CONSTRAINT PK_GOI_DA_MUA PRIMARY KEY (MaHD, STT),
    CONSTRAINT FK_GDM_CTHD FOREIGN KEY (MaHD, STT) REFERENCES CT_HOA_DON (MaHD, STT),
    CONSTRAINT FK_GDM_DMG  FOREIGN KEY (MaGoi) REFERENCES DANH_MUC_GOI (MaGoi),
    CONSTRAINT FK_GDM_HV   FOREIGN KEY (MaHV) REFERENCES HOI_VIEN (MaHV),
    CONSTRAINT CK_GDM_Ngay CHECK (NgayHetHan >= NgayBatDau),
    CONSTRAINT CK_GDM_LoaiGoi CHECK (LoaiGoi IN (N'Gym', N'Yoga', N'PT 1-1', N'Spa'))
);

CREATE TABLE GOI_PT_DA_MUA (
    MaHD           Invoice_Numbers      NOT NULL,
    STT            Line_Numbers  NOT NULL,
    TongSoBuoi     Session_Counts  NOT NULL,
    MaHLVPhuTrach  Employee_IDs  NULL,
    CONSTRAINT PK_GOI_PT_DA_MUA PRIMARY KEY (MaHD, STT),
    CONSTRAINT FK_GPTDM_GDM FOREIGN KEY (MaHD, STT) REFERENCES GOI_DA_MUA (MaHD, STT),
    CONSTRAINT FK_GPTDM_HLV FOREIGN KEY (MaHLVPhuTrach) REFERENCES HLV (MaNV),
    CONSTRAINT CK_GPTDM_SoBuoi CHECK (TongSoBuoi > 0)
);

CREATE TABLE DONG_BAN_SAN_PHAM (
    MaHD     Invoice_Numbers     NOT NULL,
    STT      Line_Numbers NOT NULL,
    MaSP     Product_IDs NOT NULL,
    SoLuong  Quantities     NOT NULL,
    CONSTRAINT PK_DONG_BAN_SAN_PHAM PRIMARY KEY (MaHD, STT),
    CONSTRAINT FK_DBSP_CTHD FOREIGN KEY (MaHD, STT) REFERENCES CT_HOA_DON (MaHD, STT),
    CONSTRAINT FK_DBSP_SP   FOREIGN KEY (MaSP) REFERENCES SAN_PHAM (MaSP),
    CONSTRAINT CK_DBSP_SoLuong CHECK (SoLuong > 0)
);

/* =========================== M2 – Lượt check-in =========================== */
CREATE TABLE LUOT_CHECK_IN (
    MaCheckIn    Auto_Numbers IDENTITY(1, 1) NOT NULL,
    MaHV         Member_IDs          NOT NULL,
    MaCua        Gate_IDs       NOT NULL,
    MaCN         Branch_IDs      NOT NULL,          -- cột mới (RB-VL-02)
    ThoiGianVao  DATETIME2(0) NOT NULL,
    ThoiGianRa   DATETIME2(0) NULL,
    CONSTRAINT PK_LUOT_CHECK_IN PRIMARY KEY (MaCheckIn),
    CONSTRAINT FK_LCI_HV  FOREIGN KEY (MaHV)  REFERENCES HOI_VIEN (MaHV),
    CONSTRAINT FK_LCI_CUA FOREIGN KEY (MaCua) REFERENCES CUA_KIEM_SOAT (MaCua),
    CONSTRAINT FK_LCI_CN  FOREIGN KEY (MaCN)  REFERENCES CHI_NHANH (MaCN),
    CONSTRAINT CK_LCI_Ra CHECK (ThoiGianRa IS NULL OR ThoiGianRa > ThoiGianVao)
);

/* =========================== M3 – Lịch hẹn PT =========================== */
CREATE TABLE LICH_HEN_PT (
    MaLichHen        Auto_Numbers IDENTITY(1, 1) NOT NULL,
    MaHD             Invoice_Numbers           NOT NULL,
    STT              Line_Numbers       NOT NULL,
    MaHV             Member_IDs           NOT NULL,     -- cột mới (RB-VL-03)
    MaHLV            Employee_IDs       NOT NULL,
    MaCN             Branch_IDs       NOT NULL,
    GioBatDau        TIME(0)       NOT NULL,
    Thu              Small_Numbers        NOT NULL,
    NgayTap          DATE          NOT NULL,
    ThoiDiemDat      DATETIME2(0)  NOT NULL,
    TrangThai        Category_Labels  NOT NULL CONSTRAINT DF_LHPT_TrangThai DEFAULT N'Đã đặt',
    ThoiDiemHuy      DATETIME2(0)  NULL,
    BenHuy           Short_Labels     NULL,
    GiuChoHLV        BIT           NOT NULL CONSTRAINT DF_LHPT_GiuCho DEFAULT 1,   -- cột mới (RB-VL-03)
    DiemDanhGia      Small_Numbers        NULL,
    NhanXet          Comments      NULL,
    ThoiDiemDanhGia  DATETIME2(0)  NULL,
    CONSTRAINT PK_LICH_HEN_PT PRIMARY KEY (MaLichHen),
    CONSTRAINT FK_LHPT_GPT FOREIGN KEY (MaHD, STT) REFERENCES GOI_PT_DA_MUA (MaHD, STT),
    CONSTRAINT FK_LHPT_CA  FOREIGN KEY (MaHLV, GioBatDau, Thu) REFERENCES CA_LAM_VIEC (MaHLV, GioBatDau, Thu),
    CONSTRAINT FK_LHPT_CN  FOREIGN KEY (MaCN) REFERENCES CHI_NHANH (MaCN),
    CONSTRAINT FK_LHPT_HV  FOREIGN KEY (MaHV) REFERENCES HOI_VIEN (MaHV),
    CONSTRAINT CK_LHPT_TrangThai CHECK (TrangThai IN (N'Đã đặt', N'Đã hoàn thành', N'Vắng mặt', N'Đã hủy')),
    -- BR-PT-22: đã hủy thì phải có thời điểm hủy và bên hủy
    CONSTRAINT CK_LHPT_Huy CHECK (
           (TrangThai = N'Đã hủy' AND ThoiDiemHuy IS NOT NULL AND BenHuy IN (N'Hội viên', N'HLV', N'Hệ thống'))
        OR (TrangThai <> N'Đã hủy' AND ThoiDiemHuy IS NULL AND BenHuy IS NULL)),
    -- RB-VL-03: cờ giữ chỗ khớp TrangThai, BenHuy
    CONSTRAINT CK_LHPT_GiuCho CHECK (
           (GiuChoHLV = 1 AND (TrangThai <> N'Đã hủy' OR BenHuy = N'HLV'))
        OR (GiuChoHLV = 0 AND TrangThai = N'Đã hủy' AND BenHuy IN (N'Hội viên', N'Hệ thống'))),
    -- BR-PT-17: đặt trước 2 giờ đến 14 ngày
    CONSTRAINT CK_LHPT_HanDat CHECK (
        DATEDIFF(MINUTE, ThoiDiemDat,
                 DATEADD(MINUTE, DATEDIFF(MINUTE, CAST('00:00' AS TIME(0)), GioBatDau), CAST(NgayTap AS DATETIME2(0))))
        BETWEEN 120 AND 20160),
    -- BR-PT-20, 21: hội viên hủy trước 12 giờ, HLV hủy trước giờ bắt đầu
    CONSTRAINT CK_LHPT_HanHuy CHECK (
           BenHuy IS NULL OR BenHuy = N'Hệ thống'
        OR (BenHuy = N'Hội viên' AND ThoiDiemHuy <= DATEADD(HOUR, -12,
              DATEADD(MINUTE, DATEDIFF(MINUTE, CAST('00:00' AS TIME(0)), GioBatDau), CAST(NgayTap AS DATETIME2(0)))))
        OR (BenHuy = N'HLV' AND ThoiDiemHuy <
              DATEADD(MINUTE, DATEDIFF(MINUTE, CAST('00:00' AS TIME(0)), GioBatDau), CAST(NgayTap AS DATETIME2(0))))),
    -- BR-PT-29..31: chỉ đánh giá buổi đã hoàn thành, điểm 1-5, trong 7 ngày
    CONSTRAINT CK_LHPT_DanhGia CHECK (
           (DiemDanhGia IS NULL AND ThoiDiemDanhGia IS NULL AND NhanXet IS NULL)
        OR (TrangThai = N'Đã hoàn thành' AND DiemDanhGia BETWEEN 1 AND 5 AND ThoiDiemDanhGia IS NOT NULL
            AND CAST(ThoiDiemDanhGia AS DATE) BETWEEN NgayTap AND DATEADD(DAY, 7, NgayTap))),
    -- BR-PT-42: Thu khớp NgayTap (2 = Thứ 2 ... 8 = Chủ nhật, không phụ thuộc DATEFIRST)
    CONSTRAINT CK_LHPT_Thu CHECK (Thu = DATEDIFF(DAY, CAST('19000101' AS DATE), NgayTap) % 7 + 2)
);

/* =========================== 2 bảng tổng hợp (VĐ3) =========================== */
CREATE TABLE THONG_KE_DOANH_THU_THANG (
    MaCN             Branch_IDs        NOT NULL,
    Nam              SMALLINT       NOT NULL,
    Thang            Small_Numbers         NOT NULL,
    SoHoaDon         Quantities            NOT NULL CONSTRAINT DF_TKDT_SoHD DEFAULT 0,
    TongDoanhThu     Total_Amounts      NOT NULL CONSTRAINT DF_TKDT_Tong DEFAULT 0,
    DoanhThuGoi      Total_Amounts      NOT NULL CONSTRAINT DF_TKDT_Goi DEFAULT 0,
    DoanhThuSanPham  Total_Amounts      NOT NULL CONSTRAINT DF_TKDT_SP DEFAULT 0,
    LanCapNhatCuoi   DATETIME2(0)   NOT NULL CONSTRAINT DF_TKDT_CapNhat DEFAULT SYSDATETIME(),
    CONSTRAINT PK_THONG_KE_DOANH_THU_THANG PRIMARY KEY (MaCN, Nam, Thang),
    CONSTRAINT FK_TKDT_CN FOREIGN KEY (MaCN) REFERENCES CHI_NHANH (MaCN),
    CONSTRAINT CK_TKDT_Thang CHECK (Thang BETWEEN 1 AND 12),
    CONSTRAINT CK_TKDT_SoLieu CHECK (SoHoaDon >= 0 AND DoanhThuGoi >= 0 AND DoanhThuSanPham >= 0
                                     AND TongDoanhThu = DoanhThuGoi + DoanhThuSanPham)
);

CREATE TABLE THONG_KE_LAP_DAY_GIO (
    MaCN            Branch_IDs      NOT NULL,
    Ngay            DATE         NOT NULL,
    Gio             Small_Numbers       NOT NULL,
    SoLuotCheckIn   Quantities          NOT NULL CONSTRAINT DF_TKLD_SoLuot DEFAULT 0,
    SoHoiVienCoMat  Quantities          NOT NULL CONSTRAINT DF_TKLD_SoHV DEFAULT 0,
    LanCapNhatCuoi  DATETIME2(0) NOT NULL CONSTRAINT DF_TKLD_CapNhat DEFAULT SYSDATETIME(),
    CONSTRAINT PK_THONG_KE_LAP_DAY_GIO PRIMARY KEY (MaCN, Ngay, Gio),
    CONSTRAINT FK_TKLD_CN FOREIGN KEY (MaCN) REFERENCES CHI_NHANH (MaCN),
    CONSTRAINT CK_TKLD_Gio CHECK (Gio BETWEEN 5 AND 21),
    CONSTRAINT CK_TKLD_SoLieu CHECK (SoLuotCheckIn >= 0 AND SoHoiVienCoMat >= 0)
);
GO

PRINT N'Đã tạo xong 27 bảng.';
SELECT COUNT(*) AS SoBang FROM sys.tables;
GO
