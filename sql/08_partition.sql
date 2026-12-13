/* =====================================================================
   08_partition.sql – Phân vùng LUOT_CHECK_IN theo tháng (VĐ3)
   Người phụ trách: Nguyên
   Đối chiếu source nhóm: nhánh final (commit 64c176b) và main (commit b555020);
   01_create.sql và 07_indexes.sql giống nhau ở hai nhánh. T-SQL cho SQL Server 2022 trở lên.
   Chạy sau các bước 01–07 của README, trên CSDL FitLifeHub đã seed.

   1. THIẾT KẾ VÀ CĂN CỨ
   - Bảng: chỉ LUOT_CHECK_IN. Đây là bảng lớn nhất và chỉ tăng: khoảng 25.000 lượt/ngày,
     tức khoảng 750.000 dòng/tháng (05_seed/seed.sql); lượt check-in không xóa vật lý.
   - Cột phân vùng: ThoiGianVao. Cột NOT NULL và không đổi sau khi ghi (usp_CheckOut chỉ
     sửa ThoiGianRa). Trong 8 thủ tục đọc bảng này ở 06_procedures.sql, có 6 thủ tục lọc
     theo khoảng ngày: usp_GhiKetQuaBuoiPT, usp_ChotLichPTCuoiNgay, usp_NhacGiaHan,
     usp_CheckInTrongNgay, usp_TyLeLapDay, usp_NapThongKeLapDay.
   - Đơn vị: tháng. Phân vùng theo ngày làm mỗi năm thêm 365 phân vùng; theo năm thì một
     phân vùng chứa khoảng 9 triệu dòng, quá thô so với các truy vấn theo ngày và 30 ngày.
   - RANGE RIGHT trên DATETIME2(0): mỗi phân vùng là [đầu tháng, đầu tháng kế tiếp).
     Mốc tính từ MIN/MAX của dữ liệu vì seed sinh dữ liệu theo ngày chạy; thêm 3 tháng
     dự phòng. Khi cài đặt, phân vùng đầu và phân vùng cuối đều rỗng để việc thêm mốc
     về sau không phải dời dữ liệu.
   - Filegroup: ALL TO ([PRIMARY]). Môi trường triển khai có một thiết bị lưu trữ và
     không có nhu cầu sao lưu hay phân tầng lưu trữ theo filegroup, nên tách filegroup
     chỉ thêm việc quản trị. Khi phát sinh nhu cầu đó, bảng được dựng lại trên một
     partition scheme ánh xạ nhiều filegroup; partition function không đổi.
   - Khóa chính: giữ PK_LUOT_CHECK_IN trên MaCheckIn, chuyển thành NONCLUSTERED đặt trên
     [PRIMARY], không phân vùng. Chỉ mục duy nhất muốn phân vùng cùng bảng phải chứa cột
     phân vùng; khóa ghép (MaCheckIn, ThoiGianVao) sẽ cho phép một MaCheckIn xuất hiện ở
     hai tháng, vì IDENTITY không tự bảo đảm duy nhất. usp_NapThongKeLapDay đếm
     DISTINCT MaCheckIn nên tính duy nhất của mã phải được giữ trên toàn bảng.
   - Clustered index: CX_LUOT_CHECK_IN_ThoiGianVao UNIQUE (ThoiGianVao, MaCheckIn) trên
     partition scheme. Nhiều lượt có cùng ThoiGianVao nên cần MaCheckIn để khóa duy nhất.
   - Hai chỉ mục của 07_indexes.sql trên bảng này: giữ nguyên cột khóa và INCLUDE, dựng
     lại trên partition scheme (aligned). Script đối chiếu định nghĩa với 07 trước khi
     dựng lại; nếu định nghĩa đã khác thì dừng, không tự sửa.

   2. ĐÁNH ĐỔI ĐÃ CHẤP NHẬN
   - Mỗi lượt check-in ghi 4 cấu trúc (CX, PK, 2 IX) thay vì 3 (PK clustered, 2 IX).
     Mức ảnh hưởng phải đo bằng Q1.1 của 09_measure.sql, không suy ra từ số cấu trúc.
   - PK không phân vùng nên không TRUNCATE hay SWITCH được từng phân vùng của bảng nghiệp
     vụ. Chấp nhận được vì hệ thống không xóa vật lý lượt check-in. Phép thử TRUNCATE và
     DELETE chỉ chạy trên một bảng sao chép fully aligned, không phải số đo của bảng chính.
   - usp_CheckOut và usp_LichSuCheckIn tìm theo MaHV, không có mốc thời gian dưới. Chỉ mục
     theo MaHV mặc định vẫn aligned; phương án đặt chỉ mục này trên [PRIMARY] chỉ được
     chọn khi có số đo (mục VI của hướng dẫn cuối file).

   3. PHẠM VI
   - Không đổi bảng hay cột khác, FK, CHECK, IDENTITY, thủ tục, trigger, dữ liệu nghiệp vụ.
   - Không sửa file của thành viên khác; không tạo thủ tục, bảng nghiệp vụ hay job mới.

   4. THAM SỐ Ở ĐẦU SCRIPT (mặc định đều tắt)
   - @MoRongDenMoc: mốc đầu tháng xa nhất cần có, ví dụ '2027-07-01'. NULL = không thêm
     mốc. Chạy lại cùng giá trị không tạo thêm phân vùng. Bước mở rộng chạy trong giao
     dịch riêng, sau khi giao dịch cài đặt đã COMMIT: mở rộng lỗi thì chỉ các mốc vừa
     thêm bị rollback, phần cài đặt vẫn giữ nguyên.
   - @ThuTrungMa = 1: thử chèn trùng MaCheckIn trong cùng tháng và khác tháng, luôn rollback.
   - @ThuBaoTri = 1: so TRUNCATE PARTITION với DELETE trên bảng sao chép, luôn rollback.

   5. TRƯỚC KHI CHẠY
   - Backup, dừng web, job và kết nối ghi; kiểm tra dung lượng data và log. Việc tổ chức
     lại khoảng 9 triệu dòng giữ khóa toàn bảng và làm transaction log tăng.
   - Chạy được khi có đủ 2 IX của 07, chỉ có 1 IX hoặc chưa chạy 07; không tự thêm IX còn
     thiếu. Chạy lại trên cấu trúc đã đúng chỉ kiểm tra, không dựng lại bảng hay chỉ mục.
   - Trạng thái đầu vào phải là schema gốc của 01 (PK clustered trên MaCheckIn). Bảng đang
     có khóa chính ghép từ một bản thử khác thì dựng lại CSDL trước.
   - Không chạy lại 01_create.sql trên CSDL đã seed nếu chưa muốn dựng lại từ đầu.

   Tài liệu SQL Server (Microsoft Learn): partitioned-tables-and-indexes;
   create-index-transact-sql; alter-partition-function-transact-sql;
   alter-partition-scheme-transact-sql; truncate-table-transact-sql.
   ===================================================================== */
USE FitLifeHub;
GO
SET NOCOUNT ON;

IF DB_NAME() <> N'FitLifeHub'
    THROW 52000, N'Chỉ được chạy trên CSDL FitLifeHub cá nhân.', 1;
IF @@TRANCOUNT <> 0
BEGIN
    -- RAISERROR không tự rollback giao dịch đã có của người chạy.
    RAISERROR(N'Hãy kết thúc giao dịch đang mở trước khi phân vùng.', 16, 1);
    RETURN;
END;
IF (@@OPTIONS & 2) = 2
BEGIN
    RAISERROR(N'Hãy SET IMPLICIT_TRANSACTIONS OFF trước khi chạy script.', 16, 1);
    RETURN;
END;
DECLARE @XactAbortCu BIT = IIF((@@OPTIONS & 16384) = 16384, 1, 0);

-- Đổi thành 1 chỉ khi đã đo xong các trạng thái, để thử bảo trì có ROLLBACK.
DECLARE @ThuBaoTri BIT = 0;
-- Chỉ bật sau khi đã đo xong; thử trùng mã trên bản sao, luôn rollback.
DECLARE @ThuTrungMa BIT = 0;
-- Mốc đầu tháng xa nhất cần có trong partition function, ví dụ '2027-07-01'.
-- NULL = không thêm mốc. Giữ NULL trong suốt các lượt đo hiệu năng.
DECLARE @MoRongDenMoc DATE = NULL;
IF @MoRongDenMoc IS NOT NULL AND DAY(@MoRongDenMoc) <> 1
    THROW 52050, N'@MoRongDenMoc phải là ngày đầu tháng, ví dụ 2027-07-01.', 1;
DECLARE @Obj INT = OBJECT_ID(N'dbo.LUOT_CHECK_IN', N'U');
IF @Obj IS NULL
    THROW 52002, N'Chưa có bảng dbo.LUOT_CHECK_IN. Hãy dựng và seed CSDL trước.', 1;
IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = @Obj
               AND name = N'ThoiGianVao' AND system_type_id = TYPE_ID(N'datetime2')
               AND scale = 0 AND is_nullable = 0)
   OR ISNULL(COLUMNPROPERTY(@Obj, N'MaCheckIn', 'IsIdentity'), 0) <> 1
   OR (SELECT COUNT(*) FROM sys.columns WHERE object_id = @Obj) <> 6
   OR EXISTS (SELECT v.Ten FROM (VALUES (N'MaCheckIn'),(N'MaHV'),(N'MaCua'),(N'MaCN'),(N'ThoiGianVao'),(N'ThoiGianRa')) v(Ten)
              WHERE NOT EXISTS (SELECT 1 FROM sys.columns c WHERE c.object_id = @Obj AND c.name = v.Ten))
    THROW 52003, N'Schema LUOT_CHECK_IN không khớp 01_create.sql.', 1;
IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = @Obj AND name = N'MaCheckIn'
               AND system_type_id = TYPE_ID(N'int') AND is_nullable = 0)
    THROW 52040, N'Kiểu MaCheckIn không khớp Auto_Numbers (INT).', 1;

