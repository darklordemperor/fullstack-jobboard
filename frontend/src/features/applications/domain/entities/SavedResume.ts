export interface SavedResume {
  id: number;
  originalName: string;
  size: number;
  createdAt: string;
  scanStatus?: "legacy" | "pending" | "clean" | "rejected" | "unavailable";
}
