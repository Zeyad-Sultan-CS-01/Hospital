# Shifaa Hospital

Arabic-first hospital appointment management demo built with React and Vite. The frontend demonstrates patient registration and sign-in, appointment booking, and role-specific patient, reception, and doctor workflows using fictional data.

> **Demo only:** This is a frontend-only project. Authentication and records are stored in the browser and are not production security or a substitute for a backend. Do not enter real medical information.

## Features

- Arabic RTL and English LTR sign-in and patient registration
- Light and dark themes across public, authentication, and signed-in screens
- Public healthcare landing page with appointment discovery, specialties, doctors, and booking steps
- Photo-led clinician cards and profile screens with resilient initials fallbacks
- Patient-only public registration with email and password validation
- Salted PBKDF2 password verifiers using the browser Web Crypto API
- Existing patient, doctor, and reception demo accounts
- Patient booking, rescheduling, cancellation, and medical record demo screens
- Reception scheduling, including today, upcoming, and all appointments
- Doctor daily visit workflow and role-specific route guards
- Responsive layouts, accessible form feedback, loading and empty states

## Technology

React 18, React Router, Vite, JavaScript, CSS, Vitest, React Testing Library, ESLint, and Prettier.

## Requirements and setup

Use Node.js 20.19+ or 22.12+ and npm.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. For a production build, run `npm run build`; deploy `dist/` to a static host configured with SPA fallback to `index.html`.

## Demo login credentials

These predefined accounts are public demo credentials and must not be reused for real services.

| Role      | Username    | Password       |
| --------- | ----------- | -------------- |
| Patient   | `patient`   | `patient123`   |
| Reception | `reception` | `reception123` |
| Doctor    | `doctor`    | `doctor123`    |

New registrations can only create patient accounts. Doctor and reception accounts remain predefined demo users.

## Authentication data and limitations

Registered demo accounts are stored in browser `localStorage`, separately from the current session. Passwords are not saved as plaintext: a random salt and PBKDF2 SHA-256 verifier are stored instead. Session expiration and logout are handled by the frontend. Browser storage is specific to that browser profile and device; it does not synchronize across devices and can be cleared or edited by the user.

This implementation is for demonstration only. LocalStorage, client-side password derivation, and route guards do not provide secure production authentication or server authorization. A production service needs a backend for account management, authentication, authorization, and durable data storage. Appointment and medical data in the mock service is fictional and held in memory.

## Scripts

| Command                | Purpose                              |
| ---------------------- | ------------------------------------ |
| `npm run dev`          | Start the Vite development server    |
| `npm run build`        | Build deployable static assets       |
| `npm run preview`      | Preview the production build locally |
| `npm run lint`         | Run ESLint                           |
| `npm run format`       | Format project files with Prettier   |
| `npm run format:check` | Check Prettier formatting            |
| `npm run test`         | Run the Vitest suite once            |

## Screenshots

Add current screenshots to `.screenshots/` before publishing a portfolio listing.

## Demo imagery and content

Doctor names, profile details, ratings, appointment records, and accounts are fictional demo data. Clinician portraits and landing/authentication photographs are illustrative Unsplash images, not photos of the fictional Shifaa clinicians. The interface labels doctor imagery as demo content and links to the [Unsplash license](https://unsplash.com/license). Images load from Unsplash with constrained widths and quality; the local `/doctor-placeholder.svg` illustration is used if a clinician portrait fails to load. User accounts without portraits retain initials avatars. For offline availability, replace remote image URLs with approved, locally hosted assets.
