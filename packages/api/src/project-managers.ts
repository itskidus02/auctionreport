/**
 * Shared Project Manager constants and types. Safe to import from client
 * components: this module contains no database or environment access.
 */
export const PROJECT_MANAGERS_COLLECTION = "projectManager";

export const DEFAULT_PROJECT_MANAGER_NAME = "Default Project Manager";
export const DEFAULT_PROJECT_MANAGER_TITLE = "Default";

export type ProjectManagerListItem = {
  id: string;
  name: string;
  title: string;
  productOwnerCount: number;
  isDefault: boolean;
  createdAt: string;
};
