import axios from 'axios';

/**
 * Fetch Live TomTom Traffic Flow for a batch of route midpoints via server proxy
 * Keeps TOMTOM_API_KEY private on the server when configured.
 * POST /api/traffic/flow  { points: [{ lat, lng }, ...] }
 */
export const getBatchTrafficFlow = async (req, res) => {
  try {
    const apiKey = process.env.TOMTOM_API_KEY;
    const { points } = req.body || {};

    if (!Array.isArray(points) || points.length === 0) {
      return res.status(400).json({ error: 'points array is required' });
    }

    if (!apiKey) {
      return res.status(200).json({ source: 'unconfigured', results: points.map(() => null) });
    }

    const limitedPoints = points.slice(0, 20);
    let authFailed = false;

    const results = await Promise.all(
      limitedPoints.map(async (pt) => {
        if (!pt || typeof pt.lat !== 'number' || typeof pt.lng !== 'number') return null;
        try {
          const url = `https://api.tomtom.com/traffic/services/4/flowSegmentData/relative0/10/json`;
          const response = await axios.get(url, {
            params: { key: apiKey, point: `${pt.lat},${pt.lng}` },
            timeout: 4500
          });
          const flowData = response.data?.flowSegmentData;
          if (!flowData) return null;

          const currentSpeed = flowData.currentSpeed || 60;
          const freeFlowSpeed = flowData.freeFlowSpeed || 80;
          return {
            currentSpeed,
            freeFlowSpeed,
            delaySec: Math.max(0, (flowData.currentTravelTime || 0) - (flowData.freeFlowTravelTime || 0)),
            ratio: freeFlowSpeed > 0 ? currentSpeed / freeFlowSpeed : 1
          };
        } catch (err) {
          if (err.response?.status === 401 || err.response?.status === 403) {
            authFailed = true;
          }
          return null;
        }
      })
    );

    if (authFailed) {
      return res.status(200).json({ source: 'auth_error', results });
    }

    return res.status(200).json({
      source: results.some(Boolean) ? 'tomtom' : 'unavailable',
      results
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};
