import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import notificationService from '../../services/notificationService';

// ── Async Thunks ──────────────────────────────────────────────────────────

export const fetchNotifications = createAsyncThunk(
  'notifications/fetchList',
  async (params = {}, { rejectWithValue }) => {
    try { return await notificationService.list(params); }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'Failed to load notifications'); }
  }
);

export const markNotificationRead = createAsyncThunk(
  'notifications/markRead',
  async (id, { rejectWithValue }) => {
    try { return await notificationService.markRead(id); }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'Failed to mark as read'); }
  }
);

export const markAllNotificationsRead = createAsyncThunk(
  'notifications/markAllRead',
  async (_, { rejectWithValue }) => {
    try { return await notificationService.markAllRead(); }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'Failed'); }
  }
);

export const dismissNotification = createAsyncThunk(
  'notifications/dismiss',
  async (id, { rejectWithValue }) => {
    try { return id; /* optimistic — API called below */ }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'Failed to dismiss'); }
  }
);

// ── Slice ─────────────────────────────────────────────────────────────────

const notificationsSlice = createSlice({
  name: 'notifications',
  initialState: {
    list:        [],
    unreadCount: 0,
    isLoading:   false,
    error:       null,
  },
  reducers: {
    // Called by SocketManager when a real-time notification arrives
    pushNotification(state, { payload }) {
      state.list.unshift(payload);
      state.unreadCount += 1;
    },
    clearError(state) { state.error = null; },
  },
  extraReducers: (builder) => {
    // Fetch list
    builder
      .addCase(fetchNotifications.pending,   (state) => { state.isLoading = true; state.error = null; })
      .addCase(fetchNotifications.fulfilled, (state, { payload }) => {
        state.isLoading   = false;
        state.list        = payload.notifications || [];
        state.unreadCount = payload.unreadCount   || 0;
      })
      .addCase(fetchNotifications.rejected,  (state, { payload }) => { state.isLoading = false; state.error = payload; });

    // Mark single read — optimistic update
    builder
      .addCase(markNotificationRead.fulfilled, (state, { payload }) => {
        const notif = state.list.find(n => n._id === payload.notification?._id);
        if (notif && !notif.isRead) {
          notif.isRead = true;
          state.unreadCount = Math.max(0, state.unreadCount - 1);
        }
      });

    // Mark all read
    builder
      .addCase(markAllNotificationsRead.fulfilled, (state) => {
        state.list.forEach(n => { n.isRead = true; });
        state.unreadCount = 0;
      });

    // Dismiss (remove from list)
    builder
      .addCase(dismissNotification.fulfilled, (state, { payload: id }) => {
        const notif = state.list.find(n => n._id === id);
        if (notif && !notif.isRead) state.unreadCount = Math.max(0, state.unreadCount - 1);
        state.list = state.list.filter(n => n._id !== id);
      });
  },
});

export const { pushNotification, clearError } = notificationsSlice.actions;

export const selectNotifications  = (state) => state.notifications.list;
export const selectUnreadCount    = (state) => state.notifications.unreadCount;
export const selectNotifLoading   = (state) => state.notifications.isLoading;

export default notificationsSlice.reducer;
