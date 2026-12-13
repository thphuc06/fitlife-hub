import sql from 'mssql';
import { SpError } from './errors.js';

function toSqlType(p) {
  switch (p.sql) {
    case 'Int': return sql.Int;
    case 'SmallInt': return sql.SmallInt;
    case 'TinyInt': return sql.TinyInt;
    case 'Char': return sql.Char(p.length);
    case 'NVarChar': return sql.NVarChar(p.length); // Unicode: bắt buộc cho các nhãn tiếng Việt có dấu
    case 'Date': return sql.Date;
    case 'Time': return sql.Time(p.scale ?? 0);
    default: throw new Error(`Unsupported SQL type ${p.sql}`);
  }
}

/**
 * Driver thật: gọi Stored Procedure trên SQL Server qua thư viện mssql (tedious).
 * Không có câu lệnh SQL nghiệp vụ nào ở đây. Câu SELECT duy nhất là serverClock(),
 * chỉ đọc đồng hồ máy chủ để chẩn đoán múi giờ và gợi ý trên giao diện; tắt được bằng DB_CLOCK_QUERY=false.
 */
export function createMssqlDriver(config) {
  const { db, missingDb } = config;
  let poolPromise = null;

  const poolConfig = {
    server: db.server,
    port: db.port,
    database: db.database,
    user: db.user,
    password: db.password,
    requestTimeout: db.requestTimeoutMs,
    connectionTimeout: db.connectionTimeoutMs,
    pool: { max: 10, min: 0, idleTimeoutMillis: 30000 },
    options: {
      encrypt: db.encrypt,
      trustServerCertificate: db.trustServerCertificate,
      useUTC: true, // xem database/serialize.js
      enableArithAbort: true,
    },
  };

  async function getPool() {
    if (missingDb.length > 0) {
      throw new SpError({ category: 'not_configured', internalMessage: `missing ${missingDb.join(',')}` });
    }
    if (!poolPromise) {
      const pool = new sql.ConnectionPool(poolConfig);
      pool.on('error', () => { poolPromise = null; });
      poolPromise = pool.connect().catch((err) => {
        poolPromise = null;
        throw err;
      });
    }
    return poolPromise;
  }

  return {
    source: 'sqlserver',

    async execute(name, spec, params) {
      const pool = await getPool();
      const request = pool.request();
      for (const p of spec.params) {
        if (p.output) request.output(p.name, toSqlType(p));
        else request.input(p.name, toSqlType(p), params[p.name]);
      }
      const result = await request.execute(name);
      return {
        returnValue: result.returnValue,
        recordsets: Array.from(result.recordsets || [], (rows) => Array.from(rows)),
        // Chỉ tên cột (metadata), dùng cho công cụ kiểm tra hình dạng kết quả; không chứa dữ liệu.
        columns: Array.from(result.recordsets || [], (rows) => Object.keys(rows.columns ?? {})),
        output: result.output || {},
      };
    },

    /** Đồng hồ của máy chủ SQL Server, dạng chuỗi không múi giờ. Không phải truy vấn nghiệp vụ. */
    async serverClock() {
      if (!db.clockQuery) return null;
      const pool = await getPool();
      const result = await pool.request().query(
        "SELECT CONVERT(varchar(19), SYSDATETIME(), 126) AS ServerNow, DATENAME(TZOFFSET, SYSDATETIMEOFFSET()) AS TzOffset",
      );
      const row = result.recordset?.[0];
      return row ? { now: row.ServerNow, tzOffset: row.TzOffset } : null;
    },

    async close() {
      if (!poolPromise) return;
      const pool = await poolPromise.catch(() => null);
      poolPromise = null;
      if (pool) await pool.close();
    },
  };
}
