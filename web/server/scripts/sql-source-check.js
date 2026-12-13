/**
 * Đối chiếu tĩnh giữa website và mã nguồn SQL của nhóm:  npm run sql:check  (chạy từ thư mục web/ trong repository)
 * Chỉ ĐỌC file sql/06_procedures.sql; không kết nối cơ sở dữ liệu, không sửa file nào.
 * Kiểm tra: (1) 27 Stored Procedure website gọi đều được định nghĩa; (2) tham số trong danh mục của backend có trong
 * định nghĩa; (3) mọi cột mà giao diện đọc đều xuất hiện trong thân Stored Procedure.
 * Đây là kiểm tra theo văn bản, không thay cho việc chạy thật trên SQL Server (npm run db:check).
 */
import fs from 'node:fs';
import path from 'node:path';
import { WEB_ROOT } from '../src/config/env.js';
import { PROCEDURES } from '../src/database/procedures.js';
import { expectedShapes } from './lib/readProbes.js';

const file = process.argv[2] ? path.resolve(process.argv[2]) : path.resolve(WEB_ROOT, '../sql/06_procedures.sql');
if (!fs.existsSync(file)) {
  console.error(`Không tìm thấy ${file}. Chạy lệnh trong repository của nhóm, hoặc truyền đường dẫn: npm run sql:check -- <đường dẫn tới 06_procedures.sql>`);
  process.exit(1);
}
const source = fs.readFileSync(file, 'utf8');
const bodies = new Map();
const pattern = /CREATE\s+(?:OR\s+ALTER\s+)?PROC(?:EDURE)?\s+(?:dbo\.)?\[?(\w+)\]?([\s\S]*?)(?=^\s*GO\s*$)/gim;
for (const match of source.matchAll(pattern)) bodies.set(match[1], match[2]);

const shapes = await expectedShapes();
let problems = 0;
const hasWord = (text, word) => new RegExp(`(?<![\\w@])${word}(?!\\w)`, 'i').test(text);

for (const [name, spec] of Object.entries(PROCEDURES)) {
  const body = bodies.get(name);
  if (!body) { console.log(`THIẾU  ${name}: không có định nghĩa trong file SQL`); problems += 1; continue; }
  const notes = [];
  for (const p of spec.params) if (!new RegExp(`@${p.name}(?!\\w)`, 'i').test(body)) notes.push(`tham số @${p.name} không có trong định nghĩa`);
  const columns = (shapes.get(name) ?? []).flat().filter(Boolean);
  for (const column of columns) if (!hasWord(body, column)) notes.push(`cột ${column} không xuất hiện trong thân SP`);
  if (notes.length) { problems += notes.length; console.log(`LỆCH   ${name}: ${notes.join('; ')}`); }
  else console.log(`khớp   ${name} (${spec.params.length} tham số${columns.length ? `, ${columns.length} cột` : ''})`);
}
console.log(problems === 0
  ? `\n${Object.keys(PROCEDURES).length} Stored Procedure: tham số và tên cột khớp với ${path.relative(process.cwd(), file)} (đối chiếu theo văn bản).`
  : `\n${problems} điểm lệch. Xem lại adapter tương ứng trong server/src/services hoặc báo cho người phụ trách SQL.`);
process.exitCode = problems === 0 ? 0 : 1;
