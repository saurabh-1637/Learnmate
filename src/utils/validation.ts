export interface LoginValues {
  email: string;
  password: string;
}

export interface SignupValues {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface ValidationErrors {
  fullName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateFullName(name: string): string | undefined {
  const trimmed = name.trim();
  if (!trimmed) {
    return 'Full name is required.';
  }
  if (trimmed.length < 2) {
    return 'Please enter at least 2 characters.';
  }
  return undefined;
}

export function validateEmail(email: string): string | undefined {
  const trimmed = email.trim();
  if (!trimmed) {
    return 'Student email is required.';
  }
  if (!EMAIL_PATTERN.test(trimmed)) {
    return 'Please enter a valid student email address.';
  }
  return undefined;
}

export function validatePassword(password: string, enforceLength = false): string | undefined {
  if (!password) {
    return 'Password is required.';
  }
  if (password.length > 128) {
    return 'Password cannot exceed 128 characters.';
  }
  if (enforceLength) {
    if (password.length < 8) {
      return 'Password must be at least 8 characters long.';
    }
    if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
      return 'Password must include at least one letter and one number.';
    }
  }
  return undefined;
}

export function validateConfirmPassword(
  password: string,
  confirmPassword: string
): string | undefined {
  if (!confirmPassword) {
    return 'Please confirm your password.';
  }
  if (password !== confirmPassword) {
    return 'Passwords do not match.';
  }
  return undefined;
}

export function validateLoginForm(values: LoginValues): ValidationErrors {
  const errors: ValidationErrors = {};
  const emailError = validateEmail(values.email);
  const passwordError = validatePassword(values.password, false);

  if (emailError) errors.email = emailError;
  if (passwordError) errors.password = passwordError;
  return errors;
}

export function validateSignupForm(values: SignupValues): ValidationErrors {
  const errors: ValidationErrors = {};
  const nameError = validateFullName(values.fullName);
  const emailError = validateEmail(values.email);
  const passwordError = validatePassword(values.password, true);
  const confirmError = validateConfirmPassword(values.password, values.confirmPassword);

  if (nameError) errors.fullName = nameError;
  if (emailError) errors.email = emailError;
  if (passwordError) errors.password = passwordError;
  if (confirmError) errors.confirmPassword = confirmError;
  return errors;
}
