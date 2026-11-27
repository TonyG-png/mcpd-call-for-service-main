import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from "react";
import { loadCachedCfs } from "@/services/cfsCache";
import { defaultConfig } from "@/config/dataset";
import { getDateRangeBounds } from "@/lib/dateRanges";
import { getDisplayCallType, isDetailCallType } from "@/lib/callTypes";
import { FieldMapping, FilterState, NormalizedIncident, SocrataColumn } from "@/types/incident";
import {
  fetchSchema,
  fetchSchemaFallback,
  discoverFieldMappings,
  fetchData,
  normalizeIncident,
} from "@/services/socrata";

interface DataContextType {
  incidents: NormalizedIncident[];
  filteredIncidents: NormalizedIncident[];
  filters: FilterState;
  setFilters: React.Dispatch<React.SetStateAction<FilterState>>;
  fieldMapping: FieldMapping;
  columns: SocrataColumn[];
  isLoading: boolean;
  error: string | null;
  lastRefreshed: Date | null;
  refresh: () => void;
  availableFields: Set<string>;
  loadProgress: number;
}

const defaultFilters: FilterState = {
  dateRange: 28,
  customStartDate: "",
  customEndDate: "",
  district: [],
  beat: [],
  priority: "",
  callType: "",
};

const DataContext = createContext<DataContextType | undefined>(undefined);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [incidents, setIncidents] = useState<NormalizedIncident[]>([]);
  const [filters, setFilters] = useState<FilterState>(defaultFilters);
  const [fieldMapping, setFieldMapping] = useState<FieldMapping>({});
  const [columns, setColumns] = useState<SocrataColumn[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);
  const [loadProgress, setLoadProgress] = useState(0);
  const loadSequence = useRef(0);

  const loadData = useCallback(async (force = false) => {
    const sequence = ++loadSequence.current;
    setIsLoading(true);
    setError(null);
    setLoadProgress(0);
    try {
      const bounds = getDateRangeBounds(filters.dateRange, new Date(), filters.customStartDate, filters.customEndDate);
      const dataset = JSON.stringify([defaultConfig.domain, defaultConfig.datasetId, defaultConfig.fieldOverrides, "raw-v1"]);
      const result = await loadCachedCfs(dataset, bounds.start.getTime(), bounds.end?.getTime() ?? Infinity, force, async () => {
        let cols: SocrataColumn[];
        try {
          cols = await fetchSchema(defaultConfig);
        } catch {
          console.warn("Metadata API failed, using fallback schema discovery");
          cols = await fetchSchemaFallback(defaultConfig);
        }
        const mapping = discoverFieldMappings(cols, defaultConfig.fieldOverrides);
        const raw = await fetchData(
          defaultConfig,
          mapping,
          filters.dateRange,
          (count) => {
            if (sequence === loadSequence.current) setLoadProgress(count);
          },
          filters.customStartDate,
          filters.customEndDate,
        );
        return { columns: cols, mapping, rows: raw };
      });
      if (sequence !== loadSequence.current) return;
      setColumns(result.columns);
      setFieldMapping(result.mapping);
      const normalized = result.rows
        .map((r, i) => {
          const incident = normalizeIncident(r, result.mapping, i);
          return {
            ...incident,
            rawCallType: incident.callType,
            callType: getDisplayCallType(incident.callType, incident.priority),
          };
        })
        .filter((incident) => !isDetailCallType(incident.callType) &&
          (!incident.startTime || (incident.startTime >= bounds.start && (!bounds.end || incident.startTime < bounds.end))));
      setIncidents(normalized);
      setLastRefreshed(new Date(result.updatedAt));
    } catch (e: unknown) {
      if (sequence !== loadSequence.current) return;
      console.error("Data load error:", e);
      setError(e instanceof Error ? e.message : "Failed to load data");
    } finally {
      if (sequence === loadSequence.current) setIsLoading(false);
    }
  }, [filters.customEndDate, filters.customStartDate, filters.dateRange]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const availableFields = useMemo(() => {
    const fields = new Set<string>();
    for (const [key, value] of Object.entries(fieldMapping)) {
      if (value) fields.add(key);
    }
    // Verify sparse fields, such as crime/crash report numbers, across the
    // loaded dataset. The newest calls often have blank report fields, so a
    // tiny head sample can incorrectly hide valid report columns.
    if (incidents.length > 0) {
      for (const key of Array.from(fields)) {
        const k = key as keyof NormalizedIncident;
        const hasValue = incidents.some(
          (inc) => inc[k] !== undefined && inc[k] !== null && inc[k] !== ""
        );
        if (!hasValue) fields.delete(key);
      }
    }
    return fields;
  }, [fieldMapping, incidents]);

  const filteredIncidents = useMemo(() => {
    const range = getDateRangeBounds(filters.dateRange, new Date(), filters.customStartDate, filters.customEndDate);
    return incidents.filter((inc) => {
      if (inc.startTime && inc.startTime < range.start) return false;
      if (inc.startTime && range.end && inc.startTime >= range.end) return false;
      if (filters.district.length > 0 && (!inc.district || !filters.district.includes(inc.district))) return false;
      if (filters.beat.length > 0 && (!inc.beat || !filters.beat.includes(inc.beat))) return false;
      if (filters.priority && inc.priority !== filters.priority) return false;
      if (filters.callType && inc.callType !== filters.callType) return false;
      return true;
    });
  }, [incidents, filters]);

  return (
    <DataContext.Provider
      value={{
        incidents,
        filteredIncidents,
        filters,
        setFilters,
        fieldMapping,
        columns,
        isLoading,
        error,
        lastRefreshed,
        refresh: () => { void loadData(true); },
        availableFields,
        loadProgress,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error("useData must be used within DataProvider");
  return ctx;
}
