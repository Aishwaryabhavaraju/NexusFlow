
import React, {
  createContext,
  useContext,
  useState,
  useCallback,
} from 'react';

const ActivityContext = createContext(null);

const STORAGE_KEY = 'nexusflow_activity_log';

// Initial sample activities for the frontend prototype
const INITIAL_ACTIVITIES = [
  {
    id: 'activity-1',
    type: 'device',
    title: 'Device connected',
    description: 'Turbine Sensor T-001 connected successfully.',
    severity: 'info',
    deviceName: 'Turbine Sensor T-001',
    actor: 'System',
    timestamp: new Date(Date.now() - 2 * 60 * 1000).toISOString(),
  },
  {
    id: 'activity-2',
    type: 'alert',
    title: 'Temperature warning detected',
    description: 'Temperature exceeded the configured warning threshold.',
    severity: 'warning',
    deviceName: 'Pump Sensor P-002',
    actor: 'System',
    timestamp: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
  },
  {
    id: 'activity-3',
    type: 'system',
    title: 'Dashboard initialized',
    description: 'NexusFlow monitoring dashboard started successfully.',
    severity: 'info',
    deviceName: null,
    actor: 'System',
    timestamp: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
  },
];

function loadActivities() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (saved !== null) {
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : INITIAL_ACTIVITIES;
    }

    return INITIAL_ACTIVITIES;
  } catch (error) {
    console.error('Failed to load activity log:', error);
    return INITIAL_ACTIVITIES;
  }
}

export function ActivityProvider({ children }) {
  const [activities, setActivities] = useState(loadActivities);

  const addActivity = useCallback((activity) => {
    const newActivity = {
      id: `activity-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      type: activity.type || 'system',
      title: activity.title || 'Activity recorded',
      description: activity.description || '',
      severity: activity.severity || 'info',
      deviceName: activity.deviceName || null,
      actor: activity.actor || 'System',
      timestamp: new Date().toISOString(),
    };

    setActivities((previous) => {
      const updated = [newActivity, ...previous];

      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch (error) {
        console.error('Failed to save activity log:', error);
      }

      return updated;
    });

    return newActivity;
  }, []);

  const clearActivities = useCallback(() => {
    setActivities([]);

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([]));
    } catch (error) {
      console.error('Failed to clear activity log:', error);
    }
  }, []);

  return (
    <ActivityContext.Provider
      value={{
        activities,
        addActivity,
        clearActivities,
      }}
    >
      {children}
    </ActivityContext.Provider>
  );
}

export function useActivity() {
  const context = useContext(ActivityContext);

  if (!context) {
    throw new Error(
      'useActivity must be used inside an ActivityProvider'
    );
  }

  return context;
}
