import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import roomsService from '../../services/roomsService';

// ── Async Thunks ──────────────────────────────────────────────────────────
export const fetchRooms = createAsyncThunk(
  'rooms/fetchAll',
  async (params = {}, { rejectWithValue }) => {
    try { return await roomsService.listRooms(params); }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'Failed to load rooms'); }
  }
);

export const createRoom = createAsyncThunk(
  'rooms/create',
  async (data, { rejectWithValue }) => {
    try { return await roomsService.createRoom(data); }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'Failed to create room'); }
  }
);

export const fetchRoom = createAsyncThunk(
  'rooms/fetchOne',
  async (id, { rejectWithValue }) => {
    try { return await roomsService.getRoom(id); }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'Room not found'); }
  }
);

export const joinRoom = createAsyncThunk(
  'rooms/join',
  async (id, { rejectWithValue }) => {
    try { return await roomsService.joinRoom(id); }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'Failed to join room'); }
  }
);

export const leaveRoom = createAsyncThunk(
  'rooms/leave',
  async (id, { rejectWithValue }) => {
    try { await roomsService.leaveRoom(id); return id; }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'Failed to leave room'); }
  }
);

export const fetchMessages = createAsyncThunk(
  'rooms/fetchMessages',
  async ({ id, params = {} }, { rejectWithValue }) => {
    try { return await roomsService.getMessages(id, params); }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'Failed to load messages'); }
  }
);

export const closeRoom = createAsyncThunk(
  'rooms/close',
  async (id, { rejectWithValue }) => {
    try { await roomsService.closeRoom(id); return id; }
    catch (e) { return rejectWithValue(e.response?.data?.error || 'Failed to close room'); }
  }
);

// ── Slice ─────────────────────────────────────────────────────────────────
const roomsSlice = createSlice({
  name: 'rooms',
  initialState: {
    list: [],
    currentRoom: null,
    myAlias: null,        // alias in the currently active room
    messages: [],
    typingUsers: [],      // aliases currently typing
    isLoading: false,
    isJoining: false,
    error: null,
  },
  reducers: {
    clearRoomsError(state) { state.error = null; },
    clearCurrentRoom(state) {
      state.currentRoom = null;
      state.myAlias     = null;
      state.messages    = [];
      state.typingUsers = [];
    },

    // ── Socket.io live event reducers ──────────────────────────────────────
    receiveMessage(state, { payload }) {
      // Avoid duplicates (idempotent)
      if (!state.messages.find(m => m._id === payload._id)) {
        state.messages.push(payload);
      }
    },
    addJoinNotice(state, { payload }) {
      state.messages.push({ _id: `sys-${Date.now()}`, type: 'system', content: `${payload.alias} joined the room`, createdAt: payload.timestamp });
    },
    addLeaveNotice(state, { payload }) {
      state.messages.push({ _id: `sys-${Date.now()}`, type: 'system', content: `${payload.alias} left the room`, createdAt: payload.timestamp });
    },
    setTyping(state, { payload: { alias, isTyping } }) {
      if (isTyping) {
        if (!state.typingUsers.includes(alias)) state.typingUsers.push(alias);
      } else {
        state.typingUsers = state.typingUsers.filter(a => a !== alias);
      }
    },
    updateUserCount(state, { payload }) {
      if (state.currentRoom) state.currentRoom.participantCount = payload.count;
    },
    markRoomClosed(state, { payload: { roomId } }) {
      const r = state.list.find(r => String(r._id) === String(roomId));
      if (r) r.status = 'closed';
      if (state.currentRoom?._id === roomId) state.currentRoom.status = 'closed';
    },
  },

  extraReducers: (builder) => {
    // Fetch list
    builder
      .addCase(fetchRooms.pending,   (state) => { state.isLoading = true; })
      .addCase(fetchRooms.fulfilled, (state, { payload }) => { state.isLoading = false; state.list = payload.rooms; })
      .addCase(fetchRooms.rejected,  (state, { payload }) => { state.isLoading = false; state.error = payload; });

    // Create
    builder
      .addCase(createRoom.fulfilled, (state, { payload }) => { state.list.unshift(payload.room); });

    // Fetch one
    builder
      .addCase(fetchRoom.pending,   (state) => { state.isLoading = true; })
      .addCase(fetchRoom.fulfilled, (state, { payload }) => { state.isLoading = false; state.currentRoom = payload.room; state.myAlias = payload.room.myAlias; })
      .addCase(fetchRoom.rejected,  (state, { payload }) => { state.isLoading = false; state.error = payload; });

    // Join
    builder
      .addCase(joinRoom.pending,   (state) => { state.isJoining = true; })
      .addCase(joinRoom.fulfilled, (state, { payload }) => { state.isJoining = false; state.currentRoom = payload.room; state.myAlias = payload.alias; })
      .addCase(joinRoom.rejected,  (state, { payload }) => { state.isJoining = false; state.error = payload; });

    // Messages
    builder
      .addCase(fetchMessages.fulfilled, (state, { payload }) => { state.messages = payload.messages; });

    // Leave & close
    builder
      .addCase(leaveRoom.fulfilled,  (state) => { state.currentRoom = null; state.myAlias = null; state.messages = []; })
      .addCase(closeRoom.fulfilled,  (state, { payload: id }) => {
        state.list = state.list.filter(r => String(r._id) !== String(id));
        if (state.currentRoom?._id === id) { state.currentRoom = null; state.myAlias = null; state.messages = []; }
      });
  },
});

export const {
  clearRoomsError, clearCurrentRoom,
  receiveMessage, addJoinNotice, addLeaveNotice,
  setTyping, updateUserCount, markRoomClosed,
} = roomsSlice.actions;

export const selectRooms        = (state) => state.rooms.list;
export const selectCurrentRoom  = (state) => state.rooms.currentRoom;
export const selectMyAlias      = (state) => state.rooms.myAlias;
export const selectMessages     = (state) => state.rooms.messages;
export const selectTypingUsers  = (state) => state.rooms.typingUsers;
export const selectRoomsLoading = (state) => state.rooms.isLoading;
export const selectRoomsJoining = (state) => state.rooms.isJoining;

export default roomsSlice.reducer;
