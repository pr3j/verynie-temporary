/**
 * Durable Projects storage: SQLite via src-tauri/src/commands/projects.rs,
 * replacing the web build's `projects` React array (which only ever lived
 * in the single "verynie:workspace" JSON blob). Shape matches what
 * ProjectsTab / VerynieApp already expect: {id, name, notes, colors,
 * harmonyType, createdAt, ...}.
 */
import { invoke } from "@tauri-apps/api/core";

export interface Project {
  id: string;
  name: string;
  notes: string;
  colors: string[];
  harmonyType: string;
  createdAt: string;
  updatedAt: string;
}

export async function listProjects(): Promise<Project[]> {
  return invoke<Project[]>("list_projects");
}

export async function createProject(
  name: string,
  notes: string,
  colors: string[],
  harmonyType: string
): Promise<Project> {
  return invoke<Project>("create_project", { name, notes, colors, harmonyType });
}

export async function updateProject(
  id: string,
  name: string,
  notes: string,
  colors: string[],
  harmonyType: string
): Promise<Project> {
  return invoke<Project>("update_project", { id, name, notes, colors, harmonyType });
}

export async function deleteProject(id: string): Promise<void> {
  return invoke("delete_project", { id });
}
