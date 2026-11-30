import { Link } from 'react-router-dom';
export default function NotFound() {
  return <div className="not-found"><div className="not-found-code">404</div><h1>Page not found</h1><p>The requested EventPulse workspace does not exist.</p><Link to="/command-center" className="primary-button">Return to Command Center</Link></div>;
}
