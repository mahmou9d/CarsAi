"use client";

import { useState, useEffect, useCallback } from "react";
import type { MinimalCar } from "@/types";

const RECENTLY_VIEWED_KEY = "carsai_recently_viewed_cars";
const MAX_RECENT = 6;

interface RecentCarInput {
  id: string;
  make: string;
  model: string;
  year: number;
  price: number | string;
  mileage: number;
  fuelType: string;
  transmission: string;
  bodyType: string;
  color: string;
  images?: string[];
}

export function useRecentlyViewed() {
  const [recentlyViewed, setRecentlyViewed] = useState<MinimalCar[]>([]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(RECENTLY_VIEWED_KEY);
      if (stored) {
        setRecentlyViewed(JSON.parse(stored) as MinimalCar[]);
      }
    } catch (e) {
      console.error("Failed to load recently viewed cars", e);
    }
  }, []);

  const addCarToRecent = useCallback((car: RecentCarInput) => {
    if (!car || !car.id) return;

    try {
      const stored = localStorage.getItem(RECENTLY_VIEWED_KEY);
      let current: MinimalCar[] = stored ? (JSON.parse(stored) as MinimalCar[]) : [];

      // Filter out this car if already present to put it at the front
      current = current.filter((c) => c.id !== car.id);

      const minimal: MinimalCar = {
        id: car.id,
        make: car.make,
        model: car.model,
        year: car.year,
        price: Number(car.price),
        mileage: car.mileage,
        fuelType: car.fuelType,
        transmission: car.transmission,
        bodyType: car.bodyType,
        color: car.color,
        images: car.images || [],
        viewedAt: Date.now(),
      };

      const updated = [minimal, ...current].slice(0, MAX_RECENT);
      localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(updated));
      setRecentlyViewed(updated);
    } catch (e) {
      console.error("Failed to save recently viewed car", e);
    }
  }, []);

  return {
    recentlyViewed,
    addCarToRecent,
  };
}

