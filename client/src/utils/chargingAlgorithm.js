import { fetchStationsNearPoint } from '../services/openChargeMapService.js';

/**
 * Unrounded Haversine distance (km) so dense polyline segments (20-50m) do not lose distance to rounding.
 */
const calculateExactDistanceKm = (lat1, lon1, lat2, lon2) => {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

/**
 * Smart EV Charging Halt Optimizer
 * Calculates required charging halts snapped 100% STRICTLY onto the highway polyline coordinates.
 * Works accurately across both long highway corridors and short inter-city trips.
 */
export const calculateSmartHalts = async ({
  coordinates,
  totalDistanceKm,
  vehicle,
  currentRangeKm,
  minSocBufferPercent,
  preferredPlug = 'CCS2',
  preferredNetwork = 'All Networks',
  acMode = 'Normal AC',
  ambientTemp = 30
}) => {
  if (!coordinates || coordinates.length === 0) {
    return { recommendedStops: [], batteryProfile: [], totalChargeTimeMins: 0 };
  }

  let climatePenaltyFactor = 1.0;
  if (acMode === 'Max AC') climatePenaltyFactor -= 0.12;
  if (ambientTemp > 38) climatePenaltyFactor -= 0.08;

  const effectiveMaxRangeKm = Math.max(1, vehicle.range * climatePenaltyFactor);
  const usableBatteryCapKwh = vehicle.battery;

  let cumDistance = 0;
  const rawPath = coordinates.map((pt, idx) => {
    if (idx === 0) return { lat: pt[0], lng: pt[1], distFromStart: 0 };
    const prev = coordinates[idx - 1];
    cumDistance += calculateExactDistanceKm(prev[0], prev[1], pt[0], pt[1]);
    return { lat: pt[0], lng: pt[1], distFromStart: cumDistance };
  });

  // Align cumulative polyline distance to OSRM road distance for exact short & long corridor math
  const effectiveTotalDistanceKm = totalDistanceKm > 0 ? totalDistanceKm : cumDistance;
  const distanceScale = cumDistance > 0 && effectiveTotalDistanceKm > 0 ? effectiveTotalDistanceKm / cumDistance : 1;
  const pathWithDist = rawPath.map((pt) => ({
    ...pt,
    distFromStart: pt.distFromStart * distanceScale
  }));

  const recommendedStops = [];
  const batteryProfile = [];

  let currentDist = 0;
  let remainingRangeKm = currentRangeKm * climatePenaltyFactor;
  const minRangeBufferKm = (minSocBufferPercent / 100) * effectiveMaxRangeKm;
  // Minimum corridor offset so a low-start stop is never buried at Km 0 under the origin/car marker
  const minFirstStopOffsetKm = Math.min(8, effectiveTotalDistanceKm * 0.2, Math.max(2, remainingRangeKm * 0.35));

  for (let i = 0; i < pathWithDist.length; i++) {
    const point = pathWithDist[i];
    const distDelta = i === 0 ? 0 : point.distFromStart - pathWithDist[i - 1].distFromStart;

    remainingRangeKm -= distDelta;
    currentDist = point.distFromStart;

    const currentSocPercent = Math.max(0, Math.round((remainingRangeKm / effectiveMaxRangeKm) * 100));
    
    batteryProfile.push({
      distance: Math.round(currentDist),
      soc: currentSocPercent,
      lat: point.lat,
      lng: point.lng
    });

    const distanceRemainingToDest = Math.max(0, effectiveTotalDistanceKm - currentDist);
    const pastFirstStopOffset = recommendedStops.length > 0 || currentDist >= minFirstStopOffsetKm || remainingRangeKm <= 3;
    const nearDestinationWithEnoughCharge =
      distanceRemainingToDest <= 3 && remainingRangeKm >= distanceRemainingToDest + 2;

    // Schedule halt whenever reserve threshold is crossed (or range would run dry) before arrival
    if (
      pastFirstStopOffset &&
      !nearDestinationWithEnoughCharge &&
      distanceRemainingToDest > 0.5 &&
      (remainingRangeKm <= minRangeBufferKm || remainingRangeKm <= distanceRemainingToDest && distanceRemainingToDest > 3 && remainingRangeKm <= 5)
    ) {
      const nearby = await fetchStationsNearPoint(point.lat, point.lng, 15, preferredNetwork);
      const selectedStation = nearby[0];


      const arrivalSocPercent = Math.max(5, currentSocPercent);
      const targetChargeSocPercent = 85;
      const socToGainPercent = Math.max(20, targetChargeSocPercent - arrivalSocPercent);
      const energyNeededKwh = (socToGainPercent / 100) * usableBatteryCapKwh;
      
      // REALISTIC LITHIUM-ION CC/CV FAST CHARGING CURVE:
      // Phase 1 (Constant Current, up to 70% SoC): Accepts ~92% of charger rated power
      // Phase 2 (Constant Voltage Taper, 70% to 85% SoC): Power tapers to ~65% of rated power
      const chargePowerKw = selectedStation?.power || 60;
      
      let ccKwh = 0;
      let cvKwh = 0;
      
      if (arrivalSocPercent < 70) {
        const ccSocGain = Math.min(70, targetChargeSocPercent) - arrivalSocPercent;
        ccKwh = (ccSocGain / 100) * usableBatteryCapKwh;
        if (targetChargeSocPercent > 70) {
          const cvSocGain = targetChargeSocPercent - 70;
          cvKwh = (cvSocGain / 100) * usableBatteryCapKwh;
        }
      } else {
        const cvSocGain = Math.max(0, targetChargeSocPercent - arrivalSocPercent);
        cvKwh = (cvSocGain / 100) * usableBatteryCapKwh;
      }

      const ccHours = ccKwh / (chargePowerKw * 0.92);
      const cvHours = cvKwh / (chargePowerKw * 0.65);
      const handshakeOverheadMins = 4;
      const chargeTimeMins = Math.max(12, Math.round((ccHours + cvHours) * 60) + handshakeOverheadMins);

      // STRICT POLYLINE SNAPPING: Set lat & lng directly to point.lat and point.lng on the highway line!
      recommendedStops.push({
        ...selectedStation,
        lat: point.lat, // EXACT HIGHWAY ROUTE LATITUDE
        lng: point.lng, // EXACT HIGHWAY ROUTE LONGITUDE
        distanceFromStartKm: Math.round(currentDist),
        arrivalSocPercent,
        departureSocPercent: targetChargeSocPercent,
        energyAddedKwh: Math.round(energyNeededKwh * 10) / 10,
        chargeTimeMins
      });

      remainingRangeKm = (targetChargeSocPercent / 100) * effectiveMaxRangeKm;
    }
  }

  const totalChargeTimeMins = recommendedStops.reduce((acc, st) => acc + st.chargeTimeMins, 0);

  return {
    recommendedStops,
    batteryProfile,
    totalChargeTimeMins
  };
};
