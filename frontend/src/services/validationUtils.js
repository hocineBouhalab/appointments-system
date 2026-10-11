/**
 * Validation utilities for form inputs
 */

export const validateEmail = (email) => {
  if (!email || typeof email !== 'string') return false;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

export const validatePhone = (phone) => {
  if (!phone || typeof phone !== 'string') return false;
  const phoneRegex = /^[\d\s\-+()]+$/;
  return phoneRegex.test(phone) && phone.replace(/\D/g, '').length >= 7;
};

export const validateName = (name) => {
  if (!name || typeof name !== 'string') return false;
  return name.trim().length >= 2 && name.trim().length <= 100;
};

export const validatePrice = (price) => {
  const num = Number(price);
  return !isNaN(num) && num > 0;
};

export const validateDate = (date) => {
  if (!date) return false;
  const dateObj = new Date(date);
  if (!(dateObj instanceof Date) || isNaN(dateObj)) return false;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  dateObj.setHours(0, 0, 0, 0);
  return dateObj >= now;
};

export const validateTime = (time) => {
  if (!time || typeof time !== 'string') return false;
  const timeRegex = /^\d{2}:\d{2}$/;
  return timeRegex.test(time);
};

export const validateNotEmpty = (value) => {
  return value && String(value).trim().length > 0;
};

export const validateMinLength = (value, min) => {
  return value && String(value).trim().length >= min;
};

export const validateMaxLength = (value, max) => {
  return !value || String(value).trim().length <= max;
};
