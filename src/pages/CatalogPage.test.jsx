import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CatalogPage from './CatalogPage.jsx';

vi.mock('../services/mockApi.js', () => ({
  catalogApi: {
    listSpecialties: vi.fn().mockResolvedValue([]),
    listDoctors: vi.fn().mockResolvedValue([]),
  },
}));

describe('CatalogPage hero photo', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('restores the original medical photo and removes the unrelated figure attribution', async () => {
    render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>,
    );

    const photo = await screen.findByRole('img', { name: 'طبيب يتحدث مع مريض خلال موعد طبي' });

    expect(photo).toHaveAttribute(
      'src',
      expect.stringContaining('photo-1666886573419-aaaca27447de'),
    );
    expect(screen.getByText('تجربة رعاية مترابطة')).toBeInTheDocument();
    expect(document.querySelector('a[href*="wikimedia.org"]')).not.toBeInTheDocument();
    expect(
      document.querySelector('a[href*="creativecommons.org/licenses/by-sa"]'),
    ).not.toBeInTheDocument();
  });
});
