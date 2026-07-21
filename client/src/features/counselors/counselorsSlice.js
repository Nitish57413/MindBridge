import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import counselorService from '../../services/counselorService';

// ── Async Thunks ──────────────────────────────────────────────────────────

export const fetchCounselors = createAsyncThunk(
  'counselors/fetchList',
  async (params = {}, { rejectWithValue }) => {
    try { return await counselorService.list(params); }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'Failed to load counselors'); }
  }
);

export const fetchCounselorById = createAsyncThunk(
  'counselors/fetchOne',
  async (id, { rejectWithValue }) => {
    try { return await counselorService.getOne(id); }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'Counselor not found'); }
  }
);

export const matchCounselor = createAsyncThunk(
  'counselors/match',
  async (specialties = [], { rejectWithValue }) => {
    try { return await counselorService.match(specialties); }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'No match found'); }
  }
);

export const fetchAvailability = createAsyncThunk(
  'counselors/fetchAvailability',
  async (id, { rejectWithValue }) => {
    try { return await counselorService.getAvailability(id); }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'Failed to load availability'); }
  }
);

// ── Slice ─────────────────────────────────────────────────────────────────

const counselorsSlice = createSlice({
  name: 'counselors',
  initialState: {
    list:         [],
    current:      null,
    matched:      null,
    availability: [],
    pagination:   null,
    isLoading:    false,
    isMatching:   false,
    error:        null,
  },
  reducers: {
    clearMatched(state)   { state.matched = null; },
    clearCurrent(state)   { state.current = null; },
    clearError(state)     { state.error = null; },
  },
  extraReducers: (builder) => {
    // List
    builder
      .addCase(fetchCounselors.pending,   (state) => { state.isLoading = true; state.error = null; })
      .addCase(fetchCounselors.fulfilled, (state, { payload }) => {
        state.isLoading = false;
        state.list       = payload.counselors;
        state.pagination = payload.pagination;
      })
      .addCase(fetchCounselors.rejected,  (state, { payload }) => { state.isLoading = false; state.error = payload; });

    // Single
    builder
      .addCase(fetchCounselorById.pending,   (state) => { state.isLoading = true; })
      .addCase(fetchCounselorById.fulfilled, (state, { payload }) => { state.isLoading = false; state.current = payload.counselor; })
      .addCase(fetchCounselorById.rejected,  (state, { payload }) => { state.isLoading = false; state.error = payload; });

    // Match
    builder
      .addCase(matchCounselor.pending,   (state) => { state.isMatching = true; state.matched = null; })
      .addCase(matchCounselor.fulfilled, (state, { payload }) => { state.isMatching = false; state.matched = payload.counselor; })
      .addCase(matchCounselor.rejected,  (state, { payload }) => { state.isMatching = false; state.error = payload; });

    // Availability
    builder
      .addCase(fetchAvailability.pending,   (state) => { state.availability = []; })
      .addCase(fetchAvailability.fulfilled, (state, { payload }) => { state.availability = payload.slots || []; })
      .addCase(fetchAvailability.rejected,  (state) => { state.availability = []; });
  },
});

export const { clearMatched, clearCurrent, clearError } = counselorsSlice.actions;

export const selectCounselors    = (state) => state.counselors.list;
export const selectCurrentCounselor = (state) => state.counselors.current;
export const selectMatchedCounselor = (state) => state.counselors.matched;
export const selectAvailability  = (state) => state.counselors.availability;
export const selectCounselorLoading  = (state) => state.counselors.isLoading;
export const selectCounselorMatching = (state) => state.counselors.isMatching;

export default counselorsSlice.reducer;
