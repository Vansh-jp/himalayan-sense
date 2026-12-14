import { useState, useEffect } from 'react';

export interface GeoLocationState {
  latitude: number;
  longitude: number;
  accuracy?: number;
  loading: boolean;
  error?: string | null;
}

// Fallback to Dehradun center
const DEFAULT_COORDS = {
  latitude: 30.3165,
  longitude: 78.0322,
};

export function useGeolocation() {
  const [location, setLocation] = useState<GeoLocationState>({
    ...DEFAULT_COORDS,
    loading: true,
    error: null,
  });

  const requestLocation = () => {
    if (!navigator.geolocation) {
      setLocation((prev) => ({
        ...prev,
        loading: false,
        error: 'Geolocation is not supported by your browser',
      }));
      return;
    }

    setLocation((prev) => ({ ...prev, loading: true }));

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          loading: false,
          error: null,
        });
      },
      (err) => {
        setLocation({
          ...DEFAULT_COORDS,
          loading: false,
          error: err.message,
        });
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  useEffect(() => {
    requestLocation();
  }, []);

  return { ...location, refresh: requestLocation };
}
