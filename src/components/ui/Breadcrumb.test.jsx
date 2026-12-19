import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Breadcrumb from './Breadcrumb.jsx';

describe('Breadcrumb', () => {
  it('renders links for intermediate items and marks the last item as current', () => {
    render(
      <MemoryRouter>
        <Breadcrumb
          items={[
            { label: 'التخصصات', to: '/' },
            { label: 'طبيب', to: '/doctors/1' },
            { label: 'حجز' },
          ]}
        />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'التخصصات' })).toHaveAttribute('href', '/');
    expect(screen.getByText('حجز')).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByRole('link', { name: 'حجز' })).not.toBeInTheDocument();
  });

  it('exposes an accessible navigation landmark', () => {
    render(
      <MemoryRouter>
        <Breadcrumb items={[{ label: 'الرئيسية' }]} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('navigation', { name: 'مسار التنقّل' })).toBeInTheDocument();
  });
});
