import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import riskService from '../../services/riskService';

export const fetchMyLatestRisk = createAsyncThunk(
  'risk/fetchLatest',
  async (_, { rejectWithValue }) => {
    try { return await riskService.getMyLatest(); }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'Failed to load risk score'); }
  }
);

export const fetchUserRiskHistory = createAsyncThunk(
  'risk/fetchUserHistory',
  async ({ userId, params = {} }, { rejectWithValue }) => {
    try { return await riskService.getUserHistory(userId, params); }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'Failed to load history'); }
  }
);

export const updateRiskThresholds = createAsyncThunk(
  'risk/updateThresholds',
  async (data, { rejectWithValue }) => {
    try { return await riskService.updateThresholds(data); }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'Update failed'); }
  }
);

export const reviewRiskScore = createAsyncThunk(
  'risk/review',
  async ({ id, note }, { rejectWithValue }) => {
    try { return await riskService.review(id, { note }); }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'Review failed'); }
  }
);

const riskSlice = createSlice({
  name: 'risk',
  initialState: {
    latestScore: null,   // { score, riskLevel, factors, computedAt }
    history: [],
    config: null,
    isLoading: false,
    error: null,
  },
  reducers: {
    clearRiskError(state) { state.error = null; },
    // Called by Socket.io listener when a new risk result is pushed
    setLiveRiskScore(state, { payload }) {
      state.latestScore = payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchMyLatestRisk.pending,   (state) => { state.isLoading = true; })
      .addCase(fetchMyLatestRisk.fulfilled, (state, { payload }) => {
        state.isLoading = false;
        state.latestScore = payload.riskScore;
      })
      .addCase(fetchMyLatestRisk.rejected,  (state, { payload }) => { state.isLoading = false; state.error = payload; });

    builder
      .addCase(fetchUserRiskHistory.pending,   (state) => { state.isLoading = true; })
      .addCase(fetchUserRiskHistory.fulfilled, (state, { payload }) => {
        state.isLoading = false;
        state.history = payload.riskScores;
      })
      .addCase(fetchUserRiskHistory.rejected,  (state, { payload }) => { state.isLoading = false; state.error = payload; });

    builder
      .addCase(updateRiskThresholds.fulfilled, (state, { payload }) => { state.config = payload.config; });

    builder
      .addCase(reviewRiskScore.fulfilled, (state, { payload }) => {
        const idx = state.history.findIndex((s) => s._id === payload.riskScore._id);
        if (idx >= 0) state.history[idx] = payload.riskScore;
      });
  },
});

export const { clearRiskError, setLiveRiskScore } = riskSlice.actions;

export const selectLatestRisk  = (state) => state.risk.latestScore;
export const selectRiskHistory = (state) => state.risk.history;
export const selectRiskLoading = (state) => state.risk.isLoading;

export default riskSlice.reducer;
