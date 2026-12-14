import axios from 'axios';
import { getApiBaseUrl } from './apiConfig';

const PLACEHOLDER_KEY = 'aH0G3k8u3o8jN6Vz1o6n2V3b4N5m6L7k';

const getClientTomTomKey = () => {
  const key = typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_TOMTOM_API_KEY;
  if (!key || key === PLACEHOLDER_KEY || key === 'your_tomtom_api_key_here') return null;
  return key.trim();
};

/**
 * Fetch Live Traffic Speed & Delay for a single point via client TomTom API key
 */
export const fetchLivePointTraffic = async (lat, lng) => {
  const apiKey = getClientTomTomKey();
  if (!apiKey) return { data: null, authError: true };

  try {
    const url = `https://api.tomtom.com/traffic/services/4/flowSegmentData/relative0/10/json`;
    const response = await axios.get(url, {
      params: { key: apiKey, point: `${lat},${lng}` },
      timeout: 4000
    });
    const flowData = response.data?.flowSegmentData;

    if (flowData) {
      const currentSpeed = flowData.currentSpeed || 60;
      const freeFlowSpeed = flowData.freeFlowSpeed || 80;
      const ratio = freeFlowSpeed > 0 ? currentSpeed / freeFlowSpeed : 1;

      return {
        data: {
          currentSpeed,
          freeFlowSpeed,
          delaySec: Math.max(0, (flowData.currentTravelTime || 0) - (flowData.freeFlowTravelTime || 0)),
          ratio
        },
        authError: false
      };
    }
  } catch (error) {
    if (error.response?.status === 401 || error.response?.status === 403) {
      return { data: null, authError: true };
    }
  }

  return { data: null, authError: false };
};

/**
 * Fetch Live Traffic Flow for route segments:
 * 1. Tries backend proxy (/api/traffic/flow) using server TOMTOM_API_KEY
 * 2. Falls back to direct browser TomTom API using VITE_TOMTOM_API_KEY
 * 3. Falls back to estimated segment overlay if no valid key is active
 */
export const fetchLiveRouteTraffic = async (coordinates) => {
  if (!coordinates || coordinates.length < 2) {
    return { segments: [], totalDelayMins: 0, isLiveTraffic: false, source: 'none', authError: false };
  }

  const numChunks = Math.min(18, Math.max(6, Math.floor(coordinates.length / 12)));
  const chunkSize = Math.max(1, Math.floor((coordinates.length - 1) / numChunks));
  const chunks = [];

  for (let i = 0; i < coordinates.length - 1; i += chunkSize) {
    const endIdx = Math.min(coordinates.length - 1, i + chunkSize);
    const segmentCoords = coordinates.slice(i, endIdx + 1);
    if (segmentCoords.length < 2) continue;

    const midPt = segmentCoords[Math.floor(segmentCoords.length / 2)];
    chunks.push({ id: `traffic-${i}`, segmentCoords, midPt, i });
  }

  let livePoints = chunks.map(() => null);
  let authError = false;

  // 1. Try server-side proxy first (supports private TOMTOM_API_KEY on server/Vercel)
  try {
    const proxyRes = await axios.post(
      `${getApiBaseUrl()}/api/traffic/flow`,
      { points: chunks.map((c) => ({ lat: c.midPt[0], lng: c.midPt[1] })) },
      { timeout: 8000 }
    );
    if (proxyRes.data?.source === 'tomtom' && Array.isArray(proxyRes.data.results)) {
      livePoints = proxyRes.data.results;
    } else if (proxyRes.data?.source === 'auth_error') {
      authError = true;
    }
  } catch (err) {
    // Proxy unavailable or unconfigured; try direct client key below
  }

  // 2. If proxy didn't yield live points, try direct client VITE_TOMTOM_API_KEY
  if (!livePoints.some(Boolean)) {
    const clientKey = getClientTomTomKey();
    if (clientKey) {
      const clientResults = await Promise.all(
        chunks.map((c) => fetchLivePointTraffic(c.midPt[0], c.midPt[1]))
      );
      if (clientResults.some((r) => r.authError)) {
        authError = true;
      }
      livePoints = clientResults.map((r) => r.data);
    } else {
      authError = true;
    }
  }

  const hasLiveData = livePoints.some(Boolean);
  let totalDelayMins = 0;

  const segments = chunks.map(({ id, segmentCoords, midPt, i }, idx) => {
    const liveTraffic = livePoints[idx];
    let status = 'smooth';
    let color = '#2563eb';
    let delayMins = 0;
    let label = hasLiveData ? '🔵 Clean Traffic (Clear Road)' : '🔵 Clean Traffic';

    if (liveTraffic) {
      const apiDelayMins = Math.round((liveTraffic.delaySec || 0) / 60);
      if (liveTraffic.ratio < 0.45) {
        status = 'heavy';
        color = '#ef4444';
        delayMins = Math.max(3, apiDelayMins);
        label = `🔴 Heavy Traffic (${liveTraffic.currentSpeed} km/h)`;
      } else if (liveTraffic.ratio < 0.75 || apiDelayMins >= 5) {
        status = 'moderate';
        color = '#f59e0b';
        delayMins = Math.max(1, apiDelayMins);
        label = `🟡 Slow Traffic (${liveTraffic.currentSpeed} km/h)`;
      } else {
        delayMins = apiDelayMins;
        label = `🔵 Clean Traffic (${liveTraffic.currentSpeed} km/h)`;
      }
    } else if (!hasLiveData) {
      const seed = (i * 31 + Math.floor(midPt[0] * 100)) % 100;
      if (seed > 78) {
        status = 'heavy';
        color = '#ef4444';
        delayMins = 4;
        label = '🔴 Estimated Heavy Congestion';
      } else if (seed > 55) {
        status = 'moderate';
        color = '#f59e0b';
        delayMins = 2;
        label = '🟡 Estimated Slow Traffic';
      }
    }

    totalDelayMins += delayMins;

    return {
      id,
      coordinates: segmentCoords,
      status,
      color,
      delayMins,
      label
    };
  });

  return {
    segments,
    totalDelayMins,
    isLiveTraffic: hasLiveData,
    source: hasLiveData ? 'tomtom' : 'estimated',
    authError: !hasLiveData && authError
  };
};
