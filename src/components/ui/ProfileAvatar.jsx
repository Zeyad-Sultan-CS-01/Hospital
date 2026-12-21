import Avatar from './Avatar.jsx';
import { getProfileFallbackUrl, getProfilePhotoUrl } from '../../services/profileImages.js';

/** Shared role-aware profile image used in the sidebar and account menu. */
export default function ProfileAvatar({ user, role = user?.role, size = 40, className = '' }) {
  return (
    <Avatar
      name={user?.name ?? ''}
      src={getProfilePhotoUrl(user)}
      doctorId={role === 'doctor' ? user?.id : ''}
      fallbackSrc={getProfileFallbackUrl(role)}
      size={size}
      className={className}
      alt=""
    />
  );
}
