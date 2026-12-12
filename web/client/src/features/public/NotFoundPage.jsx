import { Wordmark } from '../../components/Wordmark.jsx';
import { Button } from '../../components/Button.jsx';
import { PATHS } from '../../routes/paths.js';

export default function NotFoundPage() {
  return (
    <div className="theme-public">
      <main className="shell notfound">
        <Wordmark size={22} />
        <h1 className="page-title">Không có trang này</h1>
        <p>Đường dẫn bạn mở không thuộc FitLife Hub.</p>
        <Button to={PATHS.home} variant="primary">Về trang chủ</Button>
      </main>
    </div>
  );
}
