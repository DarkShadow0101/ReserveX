import React, { createContext, useContext, useState, useCallback } from 'react';
import { CITY_COORDINATES, isValidCoordPair, resolveNearestCity } from '../utils/geo';
import { useToast } from './ToastContext';

const STORAGE_KEY = 'reservex-user-location';

const LocationContext = createContext(null);

function readStoredLocation() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && isValidCoordPair(Number(parsed.lat), Number(parsed.lng))) {
      return {
        lat: Number(parsed.lat),
        lng: Number(parsed.lng),
        cityName: parsed.cityName || null,
        label: parsed.label || parsed.cityName || 'Your Location',
        source: parsed.source || 'city',
        radiusKm: parsed.radiusKm || '',
        updatedAt: parsed.updatedAt || Date.now()
      };
    }
    return null;
  } catch {
    return null;
  }
}

function persistLocation(next) {
  try {
    if (next) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function LocationProvider({ children }) {
  const { showToast } = useToast();
  const [userLocation, setUserLocation] = useState(readStoredLocation);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState(null);

  const requestBrowserLocation = useCallback(
    ({ silent = false } = {}) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        const msg = 'Browser geolocation is unavailable. Pick a city below instead.';
        setLocationError(msg);
        if (!silent) showToast(msg, 'info');
        return Promise.resolve(null);
      }

      setLocating(true);
      setLocationError(null);

      return new Promise((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            const lat = Number(position.coords.latitude.toFixed(5));
            const lng = Number(position.coords.longitude.toFixed(5));
            const nearest = resolveNearestCity(lat, lng);
            const label = nearest
              ? `Near ${nearest.name}`
              : `${lat.toFixed(2)}°, ${lng.toFixed(2)}°`;

            setUserLocation((prev) => {
              const next = {
                lat,
                lng,
                cityName: nearest?.name || null,
                label,
                source: 'gps',
                radiusKm: prev?.radiusKm || '',
                updatedAt: Date.now()
              };
              persistLocation(next);
              return next;
            });

            setLocating(false);
            if (!silent) {
              showToast(
                nearest ? `Location detected: ${nearest.name}` : 'Location detected — showing nearest events',
                'accent'
              );
            }
            resolve({ lat, lng, cityName: nearest?.name || null, label, source: 'gps' });
          },
          (err) => {
            let msg = 'Unable to read your location. Select a city to preview nearby shows.';
            if (err?.code === 1) {
              msg = 'Location permission denied. Pick a city below or allow location in browser settings.';
            } else if (err?.code === 3) {
              msg = 'Location request timed out. Pick a city below or try again.';
            }
            setLocationError(msg);
            setLocating(false);
            if (!silent) showToast(msg, 'error');
            resolve(null);
          },
          {
            enableHighAccuracy: false,
            timeout: 10000,
            maximumAge: 300000
          }
        );
      });
    },
    [showToast]
  );

  const selectCityLocation = useCallback(
    (cityName) => {
      const normalized = String(cityName || '').trim().toLowerCase();
      const match = CITY_COORDINATES.find((c) => c.name.toLowerCase() === normalized);
      if (!match) return null;

      setLocationError(null);
      let resolved = null;
      setUserLocation((prev) => {
        const next = {
          lat: match.lat,
          lng: match.lng,
          cityName: match.name,
          label: match.name,
          source: 'city',
          radiusKm: prev?.radiusKm || '',
          updatedAt: Date.now()
        };
        resolved = next;
        persistLocation(next);
        return next;
      });

      showToast(`Location set to ${match.name}`, 'accent');
      return resolved;
    },
    [showToast]
  );

  const updateRadiusKm = useCallback((radiusKm) => {
    setUserLocation((prev) => {
      if (!prev) return prev;
      const next = { ...prev, radiusKm: String(radiusKm ?? '') };
      persistLocation(next);
      return next;
    });
  }, []);

  const clearLocation = useCallback(() => {
    setLocationError(null);
    setUserLocation(null);
    persistLocation(null);
    showToast('Location cleared', 'info');
  }, [showToast]);

  return (
    <LocationContext.Provider
      value={{
        userLocation,
        locating,
        locationError,
        requestBrowserLocation,
        selectCityLocation,
        updateRadiusKm,
        clearLocation
      }}
    >
      {children}
    </LocationContext.Provider>
  );
}

export function useUserLocation() {
  const ctx = useContext(LocationContext);
  if (!ctx) {
    throw new Error('useUserLocation must be used within a LocationProvider');
  }
  return ctx;
}
