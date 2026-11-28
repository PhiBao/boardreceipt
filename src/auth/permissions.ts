export const roles = ["viewer", "board_member", "treasurer", "admin"] as const;
export type Role = (typeof roles)[number];

const rank: Record<Role, number> = {
  viewer: 0,
  board_member: 1,
  treasurer: 2,
  admin: 3,
};

export function can(role: Role, required: Role): boolean {
  return rank[role] >= rank[required];
}

export function assertRole(role: Role, required: Role): void {
  if (!can(role, required)) {
    throw new Error(`Role ${role} cannot perform an action requiring ${required}`);
  }
}

export function assertAssociationAccess(resourceAssociationId: string, membershipAssociationId: string): void {
  if (resourceAssociationId !== membershipAssociationId) {
    throw new Error("Association access denied.");
  }
}