DECLARE @PF SYSNAME = N'pf_LUOT_CHECK_IN_Thang';
DECLARE @PS SYSNAME = N'ps_LUOT_CHECK_IN_Thang';
DECLARE @PK INT, @CX INT, @PrimaryID INT, @PFID INT, @PSID INT, @DaPhanVung BIT = 0;
DECLARE @CoIXHV BIT, @CoIXCN BIT;
SELECT @PrimaryID = data_space_id FROM sys.filegroups WHERE name = N'PRIMARY';
DECLARE @SoDongTruoc BIGINT, @SoDongSau BIGINT;
DECLARE @IdentityTruoc NUMERIC(38,0), @IdentitySau NUMERIC(38,0);
-- Lưu metadata của FK/CHECK hiện có để xác minh không bị đổi khi tổ chức lại bảng.
DECLARE @RangBuoc TABLE (Id INT PRIMARY KEY, Ten SYSNAME, Loai CHAR(2),
                         BiTat BIT, KhongTinCay BIT);
DECLARE @Min DATETIME2(0), @Max DATETIME2(0), @MinSau DATETIME2(0), @MaxSau DATETIME2(0);
DECLARE @ThangDau DATE, @ThangCuoi DATE, @MocCuoi DATE, @Moc DATE;
DECLARE @DSGiaTri NVARCHAR(MAX) = N'', @SQL NVARCHAR(MAX);
DECLARE @BatDau DATETIME2(3) = SYSDATETIME();

-- Lưu số dòng thực tế theo partition (không cộng số dòng từ nhiều index).
DROP TABLE IF EXISTS #PhanBo08;
CREATE TABLE #PhanBo08 (SoPhanVung INT PRIMARY KEY, SoDong BIGINT NOT NULL);

