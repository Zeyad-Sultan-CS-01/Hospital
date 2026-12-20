import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Avatar from './Avatar.jsx';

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
});
