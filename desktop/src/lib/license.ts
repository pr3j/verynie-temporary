import { invoke } from "@tauri-apps/api/core";

export interface LicenseStatus {
  licensed: boolean;
  reason?: string;
}

export async function getLicenseStatus(): Promise<LicenseStatus> {
  const raw = await invoke<{ licensed: boolean; reason?: string }>("license_status");
  return { licensed: raw.licensed, reason: raw.reason };
}

export async function activateLicense(path: string): Promise<void> {
  await invoke("activate_license", { path });
}
