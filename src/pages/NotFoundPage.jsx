import { Link } from 'react-router-dom';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

export default function NotFoundPage() {
  useDocumentTitle('الصفحة غير موجودة');
  return (
    <div className="page page--narrow">
      <div className="card state state--empty">
        <h1>الصفحة غير موجودة</h1>
        <p className="muted">الرابط الذي طلبته غير متاح.</p>
        <Link className="btn btn--primary" to="/">
          العودة للرئيسية
        </Link>
      </div>
    </div>
  );
}
