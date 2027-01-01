import apiClient, { ApiError } from "./apiClient";

const path = userId => "/users/" + encodeURIComponent(userId) + "/glucose-readings";

function validReading(row) {
  return Boolean(row?.id) && row.unit === "mg/dL" && Number.isFinite(row.value) &&
    Number.isFinite(Date.parse(row.recordedAt));
}

export async function saveReading(userId, reading) {
  const saved = await apiClient.post(path(userId), reading);
  if (!validReading(saved) || saved.mealId !== (reading.mealId ?? null)) {
    throw new ApiError("Unexpected saved reading.", 201, "INVALID_RESPONSE");
  }
  return saved;
}

export async function getReadings(userId, { mealId, offset, limit = 20, signal } = {}) {
  const data = await apiClient.get(path(userId), { params: { mealId, offset, limit }, signal });
  if (data.userId !== userId || !Array.isArray(data.readings) || typeof data.hasMore !== "boolean" ||
      data.readings.some(row => !validReading(row) || (mealId && row.mealId !== mealId))) {
    throw new ApiError("Unexpected glucose history.", 200, "INVALID_RESPONSE");
  }
  return data;
}
