export type Role = 'admin' | 'security';

export function getRole(): Role {
  return (localStorage.getItem('gt_role') as Role) ?? 'admin';
}

export function setRole(role: Role): void {
  localStorage.setItem('gt_role', role);
}

export function clearRole(): void {
  localStorage.removeItem('gt_role');
}
