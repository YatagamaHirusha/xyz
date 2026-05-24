import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div>
      <h1>Not found</h1>
      <p className="muted">That page doesn’t exist.</p>
      <Link to="/">Back home</Link>
    </div>
  );
}
