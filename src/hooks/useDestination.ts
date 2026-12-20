import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { api } from '../api/client';
import type { LatLng } from '../models/geo';

/**
 * Geocodes the delivery address on the device (OS geocoder, no permission) and caches the result per order; "no result"
 * is cached too. A found destination is also reported to the server once (first report wins there), which is what lets
 * the server tell the customer "arriving" when the rider is within 50 m.
 */
export function useDestination(orderId: string | undefined, address: string | undefined): LatLng | null {
  const [dest, setDest] = useState<LatLng | null>(null);
  useEffect(() => {
    setDest(null);
    if (!orderId || !address) return;
    let on = true;
    const key = `freshkart.geocode.${orderId}`;
    const sentKey = `freshkart.dest-sent.${orderId}`;
    const report = async (v: LatLng | null) => {
      if (!v || (await AsyncStorage.getItem(sentKey))) return;
      await api.orders.setDestination(orderId, v.lat, v.lng);
      await AsyncStorage.setItem(sentKey, '1');   // only after the server accepted it, so a failed call retries next time
    };
    (async () => {
      try {
        const hit = await AsyncStorage.getItem(key);
        let v: LatLng | null;
        if (hit) v = JSON.parse(hit);
        else {
          const [r] = await Location.geocodeAsync(address);
          v = r ? { lat: r.latitude, lng: r.longitude } : null;
          await AsyncStorage.setItem(key, JSON.stringify(v));
        }
        if (on) setDest(v);
        await report(v);
      } catch { /* geocoder or server unavailable: no destination marker, no arrival alert; retried on the next open */ }
    })();
    return () => { on = false; };
  }, [orderId, address]);
  return dest;
}
