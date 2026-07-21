import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import appointmentService from '../../services/appointmentService';

// ── Async Thunks ──────────────────────────────────────────────────────────

export const fetchMyAppointments = createAsyncThunk(
  'appointments/fetchMine',
  async (params = {}, { rejectWithValue }) => {
    try { return await appointmentService.getMine(params); }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'Failed to load appointments'); }
  }
);

export const bookAppointment = createAsyncThunk(
  'appointments/book',
  async (data, { rejectWithValue }) => {
    try { return await appointmentService.book(data); }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'Booking failed'); }
  }
);

export const rescheduleAppointment = createAsyncThunk(
  'appointments/reschedule',
  async ({ id, scheduledAt }, { rejectWithValue }) => {
    try { return await appointmentService.reschedule(id, scheduledAt); }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'Reschedule failed'); }
  }
);

export const cancelAppointment = createAsyncThunk(
  'appointments/cancel',
  async ({ id, reason }, { rejectWithValue }) => {
    try { return await appointmentService.cancel(id, reason); }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'Cancellation failed'); }
  }
);

// ── Slice ─────────────────────────────────────────────────────────────────

const appointmentsSlice = createSlice({
  name: 'appointments',
  initialState: {
    list:        [],
    upcoming:    null,   // next booked appointment (used by Home page widget)
    isLoading:   false,
    isBooking:   false,
    error:       null,
  },
  reducers: {
    clearError(state) { state.error = null; },
  },
  extraReducers: (builder) => {
    // Fetch list
    builder
      .addCase(fetchMyAppointments.pending,   (state) => { state.isLoading = true; state.error = null; })
      .addCase(fetchMyAppointments.fulfilled, (state, { payload }) => {
        state.isLoading = false;
        state.list = payload.appointments || [];
        // Cache first upcoming booked appointment
        const next = (payload.appointments || []).find(a => a.status === 'booked');
        if (next) state.upcoming = next;
      })
      .addCase(fetchMyAppointments.rejected,  (state, { payload }) => { state.isLoading = false; state.error = payload; });

    // Book
    builder
      .addCase(bookAppointment.pending,   (state) => { state.isBooking = true; state.error = null; })
      .addCase(bookAppointment.fulfilled, (state, { payload }) => {
        state.isBooking = false;
        state.list.unshift(payload.appointment);
        if (payload.appointment.status === 'booked') state.upcoming = payload.appointment;
      })
      .addCase(bookAppointment.rejected,  (state, { payload }) => { state.isBooking = false; state.error = payload; });

    // Reschedule — optimistic update
    builder
      .addCase(rescheduleAppointment.fulfilled, (state, { payload }) => {
        const idx = state.list.findIndex(a => a._id === payload.appointment._id);
        if (idx >= 0) state.list[idx] = payload.appointment;
        if (state.upcoming?._id === payload.appointment._id) state.upcoming = payload.appointment;
      });

    // Cancel — mark status locally
    builder
      .addCase(cancelAppointment.fulfilled, (state, { meta }) => {
        const id = meta.arg.id;
        const idx = state.list.findIndex(a => a._id === id);
        if (idx >= 0) state.list[idx].status = 'cancelled';
        if (state.upcoming?._id === id) state.upcoming = null;
      });
  },
});

export const { clearError } = appointmentsSlice.actions;

export const selectAppointments  = (state) => state.appointments.list;
export const selectUpcomingAppt  = (state) => state.appointments.upcoming;
export const selectApptLoading   = (state) => state.appointments.isLoading;
export const selectApptBooking   = (state) => state.appointments.isBooking;
export const selectApptError     = (state) => state.appointments.error;

export default appointmentsSlice.reducer;
