import { HealthResponse } from '../types/health';
import { User, TokenResponse, LoginPayload, RegisterPayload } from '../types/auth';
import {
  Farm,
  FarmCreatePayload,
  FarmUpdatePayload,
  Field,
  FieldCreatePayload,
  FieldUpdatePayload,
  Crop,
  CropCreatePayload,
  CropUpdatePayload,
} from '../types/farm';
import {
  PolygonAreaResponse,
  WaterIntelligenceResponse,
  NominatimLocationResult,
} from '../types/gis';
import {
  SoilProfileResponse,
  WeatherResponse,
  RainfallResponse,
  TerrainResponse,
  WaterIntelligenceCombinedResponse,
  UnifiedFarmAnalysisResponse,
} from '../types/intelligence';
import {
  FarmTask,
  TaskCreatePayload,
  TaskUpdatePayload,
} from '../types/task';
import {
  ActivityTemplate,
  GenerateSuggestionsPayload,
  GenerateSuggestionsResponse,
  CalendarQueryParams,
} from '../types/calendar';
import {
  FarmBudget,
  BudgetPreviewRequest,
  BudgetPreviewResponse,
  BudgetGenerateRequest,
  BudgetUpdateRequest,
  BudgetItem,
  BudgetItemCreate,
  BudgetItemUpdate,
  FarmExpense,
  FarmExpenseCreate,
  HarvestRecord,
  HarvestRecordCreate,
  BudgetFinancialSummary,
  ScenarioAnalysisResponse,
  AIFinancialInsightsResponse,
} from '../types/budget';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

// Token storage helpers
export const TOKEN_KEY = 'agrinexus_access_token';
export const REFRESH_TOKEN_KEY = 'agrinexus_refresh_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredTokens(accessToken: string, refreshToken?: string): void {
  localStorage.setItem(TOKEN_KEY, accessToken);
  if (refreshToken) {
    localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  }
}

export function clearStoredTokens(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}

// Authenticated fetch wrapper
async function apiRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE_URL}${endpoint}`;
  const response = await fetch(url, { ...options, headers });

  if (response.status === 204) {
    return {} as T;
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errorMsg = data?.detail || `API error: ${response.status} ${response.statusText}`;
    throw new Error(errorMsg);
  }

  return data as T;
}

// ---------------------------------------------------------------------------
// System Health (Phase 0)
// ---------------------------------------------------------------------------
export async function fetchHealth(): Promise<{ data: HealthResponse | null; error: string | null; responseTimeMs: number }> {
  const startTime = performance.now();
  const endpoints = [
    `${API_BASE_URL}/health`,
    `${API_BASE_URL}/api/v1/health`,
    '/health',
    '/api/v1/health',
  ];

  let lastError: string | null = null;

  for (const url of endpoints) {
    try {
      const response = await fetch(url, {
        headers: {
          'Accept': 'application/json',
        },
      });

      const responseTimeMs = Math.round(performance.now() - startTime);

      if (response.ok || response.status === 503) {
        const data: HealthResponse = await response.json();
        return { data, error: null, responseTimeMs };
      }
    } catch (err: any) {
      lastError = err?.message || 'Network request failed';
    }
  }

  const responseTimeMs = Math.round(performance.now() - startTime);
  return {
    data: null,
    error: lastError || 'Unable to connect to FastAPI backend service. Ensure backend is running.',
    responseTimeMs,
  };
}

// ---------------------------------------------------------------------------
// Authentication (Phase 1)
// ---------------------------------------------------------------------------
export async function registerApi(payload: RegisterPayload): Promise<User> {
  return apiRequest<User>('/api/v1/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function loginApi(payload: LoginPayload): Promise<TokenResponse> {
  const data = await apiRequest<TokenResponse>('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setStoredTokens(data.access_token, data.refresh_token);
  return data;
}

export async function getMeApi(): Promise<User> {
  return apiRequest<User>('/api/v1/auth/me');
}

// ---------------------------------------------------------------------------
// Farms CRUD (Phase 1)
// ---------------------------------------------------------------------------
export async function getFarmsApi(): Promise<Farm[]> {
  return apiRequest<Farm[]>('/api/v1/farms/');
}

export async function createFarmApi(payload: FarmCreatePayload): Promise<Farm> {
  return apiRequest<Farm>('/api/v1/farms/', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getFarmDetailApi(farmId: string): Promise<Farm> {
  return apiRequest<Farm>(`/api/v1/farms/${farmId}`);
}

export async function updateFarmApi(farmId: string, payload: FarmUpdatePayload): Promise<Farm> {
  return apiRequest<Farm>(`/api/v1/farms/${farmId}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function deleteFarmApi(farmId: string): Promise<void> {
  return apiRequest<void>(`/api/v1/farms/${farmId}`, {
    method: 'DELETE',
  });
}

