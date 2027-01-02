import apiClient, { ApiError } from "./apiClient";

export async function getProfile(signal) {
  const profile = await apiClient.get("/me", { signal });
  if (!profile?.id) throw new ApiError("Invalid profile response.");
  return profile;
}
