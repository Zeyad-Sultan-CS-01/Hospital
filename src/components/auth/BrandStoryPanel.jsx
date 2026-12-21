import { Link } from 'react-router-dom';
import Icon from '../ui/Icon.jsx';
import ShifaaLogoMark from '../ui/ShifaaLogoMark.jsx';

const HERO_IMAGE =
  'https://images.unsplash.com/photo-1666886573419-aaaca27447de?auto=format&fit=crop&w=1440&q=85';

export default function BrandStoryPanel({ eyebrow, title, description, features, privacy, brand }) {
  return (
    <aside className="auth-register-visual">
      <img
        className="auth-register-visual__photo"
        src={HERO_IMAGE}
        alt=""
        // eslint-disable-next-line react/no-unknown-property
        fetchpriority="high"
        onError={(event) => {
          event.currentTarget.hidden = true;
        }}
      />
      <div className="auth-register-visual__overlay" />
      <div className="auth-register-visual__content">
        <Link className="auth-register-brand" to="/" aria-label={brand}>
          <ShifaaLogoMark className="auth-register-brand__mark" />
          <span>
            <strong>Shifaa</strong>
            <small>{brand}</small>
          </span>
        </Link>
        <div className="auth-register-story">
          <span className="auth-register-story__eyebrow">{eyebrow}</span>
          <h2>{title}</h2>
          <p>{description}</p>
          <ul className="auth-register-features">
            {features.map((feature) => (
              <li key={feature.label}>
                <span className="auth-register-features__icon">
                  <Icon name={feature.icon} size={18} />
                </span>
                {feature.label}
              </li>
            ))}
          </ul>
        </div>
        {privacy && <p className="auth-register-visual__footnote">{privacy}</p>}
      </div>
    </aside>
  );
}