BEGIN TRY
    SET XACT_ABORT ON;
    BEGIN TRAN;

    -- Giữ bảng ổn định từ lúc đếm đến lúc hoàn tất DDL. Chỉ thực hiện offline.
    SELECT @SoDongTruoc = COUNT_BIG(*), @Min = MIN(ThoiGianVao), @Max = MAX(ThoiGianVao)
    FROM dbo.LUOT_CHECK_IN WITH (TABLOCKX, HOLDLOCK);
    IF @SoDongTruoc = 0
        THROW 52004, N'Bảng chưa có dữ liệu; không thể chọn ranh giới từ MIN/MAX.', 1;

    SET @IdentityTruoc = IDENT_CURRENT(N'dbo.LUOT_CHECK_IN');
    INSERT @RangBuoc
    SELECT object_id, name, 'FK', is_disabled, is_not_trusted FROM sys.foreign_keys WHERE parent_object_id = @Obj
    UNION ALL
    SELECT object_id, name, 'CK', is_disabled, is_not_trusted FROM sys.check_constraints WHERE parent_object_id = @Obj;
    IF (SELECT COUNT(*) FROM @RangBuoc WHERE Loai = 'FK') <> 3
       OR (SELECT COUNT(*) FROM @RangBuoc WHERE Loai = 'CK') <> 1
       OR NOT EXISTS (SELECT 1 FROM @RangBuoc WHERE Ten = N'FK_LCI_HV' AND Loai = 'FK')
       OR NOT EXISTS (SELECT 1 FROM @RangBuoc WHERE Ten = N'FK_LCI_CUA' AND Loai = 'FK')
       OR NOT EXISTS (SELECT 1 FROM @RangBuoc WHERE Ten = N'FK_LCI_CN' AND Loai = 'FK')
       OR NOT EXISTS (SELECT 1 FROM @RangBuoc WHERE Ten = N'CK_LCI_Ra' AND Loai = 'CK')
       OR EXISTS (SELECT 1 FROM @RangBuoc WHERE BiTat = 1 OR KhongTinCay = 1)
       OR @IdentityTruoc IS NULL
        THROW 52041, N'FK/CHECK hoặc IDENTITY không đúng trạng thái thiết kế gốc.', 1;

    -- Không tự ý xóa FK của bảng khác hoặc index ngoài thiết kế đã đối chiếu.
    IF EXISTS (SELECT 1 FROM sys.foreign_keys WHERE referenced_object_id = @Obj)
        THROW 52005, N'Có FK tham chiếu LUOT_CHECK_IN; cần rà soát lại thiết kế trước.', 1;
    IF EXISTS (SELECT 1 FROM sys.triggers WHERE parent_id = @Obj)
        THROW 52006, N'LUOT_CHECK_IN đã có trigger khác với thiết kế gốc.', 1;
    IF EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = @Obj AND index_id > 0
               AND name NOT IN (N'PK_LUOT_CHECK_IN', N'CX_LUOT_CHECK_IN_ThoiGianVao', N'IX_LUOT_CHECK_IN_MaHV_ThoiGianVao',
                                N'IX_LUOT_CHECK_IN_MaCN_ThoiGianVao'))
        THROW 52007, N'Có index ngoài 07_indexes.sql; không tự ý thay đổi.', 1;

    SELECT @PK = index_id FROM sys.indexes WHERE object_id = @Obj
        AND name = N'PK_LUOT_CHECK_IN' AND is_primary_key = 1 AND is_unique = 1
        AND is_disabled = 0 AND ignore_dup_key = 0 AND type IN (1,2);
    IF @PK IS NULL
        THROW 52008, N'Không tìm thấy PK đúng tên, duy nhất và đang hoạt động.', 1;
    -- PK ghép của bản 08 cũ không phải trạng thái đầu vào được hỗ trợ.
    IF (SELECT COUNT(*) FROM sys.index_columns WHERE object_id = @Obj AND index_id = @PK AND key_ordinal > 0) <> 1
       OR NOT EXISTS (SELECT 1 FROM sys.index_columns ic JOIN sys.columns c
           ON c.object_id = ic.object_id AND c.column_id = ic.column_id
           WHERE ic.object_id = @Obj AND ic.index_id = @PK AND ic.key_ordinal = 1
             AND c.name = N'MaCheckIn' AND ic.is_descending_key = 0)
        THROW 52030, N'PK không còn là MaCheckIn đơn. Hãy dùng bản sao trước khi chạy 08 cũ.', 1;
    SELECT @CX = index_id FROM sys.indexes WHERE object_id = @Obj
        AND name = N'CX_LUOT_CHECK_IN_ThoiGianVao';

    SET @CoIXHV = IIF(EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = @Obj
        AND name = N'IX_LUOT_CHECK_IN_MaHV_ThoiGianVao'), 1, 0);
    SET @CoIXCN = IIF(EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = @Obj
        AND name = N'IX_LUOT_CHECK_IN_MaCN_ThoiGianVao'), 1, 0);

    -- Kiểm tra tên, thứ tự key, chiều DESC, INCLUDE của hai IX trước khi tái tạo.
    IF EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = @Obj AND name IN (N'IX_LUOT_CHECK_IN_MaHV_ThoiGianVao', N'IX_LUOT_CHECK_IN_MaCN_ThoiGianVao')
               AND index_id > 0 AND (type <> 2 OR is_unique <> 0 OR has_filter <> 0 OR is_disabled <> 0))
        THROW 52009, N'Định nghĩa index phụ đã thay đổi so với 07_indexes.sql.', 1;
    DECLARE @CotIX TABLE (TenIX SYSNAME, TenCot SYSNAME, ThuTu INT, Giam BIT, Include_ BIT);
    INSERT @CotIX VALUES
        (N'IX_LUOT_CHECK_IN_MaHV_ThoiGianVao', N'MaHV', 1, 0, 0),
        (N'IX_LUOT_CHECK_IN_MaHV_ThoiGianVao', N'ThoiGianVao', 2, 1, 0),
        (N'IX_LUOT_CHECK_IN_MaHV_ThoiGianVao', N'MaCN', 0, 0, 1),
        (N'IX_LUOT_CHECK_IN_MaHV_ThoiGianVao', N'ThoiGianRa', 0, 0, 1),
        (N'IX_LUOT_CHECK_IN_MaCN_ThoiGianVao', N'MaCN', 1, 0, 0),
        (N'IX_LUOT_CHECK_IN_MaCN_ThoiGianVao', N'ThoiGianVao', 2, 0, 0),
        (N'IX_LUOT_CHECK_IN_MaCN_ThoiGianVao', N'MaHV', 0, 0, 1);
    IF EXISTS (
        SELECT 1 FROM @CotIX e JOIN sys.indexes i ON i.object_id = @Obj AND i.name = e.TenIX
        WHERE NOT EXISTS (SELECT 1 FROM sys.index_columns ic JOIN sys.columns c
            ON c.object_id = ic.object_id AND c.column_id = ic.column_id
            WHERE ic.object_id = @Obj AND ic.index_id = i.index_id AND c.name = e.TenCot
              AND ic.key_ordinal = e.ThuTu AND ic.is_descending_key = e.Giam AND ic.is_included_column = e.Include_))
        OR EXISTS (SELECT 1 FROM sys.indexes i WHERE i.object_id = @Obj AND i.index_id > 0
            AND i.name IN (N'IX_LUOT_CHECK_IN_MaHV_ThoiGianVao', N'IX_LUOT_CHECK_IN_MaCN_ThoiGianVao') AND (SELECT COUNT(*) FROM sys.index_columns ic WHERE ic.object_id = @Obj
            AND ic.index_id = i.index_id AND ic.key_ordinal > 0) <> 2)
        THROW 52010, N'Cột key/INCLUDE không khớp 07_indexes.sql.', 1;
    -- Không bỏ mất các INCLUDE mới nếu có người đã sửa 07.
    IF EXISTS (SELECT 1 FROM sys.indexes i JOIN sys.index_columns ic
        ON ic.object_id = i.object_id AND ic.index_id = i.index_id
        JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
        WHERE i.object_id = @Obj AND i.name IN (N'IX_LUOT_CHECK_IN_MaHV_ThoiGianVao', N'IX_LUOT_CHECK_IN_MaCN_ThoiGianVao') AND ic.is_included_column = 1
          AND NOT EXISTS (SELECT 1 FROM @CotIX e WHERE e.TenIX = i.name AND e.TenCot = c.name AND e.Include_ = 1))
        THROW 52011, N'Index có INCLUDE ngoài thiết kế đã đối chiếu.', 1;

    SELECT @PFID = function_id FROM sys.partition_functions WHERE name = @PF;
    SELECT @PSID = data_space_id FROM sys.partition_schemes WHERE name = @PS;
    IF EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = @Obj AND index_id = @CX
                AND type = 1 AND data_space_id = @PSID)
        SET @DaPhanVung = 1;

    IF @DaPhanVung = 0
    BEGIN
        -- Chỉ chuyển từ schema gốc. Không chiếm dụng PF/PS có sẵn.
        IF @PFID IS NOT NULL OR @PSID IS NOT NULL OR @CX IS NOT NULL
            THROW 52012, N'PF/PS/CX đã tồn tại nhưng bảng không đúng phương án 3; không ghi đè.', 1;
        IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = @Obj AND index_id = @PK
                        AND type = 1 AND data_space_id = @PrimaryID)
            THROW 52013, N'PK gốc không phải clustered PK MaCheckIn trên PRIMARY.', 1;
        IF EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = @Obj AND index_id > 0
                   AND data_space_id <> @PrimaryID)
            THROW 52014, N'Bảng/index có bố trí lưu trữ khác; không ghi đè.', 1;

        -- Ví dụ MAX trong tháng 12: tạo đủ tháng 1, 2, 3 và mốc 01/04.
        SET @ThangDau = DATEFROMPARTS(YEAR(@Min), MONTH(@Min), 1);
        SET @ThangCuoi = DATEFROMPARTS(YEAR(@Max), MONTH(@Max), 1);
        IF DATEDIFF(MONTH, @ThangDau, @ThangCuoi) > 994 OR @ThangCuoi > '99990801'
            THROW 52015, N'Khoảng ngày vượt giới hạn an toàn 1000 partition với non-aligned index.', 1;
        SET @MocCuoi = DATEADD(MONTH, 4, @ThangCuoi);
        SET @Moc = @ThangDau;
        WHILE @Moc <= @MocCuoi
        BEGIN
            SET @DSGiaTri += CASE WHEN @DSGiaTri = N'' THEN N'' ELSE N', ' END
                + N'''' + CONVERT(CHAR(10), @Moc, 23) + N'T00:00:00''';
            IF @Moc = @MocCuoi BREAK;
            SET @Moc = DATEADD(MONTH, 1, @Moc);
        END;
        SET @SQL = N'CREATE PARTITION FUNCTION ' + QUOTENAME(@PF)
                 + N' (DATETIME2(0)) AS RANGE RIGHT FOR VALUES (' + @DSGiaTri + N');';
        EXEC sys.sp_executesql @SQL;
        SET @SQL = N'CREATE PARTITION SCHEME ' + QUOTENAME(@PS)
                 + N' AS PARTITION ' + QUOTENAME(@PF) + N' ALL TO ([PRIMARY]);';
        EXEC sys.sp_executesql @SQL;

        -- Bỏ IX hiện có trước khi đổi clustered PK để tránh SQL Server phải
        -- dựng lại row locator của IX khi bảng tạm thành heap rồi lại clustered.
        -- Kết quả cuối tương đương DROP_EXISTING ON theo brief, giữ nguyên định nghĩa 07.
        IF @CoIXHV = 1 DROP INDEX IF EXISTS IX_LUOT_CHECK_IN_MaHV_ThoiGianVao ON dbo.LUOT_CHECK_IN;
        IF @CoIXCN = 1 DROP INDEX IF EXISTS IX_LUOT_CHECK_IN_MaCN_ThoiGianVao ON dbo.LUOT_CHECK_IN;
        ALTER TABLE dbo.LUOT_CHECK_IN DROP CONSTRAINT PK_LUOT_CHECK_IN;
        -- Tạo CX trước PK nonclustered để tránh phải đổi row locator của PK lần nữa.
        EXEC sys.sp_executesql N'CREATE UNIQUE CLUSTERED INDEX CX_LUOT_CHECK_IN_ThoiGianVao
            ON dbo.LUOT_CHECK_IN (ThoiGianVao, MaCheckIn)
            ON ps_LUOT_CHECK_IN_Thang(ThoiGianVao);';
        EXEC sys.sp_executesql N'ALTER TABLE dbo.LUOT_CHECK_IN
            ADD CONSTRAINT PK_LUOT_CHECK_IN PRIMARY KEY NONCLUSTERED (MaCheckIn)
            ON [PRIMARY];';
        IF @CoIXHV = 1
            EXEC sys.sp_executesql N'CREATE NONCLUSTERED INDEX IX_LUOT_CHECK_IN_MaHV_ThoiGianVao
                ON dbo.LUOT_CHECK_IN (MaHV, ThoiGianVao DESC) INCLUDE (MaCN, ThoiGianRa)
                ON ps_LUOT_CHECK_IN_Thang(ThoiGianVao);';
        IF @CoIXCN = 1
            EXEC sys.sp_executesql N'CREATE NONCLUSTERED INDEX IX_LUOT_CHECK_IN_MaCN_ThoiGianVao
                ON dbo.LUOT_CHECK_IN (MaCN, ThoiGianVao) INCLUDE (MaHV)
                ON ps_LUOT_CHECK_IN_Thang(ThoiGianVao);';
        PRINT N'Đã tạo PF, PS, CX theo thời gian, PK nonclustered và các IX có sẵn.';
    END
    ELSE
        PRINT N'Đã phân vùng trước đó. Chỉ kiểm tra; không DROP/rebuild.';

    -- Kiểm chứng ngay trong giao dịch; có sai lệch thì ROLLBACK toàn bộ DDL.
    SELECT @PFID = function_id FROM sys.partition_functions WHERE name = @PF;
    SET @PSID = NULL;
    SELECT @PSID = data_space_id FROM sys.partition_schemes WHERE name = @PS AND function_id = @PFID;
    IF @PSID IS NULL OR NOT EXISTS (SELECT 1 FROM sys.partition_functions f JOIN sys.partition_parameters pp
        ON pp.function_id = f.function_id WHERE f.function_id = @PFID AND f.boundary_value_on_right = 1
        AND pp.system_type_id = TYPE_ID(N'datetime2') AND pp.scale = 0)
        THROW 52016, N'PF/PS không khớp RANGE RIGHT DATETIME2(0).', 1;
    IF EXISTS (SELECT 1 FROM sys.destination_data_spaces d JOIN sys.filegroups f ON f.data_space_id = d.data_space_id
        WHERE d.partition_scheme_id = @PSID AND f.name <> N'PRIMARY')
        THROW 52017, N'Phân vùng không nằm hoàn toàn trên PRIMARY.', 1;
    IF EXISTS (SELECT 1 FROM sys.indexes WHERE data_space_id = @PSID AND object_id <> @Obj)
        OR EXISTS (SELECT 1 FROM sys.partition_schemes WHERE function_id = @PFID AND data_space_id <> @PSID)
        THROW 52018, N'PF/PS đang dùng chung ngoài LUOT_CHECK_IN.', 1;

    IF (SELECT COUNT(*) FROM sys.partition_range_values WHERE function_id = @PFID) < 2
        THROW 52029, N'Partition function không có đủ ranh giới tháng.', 1;
    -- Kiểm tra các mốc liên tiếp là đầu tháng, lúc 00:00:00.
    IF EXISTS (SELECT 1 FROM sys.partition_range_values r
        LEFT JOIN sys.partition_range_values prev ON prev.function_id = r.function_id AND prev.boundary_id = r.boundary_id - 1
        WHERE r.function_id = @PFID AND
        (r.value IS NULL OR DAY(CONVERT(DATETIME2(0), r.value)) <> 1 OR CONVERT(TIME(0), CONVERT(DATETIME2(0), r.value)) <> '00:00:00'
         OR (prev.boundary_id IS NOT NULL AND DATEDIFF(MONTH, CONVERT(DATETIME2(0), prev.value), CONVERT(DATETIME2(0), r.value)) <> 1)))
        THROW 52019, N'Ranh giới không phải các đầu tháng liên tiếp.', 1;
    -- PK toàn bảng: không phân vùng, vẫn duy nhất trên MaCheckIn.
    SET @PK = NULL;
    SELECT @PK = index_id FROM sys.indexes WHERE object_id = @Obj AND name = N'PK_LUOT_CHECK_IN'
        AND is_primary_key = 1 AND is_unique = 1 AND type = 2 AND data_space_id = @PrimaryID
        AND is_disabled = 0 AND ignore_dup_key = 0;
    IF @PK IS NULL
        OR (SELECT COUNT(*) FROM sys.index_columns WHERE object_id = @Obj AND index_id = @PK AND key_ordinal > 0) <> 1
        OR NOT EXISTS (SELECT 1 FROM sys.index_columns ic JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
            WHERE ic.object_id = @Obj AND ic.index_id = @PK AND ic.key_ordinal = 1 AND c.name = N'MaCheckIn' AND ic.is_descending_key = 0)
        OR EXISTS (SELECT 1 FROM sys.index_columns WHERE object_id = @Obj AND index_id = @PK AND partition_ordinal > 0)
        OR (SELECT COUNT(*) FROM sys.partitions WHERE object_id = @Obj AND index_id = @PK) <> 1
        THROW 52020, N'PK không còn là unique nonclustered MaCheckIn toàn bảng trên PRIMARY.', 1;

    SET @CX = NULL;
    SELECT @CX = index_id FROM sys.indexes WHERE object_id = @Obj AND name = N'CX_LUOT_CHECK_IN_ThoiGianVao'
        AND type = 1 AND is_unique = 1 AND is_primary_key = 0 AND is_disabled = 0
        AND ignore_dup_key = 0 AND data_space_id = @PSID;
    IF @CX IS NULL
        OR (SELECT COUNT(*) FROM sys.index_columns WHERE object_id = @Obj AND index_id = @CX AND key_ordinal > 0) <> 2
        OR NOT EXISTS (SELECT 1 FROM sys.index_columns ic JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
            WHERE ic.object_id = @Obj AND ic.index_id = @CX AND ic.key_ordinal = 1 AND c.name = N'ThoiGianVao' AND ic.is_descending_key = 0)
        OR NOT EXISTS (SELECT 1 FROM sys.index_columns ic JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
            WHERE ic.object_id = @Obj AND ic.index_id = @CX AND ic.key_ordinal = 2 AND c.name = N'MaCheckIn' AND ic.is_descending_key = 0)
        THROW 52031, N'CX không đúng khóa (ThoiGianVao, MaCheckIn).', 1;

    IF (SELECT fanout FROM sys.partition_functions WHERE function_id = @PFID) > 1000
        THROW 52032, N'Vượt giới hạn an toàn 1000 partition cho non-aligned index.', 1;
    IF (SELECT COUNT(*) FROM sys.indexes WHERE object_id = @Obj AND index_id > 0) <> 2 + CONVERT(INT, @CoIXHV) + CONVERT(INT, @CoIXCN)
        OR EXISTS (SELECT 1 FROM sys.indexes i WHERE i.object_id = @Obj AND i.index_id > 0 AND i.index_id <> @PK
            AND (i.data_space_id <> @PSID OR i.is_disabled = 1
                OR (SELECT COUNT(*) FROM sys.partitions p WHERE p.object_id = i.object_id AND p.index_id = i.index_id)
                    <> (SELECT fanout FROM sys.partition_functions WHERE function_id = @PFID)
                OR NOT EXISTS (SELECT 1 FROM sys.index_columns ic JOIN sys.columns c
                ON c.object_id = ic.object_id AND c.column_id = ic.column_id
                WHERE ic.object_id = @Obj AND ic.index_id = i.index_id AND ic.partition_ordinal = 1 AND c.name = N'ThoiGianVao')))
        THROW 52021, N'CX/IX không aligned hoặc số index bị thay đổi.', 1;

    -- Đối chiếu lại cùng object ID và trạng thái ràng buộc sau DDL.
    DECLARE @RangBuocSau TABLE (Id INT PRIMARY KEY, Ten SYSNAME, Loai CHAR(2), BiTat BIT, KhongTinCay BIT);
    INSERT @RangBuocSau
    SELECT object_id, name, 'FK', is_disabled, is_not_trusted FROM sys.foreign_keys WHERE parent_object_id = @Obj
    UNION ALL
    SELECT object_id, name, 'CK', is_disabled, is_not_trusted FROM sys.check_constraints WHERE parent_object_id = @Obj;
    SET @IdentitySau = IDENT_CURRENT(N'dbo.LUOT_CHECK_IN');
    IF EXISTS (SELECT * FROM @RangBuoc EXCEPT SELECT * FROM @RangBuocSau)
       OR EXISTS (SELECT * FROM @RangBuocSau EXCEPT SELECT * FROM @RangBuoc)
       OR @IdentitySau IS NULL OR @IdentitySau <> @IdentityTruoc
        THROW 52042, N'FK/CHECK hoặc giá trị hiện tại IDENTITY đã thay đổi; rollback.', 1;

    SELECT @SoDongSau = COUNT_BIG(*), @MinSau = MIN(ThoiGianVao), @MaxSau = MAX(ThoiGianVao)
        FROM dbo.LUOT_CHECK_IN;
    IF @SoDongSau <> @SoDongTruoc OR @MinSau <> @Min OR @MaxSau <> @Max
        THROW 52022, N'Số dòng hoặc khoảng thời gian bị thay đổi; hủy phân vùng.', 1;
    -- $PARTITION phải biên dịch sau khi PF được tạo. GROUP BY cho số dòng chính xác.
    EXEC sys.sp_executesql N'INSERT #PhanBo08 (SoPhanVung, SoDong)
        SELECT $PARTITION.pf_LUOT_CHECK_IN_Thang(ThoiGianVao), COUNT_BIG(*)
        FROM dbo.LUOT_CHECK_IN GROUP BY $PARTITION.pf_LUOT_CHECK_IN_Thang(ThoiGianVao);';
    IF (SELECT ISNULL(SUM(SoDong), 0) FROM #PhanBo08) <> @SoDongSau
        THROW 52023, N'Tổng số dòng các phân vùng không khớp COUNT_BIG.', 1;
    COMMIT;
    IF @XactAbortCu = 0 SET XACT_ABORT OFF;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK;
    IF @XactAbortCu = 0 SET XACT_ABORT OFF;
    THROW;
END CATCH;

/* ---------- Mở rộng mốc tháng tương lai (tùy chọn, mặc định tắt) ----------
   Thêm các mốc đầu tháng liên tiếp cho đến @MoRongDenMoc bằng SPLIT RANGE.
   Chỉ tách vùng biên phải khi vùng đó còn rỗng, nên không có dòng nào bị dời.
   Mỗi lần SPLIT phải chỉ định lại NEXT USED cho partition scheme.
   Mốc đích đã có sẵn thì không làm gì, nên chạy lại cùng giá trị không tạo thêm
   phân vùng. Chỉ mở rộng về tương lai. Không dùng giữa các lượt đo hiệu năng.
   Bước này chạy trong giao dịch riêng, sau khi giao dịch cài đặt ở trên đã COMMIT.
   Nếu mở rộng lỗi hoặc kiểm tra sau khi tách không đạt, chỉ các mốc vừa thêm bị
   rollback; cấu trúc phân vùng đã cài vẫn giữ nguyên. Khi đó script dừng trước
   phần in kết quả: chạy lại với @MoRongDenMoc = NULL để xem bảng (a) và (b).
   --------------------------------------------------------------------- */
DECLARE @SoMocThem INT = 0, @FanoutTruocMR INT, @MocCuoiTruocMR DATETIME2(0),
        @MocDichMR DATETIME2(0), @MocThemMR DATETIME2(0), @DongTruocMR BIGINT;
IF @MoRongDenMoc IS NOT NULL
BEGIN
    SET @MocDichMR = CONVERT(DATETIME2(0), @MoRongDenMoc);
    BEGIN TRY
        SET XACT_ABORT ON;
        BEGIN TRAN;
        -- Khóa bảng để không có lượt ghi mới rơi vào vùng biên trong lúc tách.
        SELECT @DongTruocMR = COUNT_BIG(*) FROM dbo.LUOT_CHECK_IN WITH (TABLOCKX, HOLDLOCK);
        SELECT @FanoutTruocMR = fanout FROM sys.partition_functions WHERE function_id = @PFID;
        SELECT @MocCuoiTruocMR = MAX(CONVERT(DATETIME2(0), value))
        FROM sys.partition_range_values WHERE function_id = @PFID;
        IF @FanoutTruocMR IS NULL OR @MocCuoiTruocMR IS NULL
            THROW 52054, N'Không đọc được partition function để mở rộng.', 1;

        IF EXISTS (SELECT 1 FROM sys.partition_range_values
                   WHERE function_id = @PFID AND CONVERT(DATETIME2(0), value) = @MocDichMR)
            PRINT N'Mốc đích đã có trong partition function; không SPLIT.';
        ELSE IF @MocDichMR < @MocCuoiTruocMR
            THROW 52055, N'Mốc đích nằm trước mốc cuối hiện có và không phải mốc đang có; script chỉ mở rộng về tương lai.', 1;
        ELSE
        BEGIN
            IF @FanoutTruocMR + DATEDIFF(MONTH, @MocCuoiTruocMR, @MocDichMR) > 1000
                THROW 52051, N'Mốc đích làm vượt giới hạn an toàn 1000 partition.', 1;
            IF EXISTS (SELECT 1 FROM dbo.LUOT_CHECK_IN WHERE ThoiGianVao >= @MocCuoiTruocMR)
                THROW 52052, N'Vùng biên phải đã có dữ liệu; không tự SPLIT vùng có dữ liệu.', 1;

            SET @MocThemMR = DATEADD(MONTH, 1, @MocCuoiTruocMR);
            WHILE @MocThemMR <= @MocDichMR
            BEGIN
                -- Sau mỗi lần SPLIT, partition scheme không còn filegroup NEXT USED.
                EXEC sys.sp_executesql N'ALTER PARTITION SCHEME ps_LUOT_CHECK_IN_Thang NEXT USED [PRIMARY];';
                EXEC sys.sp_executesql N'ALTER PARTITION FUNCTION pf_LUOT_CHECK_IN_Thang() SPLIT RANGE (@MocMoi);',
                    N'@MocMoi DATETIME2(0)', @MocThemMR;
                SET @SoMocThem += 1;
                IF @MocThemMR = @MocDichMR BREAK;
                SET @MocThemMR = DATEADD(MONTH, 1, @MocThemMR);
            END;

            -- Kiểm tra sau khi tách: số phân vùng, mốc cuối, mốc liên tiếp, alignment, dữ liệu.
            IF (SELECT fanout FROM sys.partition_functions WHERE function_id = @PFID) <> @FanoutTruocMR + @SoMocThem
               OR (SELECT MAX(CONVERT(DATETIME2(0), value)) FROM sys.partition_range_values
                   WHERE function_id = @PFID) <> @MocDichMR
               OR EXISTS (SELECT 1 FROM sys.partition_range_values r
                   LEFT JOIN sys.partition_range_values prev ON prev.function_id = r.function_id AND prev.boundary_id = r.boundary_id - 1
                   WHERE r.function_id = @PFID AND
                   (r.value IS NULL OR DAY(CONVERT(DATETIME2(0), r.value)) <> 1 OR CONVERT(TIME(0), CONVERT(DATETIME2(0), r.value)) <> '00:00:00'
                    OR (prev.boundary_id IS NOT NULL AND DATEDIFF(MONTH, CONVERT(DATETIME2(0), prev.value), CONVERT(DATETIME2(0), r.value)) <> 1)))
               OR EXISTS (SELECT 1 FROM sys.indexes i WHERE i.object_id = @Obj AND i.data_space_id = @PSID
                   AND (SELECT COUNT(*) FROM sys.partitions p WHERE p.object_id = i.object_id AND p.index_id = i.index_id)
                       <> @FanoutTruocMR + @SoMocThem)
               OR (SELECT COUNT_BIG(*) FROM dbo.LUOT_CHECK_IN) <> @DongTruocMR
               OR EXISTS (SELECT 1 FROM dbo.LUOT_CHECK_IN WHERE ThoiGianVao >= @MocCuoiTruocMR)
                THROW 52053, N'Kiểm tra sau SPLIT không đạt; rollback toàn bộ mốc vừa thêm.', 1;
            PRINT CONCAT(N'Đã thêm ', @SoMocThem, N' mốc tháng; mốc cuối mới: ', CONVERT(CHAR(10), @MocDichMR, 23), N'.');
        END;
        COMMIT;
        IF @XactAbortCu = 0 SET XACT_ABORT OFF;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK;
        IF @XactAbortCu = 0 SET XACT_ABORT OFF;
        THROW;
    END CATCH;
    SELECT @MoRongDenMoc AS MocDichYeuCau, @MocCuoiTruocMR AS MocCuoiTruocKhiMoRong,
           @SoMocThem AS SoMocDaThem, @FanoutTruocMR AS SoPhanVungTruoc,
           @FanoutTruocMR + @SoMocThem AS SoPhanVungSau;
END;

/* ---------- Kết quả cài đặt (không phải số đo hiệu năng truy vấn) ---------- */
SELECT @SoDongTruoc AS SoDongTruoc, @SoDongSau AS SoDongSau, @Min AS NgayNhoNhat,
       @Max AS NgayLonNhat, @DaPhanVung AS DaCoPhanVungTuTruoc,
       @IdentityTruoc AS IdentityTruoc, @IdentitySau AS IdentitySau,
       CAST(1 AS BIT) AS PK_DuyNhatToanBang, CAST(1 AS BIT) AS FK_CHECK_GiuNguyen,
       DATEDIFF_BIG(MILLISECOND, @BatDau, SYSDATETIME()) AS ThoiGianCaiDatKiemTra_ms;

-- (a) Bảng phân bố: gồm cả partition rỗng. RANGE RIGHT: [TuMoc, DenMoc).
SELECT p.partition_number AS PhanVung,
       CONVERT(DATETIME2(0), lo.value) AS TuMoc_BaoGom,
       CONVERT(DATETIME2(0), hi.value) AS DenMoc_KhongBaoGom,
       fg.name AS Filegroup_, ISNULL(b.SoDong, 0) AS SoDong,
       p.rows AS SoDongMetadata_ThamKhao
FROM sys.partitions p
JOIN sys.destination_data_spaces d ON d.partition_scheme_id = @PSID AND d.destination_id = p.partition_number
JOIN sys.filegroups fg ON fg.data_space_id = d.data_space_id
LEFT JOIN sys.partition_range_values lo ON lo.function_id = @PFID AND lo.boundary_id = p.partition_number - 1
LEFT JOIN sys.partition_range_values hi ON hi.function_id = @PFID AND hi.boundary_id = p.partition_number
LEFT JOIN #PhanBo08 b ON b.SoPhanVung = p.partition_number
WHERE p.object_id = @Obj AND p.index_id = @CX
ORDER BY p.partition_number;

-- (b) Kiểm tra aligned: cùng PS, PF và partition key, không chỉ type = 'PS'.
SELECT i.name AS ChiMuc, i.type_desc AS Loai, ds.name AS DataSpace, ds.type AS DataSpaceType,
       pf.name AS PartitionFunction, c.name AS PartitionKey,
       (SELECT COUNT(*) FROM sys.partitions p WHERE p.object_id = i.object_id AND p.index_id = i.index_id) AS SoPhanVung,
       CAST(CASE WHEN ds.data_space_id = @PSID AND pf.function_id = @PFID AND c.name = N'ThoiGianVao'
                 THEN 1 ELSE 0 END AS BIT) AS Aligned,
       CASE WHEN i.index_id = @PK THEN N'PK toàn bảng, non-aligned có chủ đích'
            ELSE N'Phân vùng theo tháng, aligned' END AS VaiTro
FROM sys.indexes i JOIN sys.data_spaces ds ON ds.data_space_id = i.data_space_id
LEFT JOIN sys.partition_schemes ps ON ps.data_space_id = ds.data_space_id
LEFT JOIN sys.partition_functions pf ON pf.function_id = ps.function_id
LEFT JOIN sys.index_columns ic ON ic.object_id = i.object_id AND ic.index_id = i.index_id AND ic.partition_ordinal = 1
LEFT JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
WHERE i.object_id = @Obj AND i.index_id > 0 ORDER BY i.index_id;

-- Khi chạy lại sau nhiều tháng, không tự SPLIT vùng đã chứa dữ liệu.
DECLARE @MocDauThuc DATETIME2(0), @MocCuoiThuc DATETIME2(0);
SELECT @MocDauThuc = MIN(CONVERT(DATETIME2(0), value)), @MocCuoiThuc = MAX(CONVERT(DATETIME2(0), value))
FROM sys.partition_range_values WHERE function_id = @PFID;
IF @Min < @MocDauThuc OR @Max >= @MocCuoiThuc
    PRINT N'CẢNH BÁO: Có dữ liệu ở vùng biên. Cần lập kế hoạch bảo trì ranh giới.';
ELSE IF DATEDIFF(MONTH, @Max, @MocCuoiThuc) < 4
    PRINT N'CẢNH BÁO: Không còn đủ ba tháng dự phòng. Đặt @MoRongDenMoc để thêm mốc tháng.';

/* ---------- Kiểm thử trùng mã tùy chọn ----------
   Chọn mã đã tồn tại, chèn cùng mã với thời gian khác trong cùng tháng
   và tháng kế tiếp. CX ghép không thể tự chặn hai trường hợp này; PK phải chặn.
   Chỉ chạy offline trên bản sao sau khi đo. Không dùng DBCC CHECKIDENT.
   ROLLBACK cả khi INSERT bất ngờ thành công; tắt IDENTITY_INSERT khi kết thúc.
   --------------------------------------------------------------------- */
IF @ThuTrungMa = 1
BEGIN
    DECLARE @MaThu INT, @VaoGoc DATETIME2(0), @VaoThu DATETIME2(0),
            @DauThangThu DATETIME2(0), @K INT = 1, @LoiThu INT, @MsgThu NVARCHAR(4000);
    SELECT TOP (1) @MaThu = MaCheckIn, @VaoGoc = ThoiGianVao
    FROM dbo.LUOT_CHECK_IN ORDER BY MaCheckIn;
    IF @MaThu IS NULL OR IDENT_CURRENT(N'dbo.LUOT_CHECK_IN') IS NULL
        OR @MaThu > IDENT_CURRENT(N'dbo.LUOT_CHECK_IN')
        THROW 52033, N'Không xác định được mã thử an toàn cho IDENTITY_INSERT.', 1;
    SET @DauThangThu = DATEFROMPARTS(YEAR(@VaoGoc), MONTH(@VaoGoc), 1);
    DECLARE @KQTrung TABLE (Lan INT, MaCheckIn INT, ThoiGianVao DATETIME2(0), PhanVungGoc INT, PhanVungThu INT, MaLoi INT, ThongBao NVARCHAR(4000));
    WHILE @K <= 2
    BEGIN
        SET @VaoThu = CASE WHEN @K = 1 THEN DATEADD(SECOND, 1, @DauThangThu)
                           ELSE DATEADD(MONTH, 1, @DauThangThu) END;
        IF @VaoThu = @VaoGoc SET @VaoThu = DATEADD(SECOND, 1, @VaoThu);
        -- Kiểm tra vùng thực tế (không chỉ khác tháng theo lịch).
        DECLARE @PGoc INT, @PThu INT;
        EXEC sys.sp_executesql N'SELECT @a = $PARTITION.pf_LUOT_CHECK_IN_Thang(@x), @b = $PARTITION.pf_LUOT_CHECK_IN_Thang(@y);',
            N'@x DATETIME2(0), @y DATETIME2(0), @a INT OUTPUT, @b INT OUTPUT', @VaoGoc, @VaoThu, @PGoc OUTPUT, @PThu OUTPUT;
        IF (@K = 1 AND @PGoc <> @PThu) OR (@K = 2 AND @PGoc = @PThu)
            THROW 52034, N'Không chọn được đúng vùng kiểm thử; kiểm tra ranh giới.', 1;
        SET @LoiThu = NULL; SET @MsgThu = NULL;
        SET XACT_ABORT OFF;
        BEGIN TRY
            BEGIN TRAN;
            SET IDENTITY_INSERT dbo.LUOT_CHECK_IN ON;
            INSERT dbo.LUOT_CHECK_IN (MaCheckIn, MaHV, MaCua, MaCN, ThoiGianVao, ThoiGianRa)
            SELECT MaCheckIn, MaHV, MaCua, MaCN, @VaoThu, NULL
            FROM dbo.LUOT_CHECK_IN WHERE MaCheckIn = @MaThu;
            SET IDENTITY_INSERT dbo.LUOT_CHECK_IN OFF;
            ROLLBACK;
        END TRY
        BEGIN CATCH
            SELECT @LoiThu = ERROR_NUMBER(), @MsgThu = ERROR_MESSAGE();
            IF XACT_STATE() <> 0 ROLLBACK;
            SET IDENTITY_INSERT dbo.LUOT_CHECK_IN OFF;
        END CATCH;
        IF @XactAbortCu = 1 SET XACT_ABORT ON;
        IF @LoiThu IS NULL OR @LoiThu NOT IN (2601,2627) OR @MsgThu NOT LIKE N'%PK_LUOT_CHECK_IN%'
            THROW 52035, N'Kiểm thử không nhận được lỗi trùng PK như mong đợi; kiểm tra bản sao.', 1;
        IF (SELECT COUNT_BIG(*) FROM dbo.LUOT_CHECK_IN WHERE MaCheckIn = @MaThu) <> 1
            OR IDENT_CURRENT(N'dbo.LUOT_CHECK_IN') <> @IdentitySau
            THROW 52043, N'Dữ liệu hoặc IDENTITY thay đổi sau thử trùng mã.', 1;
        INSERT @KQTrung VALUES (@K, @MaThu, @VaoThu, @PGoc, @PThu, @LoiThu, @MsgThu);
        SET @K += 1;
    END;
    SELECT * FROM @KQTrung;
END;

/* ---------- Bảo trì tùy chọn: thực nghiệm riêng, sau khi đo 09 ----------
   PK non-aligned của bảng chính không cho phép TRUNCATE PARTITION.
   Tháng được chọn là tháng đã kết thúc có nhiều dòng nhất: đây là trường hợp khối
   lượng lớn nhất, không phải khối lượng trung bình của một tháng.
   Dựng bảng thử nghiệm fully aligned từ một tháng log thật + một dòng ở
   vùng khác làm đối chứng. Không sao chép FK/CHECK/IDENTITY nghiệp vụ;
   chỉ so sánh hai cách xóa trên cùng cấu trúc và cùng tập dòng thử nghiệm.
   Mỗi lần dựng bảng và xóa trong một giao dịch, ROLLBACK cả bảng thử.
   Không có DELETE/TRUNCATE trên dbo.LUOT_CHECK_IN. Không đo thời gian dựng
   bảng, kiểm tra hay rollback. Đo delta logical_reads của request như 09;
   chịu ảnh hưởng cache và thứ tự chạy, không phải benchmark tuyệt đối.
   Đây không phải số đo xóa bảng nghiệp vụ.
   --------------------------------------------------------------------- */
IF @ThuBaoTri = 1
BEGIN
    DECLARE @P INT, @Tu DATETIME2(0), @Den DATETIME2(0), @DongThang BIGINT, @MaDoiChung INT;
    SELECT TOP (1) @P = b.SoPhanVung, @DongThang = b.SoDong,
           @Tu = CONVERT(DATETIME2(0), lo.value), @Den = CONVERT(DATETIME2(0), hi.value)
    FROM #PhanBo08 b
    JOIN sys.partition_range_values lo ON lo.function_id = @PFID AND lo.boundary_id = b.SoPhanVung - 1
    JOIN sys.partition_range_values hi ON hi.function_id = @PFID AND hi.boundary_id = b.SoPhanVung
    WHERE b.SoDong > 0 AND CONVERT(DATETIME2(0), hi.value) <= DATEFROMPARTS(YEAR(SYSDATETIME()), MONTH(SYSDATETIME()), 1)
    ORDER BY b.SoDong DESC, b.SoPhanVung;   -- tháng đã kết thúc có nhiều dòng nhất
    IF @P IS NULL THROW 52024, N'Không có partition tháng cũ đủ hai mốc và có dữ liệu.', 1;
    IF OBJECT_ID(N'dbo.LUOT_CHECK_IN_08_BaoTri') IS NOT NULL
        THROW 52025, N'Tên bảng thử đã tồn tại; không tự ý xóa.', 1;
    IF @CoIXHV = 0 OR @CoIXCN = 0
        THROW 52036, N'Hãy chạy 07 trước khi thử bảo trì để có đủ hai IX.', 1;
    SELECT TOP (1) @MaDoiChung = MaCheckIn FROM dbo.LUOT_CHECK_IN
        WHERE ThoiGianVao < @Tu OR ThoiGianVao >= @Den ORDER BY MaCheckIn;
    IF @MaDoiChung IS NULL THROW 52037, N'Cần ít nhất một dòng ở vùng khác để đối chứng.', 1;
    DECLARE @KQ TABLE (ThaoTac NVARCHAR(30), PhanVung INT, TuMoc DATETIME2(0), DenMoc DATETIME2(0),
                       SoDong BIGINT, LogicalReads BIGINT, ThoiGian_ms BIGINT);
    DECLARE @Lan INT = 1, @r0 BIGINT, @r1 BIGINT, @t0 DATETIME2(7), @ms BIGINT, @DongCon BIGINT,
            @DongNgoai BIGINT, @ThaoTac NVARCHAR(30);
    WHILE @Lan <= 2
    BEGIN
        BEGIN TRY
            SET XACT_ABORT ON;
            BEGIN TRAN;
            -- Giữ tập nguồn ổn định; copy chỉ tháng cần đo + một dòng ngoài tháng.
            SELECT @DongCon = COUNT_BIG(*) FROM dbo.LUOT_CHECK_IN WITH (TABLOCKX, HOLDLOCK)
            WHERE ThoiGianVao >= @Tu AND ThoiGianVao < @Den;
            IF @DongCon <> @DongThang THROW 52038, N'Dữ liệu nguồn đã đổi; dừng thử bảo trì.', 1;
            -- SELECT INTO với JOIN không chuyển thuộc tính IDENTITY sang bảng thử.
            EXEC sys.sp_executesql N'SELECT ci.MaCheckIn, ci.MaHV, ci.MaCua, ci.MaCN, ci.ThoiGianVao, ci.ThoiGianRa
                INTO dbo.LUOT_CHECK_IN_08_BaoTri
                FROM dbo.LUOT_CHECK_IN ci CROSS JOIN (SELECT 1 AS n) x
                WHERE (ci.ThoiGianVao >= @Tu AND ci.ThoiGianVao < @Den) OR ci.MaCheckIn = @MaDC;',
                N'@Tu DATETIME2(0), @Den DATETIME2(0), @MaDC INT', @Tu, @Den, @MaDoiChung;
            EXEC sys.sp_executesql N'CREATE UNIQUE CLUSTERED INDEX CX_08_BaoTri
                ON dbo.LUOT_CHECK_IN_08_BaoTri (ThoiGianVao, MaCheckIn) ON ps_LUOT_CHECK_IN_Thang(ThoiGianVao);
                CREATE NONCLUSTERED INDEX IX_08_BaoTri_HV ON dbo.LUOT_CHECK_IN_08_BaoTri (MaHV, ThoiGianVao DESC)
                INCLUDE (MaCN, ThoiGianRa) ON ps_LUOT_CHECK_IN_Thang(ThoiGianVao);
                CREATE NONCLUSTERED INDEX IX_08_BaoTri_CN ON dbo.LUOT_CHECK_IN_08_BaoTri (MaCN, ThoiGianVao)
                INCLUDE (MaHV) ON ps_LUOT_CHECK_IN_Thang(ThoiGianVao);';
            EXEC sys.sp_executesql N'SELECT @Trong = COUNT_BIG(*) FROM dbo.LUOT_CHECK_IN_08_BaoTri WHERE ThoiGianVao >= @Tu AND ThoiGianVao < @Den;
                SELECT @Ngoai = COUNT_BIG(*) FROM dbo.LUOT_CHECK_IN_08_BaoTri WHERE ThoiGianVao < @Tu OR ThoiGianVao >= @Den;',
                N'@Tu DATETIME2(0), @Den DATETIME2(0), @Trong BIGINT OUTPUT, @Ngoai BIGINT OUTPUT', @Tu, @Den, @DongCon OUTPUT, @DongNgoai OUTPUT;
            IF @DongCon <> @DongThang OR @DongNgoai <> 1 THROW 52039, N'Bản thử không đúng tập dữ liệu.', 1;
            IF @Lan = 1
            BEGIN
                SET @ThaoTac = N'TRUNCATE PARTITION';
                SET @SQL = N'TRUNCATE TABLE dbo.LUOT_CHECK_IN_08_BaoTri WITH (PARTITIONS (' + CONVERT(NVARCHAR(12), @P) + N'));';
            END
            ELSE
            BEGIN
                SET @ThaoTac = N'DELETE theo tháng';
                SET @SQL = N'DELETE FROM dbo.LUOT_CHECK_IN_08_BaoTri WHERE ThoiGianVao >= @Tu AND ThoiGianVao < @Den;';
            END;
            SELECT @r0 = logical_reads FROM sys.dm_exec_requests WHERE session_id = @@SPID;
            SET @t0 = SYSDATETIME();
            EXEC sys.sp_executesql @SQL, N'@Tu DATETIME2(0), @Den DATETIME2(0)', @Tu, @Den;
            SET @ms = DATEDIFF_BIG(MILLISECOND, @t0, SYSDATETIME());
            SELECT @r1 = logical_reads FROM sys.dm_exec_requests WHERE session_id = @@SPID;
            IF @r0 IS NULL OR @r1 IS NULL OR @r1 < @r0 THROW 52028, N'Không đo được logical_reads của request.', 1;
            EXEC sys.sp_executesql N'SELECT @Trong = COUNT_BIG(*) FROM dbo.LUOT_CHECK_IN_08_BaoTri WHERE ThoiGianVao >= @Tu AND ThoiGianVao < @Den;
                SELECT @Ngoai = COUNT_BIG(*) FROM dbo.LUOT_CHECK_IN_08_BaoTri WHERE ThoiGianVao < @Tu OR ThoiGianVao >= @Den;',
                N'@Tu DATETIME2(0), @Den DATETIME2(0), @Trong BIGINT OUTPUT, @Ngoai BIGINT OUTPUT', @Tu, @Den, @DongCon OUTPUT, @DongNgoai OUTPUT;
            IF @DongCon <> 0 OR @DongNgoai <> 1 THROW 52026, N'Phép thử không xóa đúng vùng hoặc ảnh hưởng dòng đối chứng.', 1;
            ROLLBACK;
            IF @XactAbortCu = 0 SET XACT_ABORT OFF;
            IF OBJECT_ID(N'dbo.LUOT_CHECK_IN_08_BaoTri') IS NOT NULL
                OR (SELECT COUNT_BIG(*) FROM dbo.LUOT_CHECK_IN) <> @SoDongSau
                THROW 52027, N'Kiểm tra sau ROLLBACK không đạt.', 1;
            INSERT @KQ VALUES (@ThaoTac, @P, @Tu, @Den, @DongThang, @r1 - @r0, @ms);
        END TRY
        BEGIN CATCH
            IF XACT_STATE() <> 0 ROLLBACK;
            IF @XactAbortCu = 0 SET XACT_ABORT OFF;
            THROW;
        END CATCH;
        SET @Lan += 1;
    END;
    SELECT N'Bảng thử fully aligned, không phải LUOT_CHECK_IN nghiệp vụ; tháng đã kết thúc có nhiều dòng nhất' AS PhamVi, * FROM @KQ;
    PRINT N'Đã rollback cả hai bảng thử; dữ liệu nghiệp vụ không bị xóa.';
END;
DROP TABLE #PhanBo08;
GO

/* =====================================================================
   HƯỚNG DẪN ĐO VÀ THU BẰNG CHỨNG – thực hiện thủ công từng bước.
   Script này không tự chạy phép đo nào và không sửa file của thành viên khác.
   Phép đo dùng 09_measure.sql của nhóm, bằng một bản chạy riêng chỉ đổi nhãn @GiaiDoan.
   Các SELECT cuối file 09 dành cho hai nhãn Baseline và Sau tối ưu; dùng truy vấn ở mục V.

   I. ĐIỀU KIỆN ĐỂ CÁC LƯỢT ĐO SO SÁNH ĐƯỢC
   1. Cùng một CSDL, một lần seed, cùng máy, cùng phiên bản thủ tục. Không seed lại,
      không chạy web hay job trong lúc đo. Đo mọi trạng thái trong cùng một ngày.
   2. 09 tự chọn tham số theo SYSDATETIME() và dữ liệu hiện có. Sau mỗi lượt, đối chiếu
      dòng PRINT "Tham số": MaHV, MaCua, LichGhi và Ngay phải giống nhau giữa các lượt và
      không rỗng. 09 cố định ngày báo cáo 2026-12-06: kiểm tra ngày này có dữ liệu.
      Tham số khác nhau thì hai lượt không so sánh được.
   3. Cột Loi phải NULL ở mọi dòng. Loi NULL chỉ cho biết không có exception: một số thủ
      tục trả RETURN 1 khi từ chối mà 09 không thu nhận. Vì vậy cần hai lớp kiểm chứng:
      a) Tổng thể: chạy 10_kiem_chung.sql trước và sau 08; hai kết quả phải giống nhau.
         Bước này không thay cho việc xác minh từng thủ tục mà 09 đã đo.
      b) Từng thủ tục ghi được đo: gọi lại với đúng tham số trong dòng PRINT, lấy mã trả
         về, trong giao dịch có ROLLBACK. Mã 0 là thao tác đã thực hiện. Mẫu cho Q1.1 và
         Q1.3 (bước chèn lượt đang mở giống bước chuẩn bị Q1.3 của 09):

         BEGIN TRAN;
         DECLARE @rc INT;
         EXEC @rc = dbo.usp_CheckIn <MaHV>, '<MaCua>';
         SELECT @rc AS MaTraVe_CheckIn;
         INSERT INTO dbo.LUOT_CHECK_IN (MaHV, MaCua, MaCN, ThoiGianVao)
         SELECT <MaHV>, MaCua, MaCN, DATEADD(HOUR, -1, SYSDATETIME())
         FROM dbo.CUA_KIEM_SOAT WHERE MaCua = '<MaCua>';
         EXEC @rc = dbo.usp_CheckOut <MaHV>;
         SELECT @rc AS MaTraVe_CheckOut;
         ROLLBACK;
   4. 09 và 10 không đặt QUOTED_IDENTIFIER. Chạy bằng sqlcmd (ODBC) thì thêm -I, nếu
      không bước chuẩn bị của Q2.6 báo lỗi 1934 vì LICH_HEN_PT có chỉ mục lọc của 02.
      07 và 10 không có USE: chỉ định CSDL FitLifeHub khi chạy (sqlcmd: -d FitLifeHub).
   5. Giữ @MoRongDenMoc = NULL, @ThuBaoTri = 0, @ThuTrungMa = 0 trong suốt các lượt đo.
      Không thêm mốc phân vùng giữa các lượt.
   6. Tắt Actual Execution Plan khi chạy 09 và 10. 09 xóa bộ đệm trước lần đo và rollback
      các thao tác ghi; IDENTITY vẫn có thể tăng dù rollback. Lệnh DBCC DROPCLEANBUFFERS
      của 09 xóa bộ đệm của cả SQL Server instance, không riêng FitLifeHub: không mất dữ
      liệu, nhưng CSDL khác trên cùng instance sẽ chậm lại tạm thời. Không đo khi CSDL
      khác trên instance đang được sử dụng.
   7. 09 lưu một mẫu cho mỗi thao tác. Số trang đọc ổn định hơn CPU và thời gian; nếu số
      trang đọc lệch giữa hai lần đo cùng trạng thái, tìm nguyên nhân (tham số, kế hoạch
      thực thi) trước khi dùng số liệu.
   8. usp_CheckOut và usp_LichSuCheckIn sắp theo ThoiGianVao. Nếu một hội viên có hai lượt
      trùng thời điểm, thứ tự giữa hai dòng đó không xác định, trước cũng như sau phân vùng.

   II. NĂM TRẠNG THÁI (nhãn không quá 20 ký tự, theo cột GiaiDoan của 09)
      Nhãn                 02 và 03   8 IX của 07   08     IX theo MaHV
      Baseline vật lý      có         không         chưa   –
      Chỉ index            có         có            chưa   không phân vùng
      Chỉ partition        có         không         có     –
      Index + Partition    có         có            có     aligned (mặc định)
      Index + Part NA      có         có            có     trên [PRIMARY] (tùy chọn)
   Bước đo Baseline của README (trước 02, 03) thuộc phần so sánh chung của nhóm. Phần
   phân vùng dùng Baseline vật lý để ràng buộc và trigger giống nhau ở mọi trạng thái.

   III. TRÌNH TỰ
   1. Dựng CSDL theo README: 01, 04, seed (kiểm tra bằng kiem_tra_seed), 06, 02, 03.
   2. Đo 09 với N'Baseline vật lý'.
   3. Chạy 07. Đo 09 với N'Chỉ index'. Chạy 10_kiem_chung và lưu kết quả.
   4. Bỏ đúng 8 IX do 07 tạo (không bỏ PK, UX, trigger). Thao tác thực nghiệm thủ công,
      KHÔNG thuộc cài đặt partition mặc định:

      USE FitLifeHub;
      DROP INDEX IF EXISTS IX_LUOT_CHECK_IN_MaHV_ThoiGianVao ON dbo.LUOT_CHECK_IN;
      DROP INDEX IF EXISTS IX_LUOT_CHECK_IN_MaCN_ThoiGianVao ON dbo.LUOT_CHECK_IN;
      DROP INDEX IF EXISTS IX_HOA_DON_MaHV_ThoiDiemLap ON dbo.HOA_DON;
      DROP INDEX IF EXISTS IX_HOA_DON_MaCN_ThoiDiemLap ON dbo.HOA_DON;
      DROP INDEX IF EXISTS IX_GOI_DA_MUA_MaHV_LoaiGoi_NgayHetHan ON dbo.GOI_DA_MUA;
      DROP INDEX IF EXISTS IX_LICH_HEN_PT_MaHD_STT ON dbo.LICH_HEN_PT;
      DROP INDEX IF EXISTS IX_LICH_HEN_PT_MaHV_NgayTap ON dbo.LICH_HEN_PT;
      DROP INDEX IF EXISTS IX_LICH_HEN_PT_NgayTap ON dbo.LICH_HEN_PT;

   5. Chạy 08 với tham số mặc định. Kết quả phải có CX aligned, PK trên [PRIMARY], chưa có
      hai IX của 07. Đo 09 với N'Chỉ partition'.
   6. Chạy lại 07 trong FitLifeHub. SQL Server mặc định tạo hai IX của LUOT_CHECK_IN trên
      partition scheme của bảng. Chạy lại 08 để kiểm tra (không dựng lại), chụp bảng (a)
      và (b). Đo 09 với N'Index + Partition'. Chạy lại 10_kiem_chung, đối chiếu bước 3.
   7. Tùy chọn – biến thể IX theo MaHV không phân vùng (xem mục VI):

      CREATE NONCLUSTERED INDEX IX_LUOT_CHECK_IN_MaHV_ThoiGianVao
          ON dbo.LUOT_CHECK_IN (MaHV, ThoiGianVao DESC) INCLUDE (MaCN, ThoiGianRa)
          WITH (DROP_EXISTING = ON) ON [PRIMARY];

      Đo 09 với N'Index + Part NA'. Ở trạng thái này, chạy lại 08 sẽ dừng ở lỗi 52021 vì
      thiết kế mặc định yêu cầu IX aligned. Khôi phục thiết kế mặc định rồi chạy lại 08:

      CREATE NONCLUSTERED INDEX IX_LUOT_CHECK_IN_MaHV_ThoiGianVao
          ON dbo.LUOT_CHECK_IN (MaHV, ThoiGianVao DESC) INCLUDE (MaCN, ThoiGianRa)
          WITH (DROP_EXISTING = ON) ON ps_LUOT_CHECK_IN_Thang(ThoiGianVao);

   IV. MƯỜI MỘT THAO TÁC CẦN XEM (mã theo 09)
      Q1.1   Check-in                        chi phí ghi thêm một cấu trúc
      Q1.3   Check-out                       tìm theo MaHV, không có mốc thời gian dưới
      Q2.6   HLV ghi kết quả buổi PT         tìm lượt khớp theo MaHV, MaCN trong ngày tập
      Q2.8   Job chốt lịch cuối ngày         như Q2.6, cho mọi lịch của ngày
      Q4.1c  50 lượt check-in gần nhất       tìm theo MaHV, không có mốc thời gian dưới
      Q4.4   Job nhắc gia hạn                lượt trong 30 ngày gần nhất
      Q5.1A  Check-in trong ngày, bản gốc    lọc theo cửa và khoảng ngày
      Q5.1B  Check-in trong ngày, theo MaCN  lọc theo chi nhánh và khoảng ngày
      Q5.2A  Tỷ lệ lấp đầy, bản gốc          báo cáo chạy thẳng trên log (VĐ3)
      Q5.2B  Tỷ lệ lấp đầy, bảng tổng hợp    ngày đã qua chỉ đọc bảng tổng hợp
      Q5.3   Job nạp thống kê lấp đầy        đọc log của một ngày
   Q5.2B với ngày đã qua chủ yếu đọc THONG_KE_LAP_DAY_GIO: không quy lợi ích của bảng
   tổng hợp cho phân vùng.

   V. TỔNG HỢP KẾT QUẢ (đối chiếu theo Ma, không theo STT)
   SELECT k.Ma, k.MoTa, k.GiaiDoan, k.LogicalReads, k.CPU_ms, k.ThoiGian_ms, k.Loi
   FROM dbo.KQ_DO_HIEU_NANG k
   WHERE k.GiaiDoan IN (N'Baseline vật lý', N'Chỉ index', N'Chỉ partition',
                        N'Index + Partition', N'Index + Part NA')
     AND k.Ma IN ('Q1.1','Q1.3','Q2.6','Q2.8','Q4.1c','Q4.4','Q5.1A','Q5.1B','Q5.2A','Q5.2B','Q5.3')
   ORDER BY k.STT, CASE k.GiaiDoan WHEN N'Baseline vật lý' THEN 1 WHEN N'Chỉ index' THEN 2
                                   WHEN N'Chỉ partition' THEN 3 WHEN N'Index + Partition' THEN 4
                                   ELSE 5 END;

   -- Bảng ngang để chép vào báo cáo (NULL nếu thiếu phép đo; kiểm tra Loi ở truy vấn trên):
   SELECT k.Ma, MAX(k.MoTa) AS MoTa,
          MAX(CASE WHEN k.GiaiDoan = N'Baseline vật lý' THEN k.LogicalReads END) AS B0_Reads,
          MAX(CASE WHEN k.GiaiDoan = N'Chỉ index' THEN k.LogicalReads END) AS Index_Reads,
          MAX(CASE WHEN k.GiaiDoan = N'Chỉ partition' THEN k.LogicalReads END) AS Partition_Reads,
          MAX(CASE WHEN k.GiaiDoan = N'Index + Partition' THEN k.LogicalReads END) AS KetHop_Reads,
          MAX(CASE WHEN k.GiaiDoan = N'Index + Part NA' THEN k.LogicalReads END) AS KetHopNA_Reads,
          MAX(CASE WHEN k.GiaiDoan = N'Baseline vật lý' THEN k.ThoiGian_ms END) AS B0_ms,
          MAX(CASE WHEN k.GiaiDoan = N'Chỉ index' THEN k.ThoiGian_ms END) AS Index_ms,
          MAX(CASE WHEN k.GiaiDoan = N'Chỉ partition' THEN k.ThoiGian_ms END) AS Partition_ms,
          MAX(CASE WHEN k.GiaiDoan = N'Index + Partition' THEN k.ThoiGian_ms END) AS KetHop_ms,
          MAX(CASE WHEN k.GiaiDoan = N'Index + Part NA' THEN k.ThoiGian_ms END) AS KetHopNA_ms
   FROM dbo.KQ_DO_HIEU_NANG k
   WHERE k.GiaiDoan IN (N'Baseline vật lý', N'Chỉ index', N'Chỉ partition',
                        N'Index + Partition', N'Index + Part NA')
     AND k.Ma IN ('Q1.1','Q1.3','Q2.6','Q2.8','Q4.1c','Q4.4','Q5.1A','Q5.1B','Q5.2A','Q5.2B','Q5.3')
   GROUP BY k.Ma ORDER BY MIN(k.STT);

   VI. CHỌN VỊ TRÍ IX THEO MaHV (aligned hay trên [PRIMARY])
   Điều kiện hợp lệ: hai lượt 'Index + Partition' và 'Index + Part NA' có cùng tham số
   PRINT, cột Loi NULL, kết quả 10_kiem_chung giống nhau.
   Tiêu chí: tổng số trang đọc mỗi ngày, tính bằng tần suất nhân LogicalReads trên sáu
   thao tác dùng chỉ mục này. Tần suất lấy từ bảng tần suất của báo cáo giai đoạn 1;
   1.800 là tần suất của cả chức năng chứa Q4.1c nên là cận trên.

   SELECT k.GiaiDoan,
          COUNT(*) AS SoDong, COUNT(DISTINCT k.Ma) AS SoThaoTac,
          COUNT(k.LogicalReads) AS SoDongCoSoDo,
          SUM(CASE WHEN k.Loi IS NOT NULL THEN 1 ELSE 0 END) AS SoDongLoi,
          CASE WHEN COUNT(*) = 6 AND COUNT(DISTINCT k.Ma) = 6 AND COUNT(k.LogicalReads) = 6
                    AND SUM(CASE WHEN k.Loi IS NOT NULL THEN 1 ELSE 0 END) = 0
               THEN SUM(CONVERT(BIGINT, t.TanSuatNgay) * k.LogicalReads) END AS TongTrangDocMoiNgay
   FROM dbo.KQ_DO_HIEU_NANG k
   JOIN (VALUES ('Q1.1', 25000), ('Q1.3', 25000), ('Q2.6', 600),
                ('Q2.8', 1), ('Q4.1c', 1800), ('Q4.4', 1)) t(Ma, TanSuatNgay) ON t.Ma = k.Ma
   WHERE k.GiaiDoan IN (N'Index + Partition', N'Index + Part NA')
   GROUP BY k.GiaiDoan;

   Chỉ so sánh khi cả hai nhãn đều có SoDong = SoThaoTac = SoDongCoSoDo = 6 và
   SoDongLoi = 0. Thiếu thao tác, trùng dòng, có lỗi hoặc thiếu số đo thì
   TongTrangDocMoiNgay là NULL; nhãn không có dòng nào thì không xuất hiện.

   Ngưỡng do nhóm tự đặt: chỉ chuyển sang [PRIMARY] khi tổng của 'Index + Part NA' thấp
   hơn ít nhất 10% và Q1.1 không xấu đi rõ rệt; ngược lại giữ aligned. Ngoài số trang đọc,
   ghi nhận CPU, thời gian và Actual Partition Count để giải thích. Phép đo dùng một hội
   viên (MaHV do 09 chọn) nên kết luận có giới hạn về mẫu.
   Nếu chọn [PRIMARY]: phải sửa 08 (phần dựng IX và phần kiểm tra alignment) để 08 tự đặt
   lại chỉ mục sau khi 07 chạy; không sửa 07.

   VII. KẾ HOẠCH THỰC THI (chụp ở trạng thái 'Index + Partition', riêng từng EXEC)
   Xem Actual Partition Count ở toán tử truy xuất LUOT_CHECK_IN, không phải chỉ mục của
   bảng khác. Dùng đúng MaHV trong dòng PRINT của 09, không dùng mã hội viên tùy ý.
      EXEC dbo.usp_CheckInTrongNgay 'CN01', '2026-12-06';
      EXEC dbo.usp_LichSuCheckIn <MaHV đã đo>;
   Thủ tục ghi thì bọc trong BEGIN TRAN ... ROLLBACK:
      EXEC dbo.usp_NapThongKeLapDay '2026-12-06';
      EXEC dbo.usp_CheckOut <MaHV đã đo>;     (cần một lượt đang mở, như bước chuẩn bị Q1.3 của 09)
   Không có SSMS: bật SET STATISTICS XML ON trước EXEC để lấy kế hoạch thực tế dạng XML.
   Số phân vùng được đọc là điều cần kiểm chứng, không khẳng định trước khi có kế hoạch.

   VIII. DIỄN GIẢI
   - Cài 08 đổi đồng thời clustered key, thêm PK nonclustered và phân vùng. Chênh lệch giữa
     'Baseline vật lý' và 'Chỉ partition', hoặc giữa 'Chỉ index' và 'Index + Partition', là
     tác động của cả giải pháp; không tách riêng được phần của partition elimination.
   - 'Chỉ partition' so với 'Index + Partition' cho biết tác động của 8 IX trên bảng đã
     phân vùng.
   - Q1.1 so giữa 'Chỉ index' và 'Index + Partition' cho biết chi phí ghi thêm. Khi đối
     chiếu với mục tiêu 50 ms của VĐ1, lưu ý đây là một lượt đo đơn, không có tải đồng thời.

   IX. MỞ RỘNG VÀ BẢO TRÌ
   - Thêm mốc tháng: đặt @MoRongDenMoc bằng mốc đầu tháng xa nhất cần có, ví dụ
     '2027-07-01', rồi chạy lại 08. Script chỉ tách vùng biên phải còn rỗng, làm trong một
     giao dịch và kiểm tra lại sau khi tách. Thực hiện định kỳ trước khi hết tháng dự
     phòng; script in cảnh báo khi không còn đủ ba tháng. Không thực hiện giữa các lượt đo.
   - Vùng biên đã có dữ liệu: script dừng, không tự tách. Tách vùng có dữ liệu phải dời
     dòng và ghi log nhiều, cần lên kế hoạch riêng.
   - PK toàn bảng không phân vùng nên không SWITCH hay TRUNCATE trực tiếp từng phân vùng
     của bảng nghiệp vụ. Có thể REBUILD CX và các IX aligned theo từng phân vùng.
   - Không TRUNCATE dữ liệu thật: lịch sử hội viên, báo cáo và đối soát cần log.
   - Thử TRUNCATE và DELETE trên bảng sao chép: @ThuBaoTri = 1, sau khi đo xong.
   - Thử trùng MaCheckIn: @ThuTrungMa = 1, sau khi đo xong.
   ===================================================================== */
