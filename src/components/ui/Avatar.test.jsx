import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import Avatar from './Avatar.jsx';

vi.mock('../../hooks/useDoctorPhoto.js', () => ({
  useDoctorPhoto: (doctorId) => (doctorId ? 'blob:uploaded' : ''),
  resolveDoctorPhoto: (doctorId) => (doctorId ? '/images/doctors/doctor-01.webp' : ''),
}));

describe('Avatar', () => {
  it('uses the supplied professional fallback image when the remote photo fails', () => {
    const { container } = render(
      <Avatar
        name="د. سامي عبد الله"
        src="https://images.example.test/doctor.jpg"
        fallbackSrc="/doctor-placeholder.svg"
        alt="صورة توضيحية للطبيب د. سامي عبد الله"
      />,
    );

    fireEvent.error(container.querySelector('img'));

    expect(container.querySelector('img')).toHaveAttribute('src', '/doctor-placeholder.svg');
    expect(container.querySelector('img')).toHaveAttribute('alt', '');
  });

  it('keeps initials for user avatars without a fallback image', () => {
    const { container } = render(<Avatar name="موظف الاستقبال" />);
    expect(container.querySelector('.avatar--fallback')).toHaveTextContent('ما');
  });

  it('falls back to the mapped doctor portrait before the placeholder', () => {
    const { container } = render(
      <Avatar
        name="د. سامي عبد الله"
        doctorId="dr_1"
        fallbackSrc="/doctor-placeholder.svg"
        alt="صورة الطبيب"
      />,
    );

    fireEvent.error(container.querySelector('img'));
    expect(container.querySelector('img')).toHaveAttribute('src', '/images/doctors/doctor-01.webp');

    fireEvent.error(container.querySelector('img'));
    expect(container.querySelector('img')).toHaveAttribute('src', '/doctor-placeholder.svg');
  });
});
