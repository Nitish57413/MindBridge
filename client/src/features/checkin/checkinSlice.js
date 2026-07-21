import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import checkinService from '../../services/checkinService';

// ── Async Thunks ──────────────────────────────────────────────────────────

export const submitCheckin = createAsyncThunk(
  'checkin/submit',
  async (data, { rejectWithValue }) => {
    try { return await checkinService.create(data); }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'Submission failed'); }
  }
);

export const fetchMyCheckins = createAsyncThunk(
  'checkin/fetchMine',
  async (params = {}, { rejectWithValue }) => {
    try { return await checkinService.getMyCheckins(params); }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'Failed to load history'); }
  }
);

export const fetchStreak = createAsyncThunk(
  'checkin/fetchStreak',
  async (_, { rejectWithValue }) => {
    try { return await checkinService.getStreak(); }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'Failed to load streak'); }
  }
);

export const fetchCheckinById = createAsyncThunk(
  'checkin/fetchOne',
  async (id, { rejectWithValue }) => {
    try { return await checkinService.getOne(id); }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'Not found'); }
  }
);

export const updateCheckin = createAsyncThunk(
  'checkin/update',
  async ({ id, data }, { rejectWithValue }) => {
    try { return await checkinService.update(id, data); }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'Update failed'); }
  }
);

export const deleteCheckin = createAsyncThunk(
  'checkin/delete',
  async (id, { rejectWithValue }) => {
    try { await checkinService.remove(id); return id; }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'Delete failed'); }
  }
);

// ── Slice ─────────────────────────────────────────────────────────────────

const checkinSlice = createSlice({
  name: 'checkin',
  initialState: {
    list: [],
    current: null,
    streak: null,
    pagination: null,
    isLoading: false,
    isSubmitting: false,
    error: null,
  },
  reducers: {
    clearError(state) { state.error = null; },
    clearCurrent(state) { state.current = null; },
  },
  extraReducers: (builder) => {
    // Submit
    builder
      .addCase(submitCheckin.pending,   (state) => { state.isSubmitting = true; state.error = null; })
      .addCase(submitCheckin.fulfilled, (state, { payload }) => {
        state.isSubmitting = false;
        state.current = payload.checkin;
        state.list = [payload.checkin, ...state.list];
      })
      .addCase(submitCheckin.rejected,  (state, { payload }) => { state.isSubmitting = false; state.error = payload; });

    // Fetch list
    builder
      .addCase(fetchMyCheckins.pending,   (state) => { state.isLoading = true; })
      .addCase(fetchMyCheckins.fulfilled, (state, { payload }) => {
        state.isLoading = false;
        state.list = payload.checkins;
        state.pagination = payload.pagination;
      })
      .addCase(fetchMyCheckins.rejected,  (state, { payload }) => { state.isLoading = false; state.error = payload; });

    // Streak
    builder
      .addCase(fetchStreak.fulfilled, (state, { payload }) => { state.streak = payload; });

    // Single
    builder
      .addCase(fetchCheckinById.pending,   (state) => { state.isLoading = true; })
      .addCase(fetchCheckinById.fulfilled, (state, { payload }) => { state.isLoading = false; state.current = payload.checkin; })
      .addCase(fetchCheckinById.rejected,  (state, { payload }) => { state.isLoading = false; state.error = payload; });

    // Update
    builder
      .addCase(updateCheckin.fulfilled, (state, { payload }) => {
        state.current = payload.checkin;
        const idx = state.list.findIndex((c) => c._id === payload.checkin._id);
        if (idx >= 0) state.list[idx] = payload.checkin;
      });

    // Delete
    builder
      .addCase(deleteCheckin.fulfilled, (state, { payload: id }) => {
        state.list = state.list.filter((c) => c._id !== id);
        if (state.current?._id === id) state.current = null;
      });
  },
});

export const { clearError, clearCurrent } = checkinSlice.actions;

export const selectCheckins      = (state) => state.checkin.list;
export const selectCurrentCheckin = (state) => state.checkin.current;
export const selectStreak        = (state) => state.checkin.streak;
export const selectCheckinLoading = (state) => state.checkin.isLoading;
export const selectCheckinSubmitting = (state) => state.checkin.isSubmitting;

export default checkinSlice.reducer;
