import { Link } from 'react-router-dom'

export function NotFound() {
  return <div className="p-10 text-center"><h1 className="mb-2 text-2xl font-bold">404</h1><p className="mb-4">Page not found.</p><Link to="/" className="text-brand-600">Back to home</Link></div>
}

export function Forbidden() {
  return <div className="p-10 text-center"><h1 className="mb-2 text-2xl font-bold">403</h1><p className="mb-4">You do not have permission to access this page.</p><Link to="/" className="text-brand-600">Back to home</Link></div>
}