// ---------------------------------------------------------------------------
// Fields CRUD (Phase 1)
// ---------------------------------------------------------------------------
export async function getFieldsApi(farmId: string): Promise<Field[]> {
  return apiRequest<Field[]>(`/api/v1/farms/${farmId}/fields`);
}

export async function createFieldApi(farmId: string, payload: FieldCreatePayload): Promise<Field> {
  return apiRequest<Field>(`/api/v1/farms/${farmId}/fields`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getFieldDetailApi(fieldId: string): Promise<Field> {
  return apiRequest<Field>(`/api/v1/fields/${fieldId}`);
}

export async function updateFieldApi(fieldId: string, payload: FieldUpdatePayload): Promise<Field> {
  return apiRequest<Field>(`/api/v1/fields/${fieldId}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function deleteFieldApi(fieldId: string): Promise<void> {
  return apiRequest<void>(`/api/v1/fields/${fieldId}`, {
    method: 'DELETE',
  });
}

// ---------------------------------------------------------------------------
// Crops CRUD (Phase 1)
// ---------------------------------------------------------------------------
export async function getCropsApi(fieldId: string): Promise<Crop[]> {
  return apiRequest<Crop[]>(`/api/v1/fields/${fieldId}/crops`);
}

export async function createCropApi(fieldId: string, payload: CropCreatePayload): Promise<Crop> {
  return apiRequest<Crop>(`/api/v1/fields/${fieldId}/crops`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateCropApi(cropId: string, payload: CropUpdatePayload): Promise<Crop> {
  return apiRequest<Crop>(`/api/v1/crops/${cropId}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function deleteCropApi(cropId: string): Promise<void> {
  return apiRequest<void>(`/api/v1/crops/${cropId}`, {
    method: 'DELETE',
  });
}

// ---------------------------------------------------------------------------
// GIS & Spatial Intelligence (Phase 2)
// ---------------------------------------------------------------------------
export async function calculatePolygonAreaApi(boundaryGeojson: any): Promise<PolygonAreaResponse> {
  return apiRequest<PolygonAreaResponse>('/api/v1/gis/calculate-area', {
    method: 'POST',
    body: JSON.stringify({ boundary_geojson: boundaryGeojson }),
  });
}

export async function validateBoundaryApi(boundaryGeojson: any): Promise<import('../types/gis').GeometryValidationResult> {
  return apiRequest<import('../types/gis').GeometryValidationResult>('/api/v1/gis/validate-boundary', {
    method: 'POST',
    body: JSON.stringify({ boundary_geojson: boundaryGeojson }),
  });
}

export async function getElevationProfileApi(
  startLat: number,
  startLon: number,
  endLat: number,
  endLon: number,
  steps: number = 15
): Promise<import('../types/gis').ElevationProfileResponse> {
  return apiRequest<import('../types/gis').ElevationProfileResponse>(
    `/api/v1/gis/elevation-profile?start_lat=${startLat}&start_lon=${startLon}&end_lat=${endLat}&end_lon=${endLon}&steps=${steps}`
  );
}

export async function checkStreetViewAvailabilityApi(
  latitude: number,
  longitude: number
): Promise<import('../types/gis').StreetViewAvailabilityResponse> {
  return apiRequest<import('../types/gis').StreetViewAvailabilityResponse>(
    `/api/v1/gis/street-view-availability?latitude=${latitude}&longitude=${longitude}`
  );
}

export async function analyzeWaterResourcesApi(
  latitude: number,
  longitude: number,
  radiusMeters: number = 10000
): Promise<WaterIntelligenceResponse> {
  return apiRequest<WaterIntelligenceResponse>('/api/v1/gis/water-intelligence', {
    method: 'POST',
    body: JSON.stringify({
      latitude,
      longitude,
      radius_meters: radiusMeters,
    }),
  });
}

export async function saveFarmBoundaryApi(farmId: string, boundaryGeojson: any): Promise<Farm> {
  return apiRequest<Farm>(`/api/v1/gis/farms/${farmId}/boundary`, {
    method: 'PUT',
    body: JSON.stringify({ boundary_geojson: boundaryGeojson }),
  });
}

export async function saveFieldBoundaryApi(fieldId: string, boundaryGeojson: any): Promise<Field> {
  return apiRequest<Field>(`/api/v1/gis/fields/${fieldId}/boundary`, {
    method: 'PUT',
    body: JSON.stringify({ boundary_geojson: boundaryGeojson }),
  });
}

export async function getFarmWaterIntelligenceApi(farmId: string): Promise<WaterIntelligenceResponse> {
  return apiRequest<WaterIntelligenceResponse>(`/api/v1/gis/farms/${farmId}/water-intelligence`);
}

export async function searchNominatimLocation(query: string): Promise<NominatimLocationResult[]> {
  try {
    // Primary: Query backend India-wide location intelligence endpoint (State, District, Taluk, Village, Pincode, GPS coords)
    const backendResults = await apiRequest<NominatimLocationResult[]>(
      `/api/v1/gis/search-locations?query=${encodeURIComponent(query)}&limit=8`
    );
    if (backendResults && backendResults.length > 0) {
      return backendResults;
    }
  } catch (err) {
    console.debug('Backend search fallback:', err);
  }

  // Secondary fallback: Nominatim if online
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&countrycodes=in&q=${encodeURIComponent(query)}&limit=5`,
      {
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'AgriNexusAI/1.0',
        },
      }
    );
    if (res.ok) {
      return await res.json();
    }
  } catch {
    // Ignore fallback failure
  }
  return [];
}

// ---------------------------------------------------------------------------
// Phase 3 Farm Intelligence Services
// ---------------------------------------------------------------------------
export async function getSoilProfileApi(latitude: number, longitude: number): Promise<SoilProfileResponse> {
  return apiRequest<SoilProfileResponse>(`/api/v1/soil?latitude=${latitude}&longitude=${longitude}`);
}

export async function getWeatherApi(latitude: number, longitude: number): Promise<WeatherResponse> {
  return apiRequest<WeatherResponse>(`/api/v1/weather?latitude=${latitude}&longitude=${longitude}`);
}

export async function getRainfallApi(latitude: number, longitude: number): Promise<RainfallResponse> {
  return apiRequest<RainfallResponse>(`/api/v1/rainfall?latitude=${latitude}&longitude=${longitude}`);
}

export async function getTerrainApi(latitude: number, longitude: number): Promise<TerrainResponse> {
  return apiRequest<TerrainResponse>(`/api/v1/terrain?latitude=${latitude}&longitude=${longitude}`);
}

export async function getWaterApi(latitude: number, longitude: number, areaHectares: number = 1.0): Promise<WaterIntelligenceCombinedResponse> {
  return apiRequest<WaterIntelligenceCombinedResponse>(`/api/v1/water?latitude=${latitude}&longitude=${longitude}&area_hectares=${areaHectares}`);
}

export async function getFarmAnalysisApi(
  latitude: number,
  longitude: number,
  areaHectares: number = 1.0,
  farmName?: string,
  refresh: boolean = false
): Promise<UnifiedFarmAnalysisResponse> {
  const query = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    area_hectares: String(areaHectares),
  });
  if (farmName) query.append('farm_name', farmName);
  if (refresh) query.append('refresh', 'true');
  return apiRequest<UnifiedFarmAnalysisResponse>(`/api/v1/farm-analysis?${query.toString()}`);
}

export async function getSavedFarmAnalysisApi(farmId: string, refresh: boolean = false): Promise<UnifiedFarmAnalysisResponse> {
  const query = refresh ? '?refresh=true' : '';
  return apiRequest<UnifiedFarmAnalysisResponse>(`/api/v1/farm-analysis/${farmId}${query}`);
}

// ========================================================
// PHASE 4: MACHINE LEARNING INTELLIGENCE SERVICES
// ========================================================

export async function getCropRecommendationApi(
  payload: import('../types/ml').CropRecommendationRequest
): Promise<import('../types/ml').CropRecommendationResponse> {
  return apiRequest<import('../types/ml').CropRecommendationResponse>('/api/v1/ml/crop-recommendation', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getFertilizerRecommendationApi(
  payload: import('../types/ml').FertilizerRecommendationRequest
): Promise<import('../types/ml').FertilizerRecommendationResponse> {
  return apiRequest<import('../types/ml').FertilizerRecommendationResponse>('/api/v1/ml/fertilizer-recommendation', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getIrrigationRecommendationApi(
  payload: import('../types/ml').IrrigationRecommendationRequest
): Promise<import('../types/ml').IrrigationRecommendationResponse> {
  return apiRequest<import('../types/ml').IrrigationRecommendationResponse>('/api/v1/ml/irrigation-recommendation', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getYieldPredictionApi(
  payload: import('../types/ml').YieldPredictionRequest
): Promise<import('../types/ml').YieldPredictionResponse> {
  return apiRequest<import('../types/ml').YieldPredictionResponse>('/api/v1/ml/yield-prediction', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function detectDiseaseApi(
  file: File,
  cropHint?: string
): Promise<import('../types/ml').DiseaseDetectionResponse> {
  const formData = new FormData();
  formData.append('file', file);
  if (cropHint) formData.append('crop_hint', cropHint);

  const token = getStoredToken();
  const headers: HeadersInit = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}/api/v1/ml/disease-detection`, {
    method: 'POST',
    headers,
    body: formData,
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({ detail: 'Failed to process leaf image.' }));
    throw new Error(errorData.detail || 'Failed to detect leaf disease.');
  }

  return res.json();
}

export async function getMLModelsMetadataApi(): Promise<import('../types/ml').AllModelsMetadataResponse> {
  return apiRequest<import('../types/ml').AllModelsMetadataResponse>('/api/v1/ml/models-metadata');
}

// ========================================================
// PHASE 5: AGENT AI FARMING MENTOR
// ========================================================

export async function agentChatApi(
  payload: import('../types/agent').AgentChatRequest
): Promise<import('../types/agent').AgentChatResponse> {
  return apiRequest<import('../types/agent').AgentChatResponse>('/api/agent/chat', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// ========================================================
// PHASE 6: FARM TASK MANAGEMENT
// ========================================================

export async function getTasksApi(farmId?: string): Promise<FarmTask[]> {
  const query = farmId ? `?farm_id=${encodeURIComponent(farmId)}` : '';
  return apiRequest<FarmTask[]>(`/api/v1/tasks/${query}`);
}

export async function createTaskApi(payload: TaskCreatePayload): Promise<FarmTask> {
  return apiRequest<FarmTask>('/api/v1/tasks/', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function toggleTaskApi(taskId: string): Promise<FarmTask> {
  return apiRequest<FarmTask>(`/api/v1/tasks/${taskId}/toggle`, {
    method: 'PATCH',
  });
}

export async function updateTaskApi(taskId: string, payload: TaskUpdatePayload): Promise<FarmTask> {
  return apiRequest<FarmTask>(`/api/v1/tasks/${taskId}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function deleteTaskApi(taskId: string): Promise<void> {
  await apiRequest<void>(`/api/v1/tasks/${taskId}`, {
    method: 'DELETE',
  });
}

// ========================================================
// PHASE 7: SMART FARMING CALENDAR & SUGGESTIONS
// ========================================================

export async function getCalendarActivitiesApi(params: CalendarQueryParams = {}): Promise<FarmTask[]> {
  const queryParts: string[] = [];
  if (params.farm_id) queryParts.push(`farm_id=${encodeURIComponent(params.farm_id)}`);
  if (params.field_id) queryParts.push(`field_id=${encodeURIComponent(params.field_id)}`);
  if (params.crop_id) queryParts.push(`crop_id=${encodeURIComponent(params.crop_id)}`);
  if (params.start_date) queryParts.push(`start_date=${encodeURIComponent(params.start_date)}`);
  if (params.end_date) queryParts.push(`end_date=${encodeURIComponent(params.end_date)}`);
  if (params.status) queryParts.push(`status=${encodeURIComponent(params.status)}`);
  if (params.category) queryParts.push(`category=${encodeURIComponent(params.category)}`);

  const qs = queryParts.length > 0 ? `?${queryParts.join('&')}` : '';
  return apiRequest<FarmTask[]>(`/api/v1/tasks/calendar/${qs}`);
}

export async function getActivityTemplatesApi(cropName?: string, category?: string): Promise<ActivityTemplate[]> {
  const queryParts: string[] = [];
  if (cropName) queryParts.push(`crop_name=${encodeURIComponent(cropName)}`);
  if (category) queryParts.push(`category=${encodeURIComponent(category)}`);

  const qs = queryParts.length > 0 ? `?${queryParts.join('&')}` : '';
  return apiRequest<ActivityTemplate[]>(`/api/v1/activity-templates/${qs}`);
}

export async function generateCropSuggestionsApi(
  payload: GenerateSuggestionsPayload
): Promise<GenerateSuggestionsResponse> {
  return apiRequest<GenerateSuggestionsResponse>('/api/v1/tasks/generate-suggestions/', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// ========================================================
// PHASE 8: SMART FARMING BUDGETS & FINANCIAL MANAGEMENT
// ========================================================

export async function previewBudgetApi(payload: BudgetPreviewRequest): Promise<BudgetPreviewResponse> {
  return apiRequest<BudgetPreviewResponse>('/api/v1/budgets/preview', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function generateBudgetApi(payload: BudgetGenerateRequest): Promise<FarmBudget> {
  return apiRequest<FarmBudget>('/api/v1/budgets/generate', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getBudgetsApi(params: { farm_id?: string; field_id?: string; status?: string } = {}): Promise<FarmBudget[]> {
  const queryParts: string[] = [];
  if (params.farm_id) queryParts.push(`farm_id=${encodeURIComponent(params.farm_id)}`);
  if (params.field_id) queryParts.push(`field_id=${encodeURIComponent(params.field_id)}`);
  if (params.status) queryParts.push(`status=${encodeURIComponent(params.status)}`);
  const qs = queryParts.length > 0 ? `?${queryParts.join('&')}` : '';
  return apiRequest<FarmBudget[]>(`/api/v1/budgets/${qs}`);
}

export async function getBudgetDetailsApi(budgetId: string): Promise<FarmBudget> {
  return apiRequest<FarmBudget>(`/api/v1/budgets/${budgetId}`);
}

export async function updateBudgetApi(budgetId: string, payload: BudgetUpdateRequest): Promise<FarmBudget> {
  return apiRequest<FarmBudget>(`/api/v1/budgets/${budgetId}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function deleteBudgetApi(budgetId: string): Promise<void> {
  return apiRequest<void>(`/api/v1/budgets/${budgetId}`, {
    method: 'DELETE',
  });
}

export async function approveBudgetApi(budgetId: string, notes?: string): Promise<FarmBudget> {
  return apiRequest<FarmBudget>(`/api/v1/budgets/${budgetId}/approve`, {
    method: 'POST',
    body: JSON.stringify({ notes }),
  });
}

export async function regenerateBudgetItemsApi(budgetId: string): Promise<FarmBudget> {
  return apiRequest<FarmBudget>(`/api/v1/budgets/${budgetId}/regenerate-items`, {
    method: 'POST',
  });
}

export async function getBudgetSummaryApi(budgetId: string): Promise<BudgetFinancialSummary> {
  return apiRequest<BudgetFinancialSummary>(`/api/v1/budgets/${budgetId}/summary`);
}

export async function addBudgetItemApi(budgetId: string, payload: BudgetItemCreate): Promise<BudgetItem> {
  return apiRequest<BudgetItem>(`/api/v1/budgets/${budgetId}/items`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateBudgetItemApi(budgetId: string, itemId: string, payload: BudgetItemUpdate): Promise<BudgetItem> {
  return apiRequest<BudgetItem>(`/api/v1/budgets/${budgetId}/items/${itemId}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function deleteBudgetItemApi(budgetId: string, itemId: string): Promise<void> {
  await apiRequest<void>(`/api/v1/budgets/${budgetId}/items/${itemId}`, {
    method: 'DELETE',
  });
}

export async function recordExpenseApi(budgetId: string, payload: FarmExpenseCreate): Promise<FarmExpense> {
  return apiRequest<FarmExpense>(`/api/v1/budgets/${budgetId}/expenses`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getExpensesApi(budgetId: string, category?: string): Promise<FarmExpense[]> {
  const qs = category ? `?category=${encodeURIComponent(category)}` : '';
  return apiRequest<FarmExpense[]>(`/api/v1/budgets/${budgetId}/expenses${qs}`);
}

export async function updateExpenseApi(budgetId: string, expenseId: string, payload: Partial<FarmExpenseCreate>): Promise<FarmExpense> {
  return apiRequest<FarmExpense>(`/api/v1/budgets/${budgetId}/expenses/${expenseId}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function deleteExpenseApi(budgetId: string, expenseId: string): Promise<void> {
  await apiRequest<void>(`/api/v1/budgets/${budgetId}/expenses/${expenseId}`, {
    method: 'DELETE',
  });
}

export async function recordHarvestApi(budgetId: string, payload: HarvestRecordCreate): Promise<HarvestRecord> {
  return apiRequest<HarvestRecord>(`/api/v1/budgets/${budgetId}/harvests`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getHarvestsApi(budgetId: string): Promise<HarvestRecord[]> {
  return apiRequest<HarvestRecord[]>(`/api/v1/budgets/${budgetId}/harvests`);
}

export async function updateHarvestApi(budgetId: string, harvestId: string, payload: Partial<HarvestRecordCreate>): Promise<HarvestRecord> {
  return apiRequest<HarvestRecord>(`/api/v1/budgets/${budgetId}/harvests/${harvestId}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function deleteHarvestApi(budgetId: string, harvestId: string): Promise<void> {
  await apiRequest<void>(`/api/v1/budgets/${budgetId}/harvests/${harvestId}`, {
    method: 'DELETE',
  });
}

export async function getScenarioAnalysisApi(
  budgetId: string,
  params?: { yield_variation_pct?: number; price_variation_pct?: number; cost_overrun_pct?: number }
): Promise<ScenarioAnalysisResponse> {
  const parts: string[] = [];
  if (params?.yield_variation_pct !== undefined) parts.push(`yield_variation_pct=${params.yield_variation_pct}`);
  if (params?.price_variation_pct !== undefined) parts.push(`price_variation_pct=${params.price_variation_pct}`);
  if (params?.cost_overrun_pct !== undefined) parts.push(`cost_overrun_pct=${params.cost_overrun_pct}`);
  const qs = parts.length > 0 ? `?${parts.join('&')}` : '';
  return apiRequest<ScenarioAnalysisResponse>(`/api/v1/budgets/${budgetId}/scenarios${qs}`, {
    method: 'POST',
  });
}

export async function getAIFinancialInsightsApi(budgetId: string): Promise<AIFinancialInsightsResponse> {
  return apiRequest<AIFinancialInsightsResponse>(`/api/v1/budgets/${budgetId}/ai-insights`);
}

export async function uploadReceiptApi(budgetId: string, file: File): Promise<{ filename: string; receipt_url: string }> {
  const formData = new FormData();
  formData.append('file', file);

  const token = getStoredToken();
  const headers: Record<string, string> = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}/api/v1/budgets/${budgetId}/upload-receipt`, {
    method: 'POST',
    headers,
    body: formData,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || 'Failed to upload receipt file');
  }

  return response.json();
}




