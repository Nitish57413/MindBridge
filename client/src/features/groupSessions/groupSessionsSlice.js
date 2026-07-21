import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import groupSessionService from '../../services/groupSessionService';

// ── Async Thunks ──────────────────────────────────────────────────────────

export const fetchGroupSessions = createAsyncThunk(
  'groupSessions/fetchList',
  async (params = {}, { rejectWithValue }) => {
    try { return await groupSessionService.list(params); }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'Failed to load sessions'); }
  }
);

export const createGroupSession = createAsyncThunk(
  'groupSessions/create',
  async (data, { rejectWithValue }) => {
    try { return await groupSessionService.create(data); }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'Failed to create session'); }
  }
);

export const bookGroupSession = createAsyncThunk(
  'groupSessions/book',
  async (id, { rejectWithValue }) => {
    try { return await groupSessionService.book(id); }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'Booking failed'); }
  }
);

export const cancelGroupBooking = createAsyncThunk(
  'groupSessions/cancelBooking',
  async (id, { rejectWithValue }) => {
    try { return await groupSessionService.cancelBooking(id); }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'Cancellation failed'); }
  }
);

export const cancelGroupSession = createAsyncThunk(
  'groupSessions/cancelSession',
  async (id, { rejectWithValue }) => {
    try { await groupSessionService.cancelSession(id); return id; }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'Failed to cancel session'); }
  }
);

// ── Slice ─────────────────────────────────────────────────────────────────

const groupSessionsSlice = createSlice({
  name: 'groupSessions',
  initialState: {
    list:       [],
    pagination: null,
    isLoading:  false,
    isBooking:  false,
    error:      null,
  },
  reducers: {
    clearError(state) { state.error = null; },
  },
  extraReducers: (builder) => {
    // Fetch list
    builder
      .addCase(fetchGroupSessions.pending,   (state) => { state.isLoading = true; state.error = null; })
      .addCase(fetchGroupSessions.fulfilled, (state, { payload }) => {
        state.isLoading  = false;
        state.list       = payload.sessions || [];
        state.pagination = payload.pagination;
      })
      .addCase(fetchGroupSessions.rejected,  (state, { payload }) => { state.isLoading = false; state.error = payload; });

    // Create (counselors/admin)
    builder
      .addCase(createGroupSession.fulfilled, (state, { payload }) => {
        state.list.unshift(payload.session);
      });

    // Book — optimistic participantCount increment
    builder
      .addCase(bookGroupSession.pending,  (state) => { state.isBooking = true; state.error = null; })
      .addCase(bookGroupSession.fulfilled, (state, { meta }) => {
        state.isBooking = false;
        const session = state.list.find(s => s._id === meta.arg);
        if (session) {
          session.participantCount = (session.participantCount || 0) + 1;
          session.isBooked = true;
        }
      })
      .addCase(bookGroupSession.rejected,  (state, { payload }) => { state.isBooking = false; state.error = payload; });

    // Cancel booking — optimistic decrement
    builder
      .addCase(cancelGroupBooking.fulfilled, (state, { meta }) => {
        const session = state.list.find(s => s._id === meta.arg);
        if (session) {
          session.participantCount = Math.max(0, (session.participantCount || 0) - 1);
          session.isBooked = false;
          if (session.status === 'full') session.status = 'open';
        }
      });

    // Cancel whole session
    builder
      .addCase(cancelGroupSession.fulfilled, (state, { payload: id }) => {
        const session = state.list.find(s => s._id === id);
        if (session) session.status = 'cancelled';
      });
  },
});

export const { clearError } = groupSessionsSlice.actions;

export const selectGroupSessions     = (state) => state.groupSessions.list;
export const selectGroupSessionPagination = (state) => state.groupSessions.pagination;
export const selectGroupSessionLoading    = (state) => state.groupSessions.isLoading;
export const selectGroupSessionBooking    = (state) => state.groupSessions.isBooking;

export default groupSessionsSlice.reducer;
