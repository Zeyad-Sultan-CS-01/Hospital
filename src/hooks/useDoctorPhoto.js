import { useEffect, useRef, useState } from 'react';
import { ROLES } from '../models/enums.js';
import { getStoredProfilePhoto } from '../services/profilePhotoStore.js';
import { getProfilePhotoUrl } from '../services/profileImages.js';

export function resolveDoctorPhoto(doctorId, uploadedPhoto = '') {
  return uploadedPhoto || getProfilePhotoUrl({ id: doctorId, role: ROLES.DOCTOR }) || '';
}

export function useDoctorPhoto(doctorId) {
  const fallback = doctorId ? getProfilePhotoUrl({ id: doctorId, role: ROLES.DOCTOR }) || '' : '';
  const [photoUrl, setPhotoUrl] = useState(fallback);
  const requestId = useRef(0);

  useEffect(() => {
    let active = true;
    const effectRequestId = ++requestId.current;
    if (!doctorId) {
      setPhotoUrl('');
      return () => {
        active = false;
      };
    }
    const load = async () => {
      const uploaded = await getStoredProfilePhoto(doctorId).catch(() => '');
      if (active && effectRequestId === requestId.current) {
        setPhotoUrl(resolveDoctorPhoto(doctorId, uploaded));
      }
    };
    setPhotoUrl(fallback);
    load();

    const onPhotoChange = (event) => {
      if (event.detail?.id === doctorId) load();
    };
    window.addEventListener('shifaa:profile-photo-change', onPhotoChange);
    return () => {
      active = false;
      window.removeEventListener('shifaa:profile-photo-change', onPhotoChange);
    };
  }, [doctorId, fallback]);

  return photoUrl;
}
