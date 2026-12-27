export function calculateAge(value) {
  if (!value) return 0;
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return 0;
  const today = new Date();
  let age = today.getFullYear() - date.getFullYear();
  if (today.getMonth() < date.getMonth() || (today.getMonth() === date.getMonth() && today.getDate() < date.getDate())) age -= 1;
  return Math.max(0, age);
}

export function getFullName(title, firstName, lastName) {
  return [title, firstName?.trim(), lastName?.trim()].filter(Boolean).join(" ");
}
