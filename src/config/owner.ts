/**
 * Dedicated Owner Configuration
 * 
 * Pre-configured fixed email ID and identity for the Owner.
 * The system operates with a single user role: Owner.
 */
export const OWNER_CONFIG = {
  // Define/change the Owner's fixed login email ID here:
  email: "owner@furnish.com",

  // Owner profile defaults
  name: "Furniture Studio Owner",
  phone: "9900000001",
  role: "OWNER" as const,
};
