import { configureStore } from '@reduxjs/toolkit';
import authReducer          from '../features/auth/authSlice';
import checkinReducer       from '../features/checkin/checkinSlice';
import riskReducer          from '../features/risk/riskSlice';
import roomsReducer         from '../features/rooms/roomsSlice';
import counselorsReducer    from '../features/counselors/counselorsSlice';
import appointmentsReducer  from '../features/appointments/appointmentsSlice';
import notificationsReducer from '../features/notifications/notificationsSlice';
import groupSessionsReducer from '../features/groupSessions/groupSessionsSlice';

export const store = configureStore({
  reducer: {
    auth:          authReducer,
    checkin:       checkinReducer,
    risk:          riskReducer,
    rooms:         roomsReducer,
    counselors:    counselorsReducer,
    appointments:  appointmentsReducer,
    notifications: notificationsReducer,
    groupSessions: groupSessionsReducer,
  },
});
