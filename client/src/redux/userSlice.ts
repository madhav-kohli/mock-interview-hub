import { createSlice, PayloadAction } from "@reduxjs/toolkit";

export interface UserData {
  _id: string;
  name: string;
  email: string;
  credits: number;
  role: string;
  roleKey?: "candidate" | "evaluator";
  createdAt?: string;
}

export interface JwtClaims {
  sub: string;
  jti: string;
  email: string;
  name: string;
  role: "candidate" | "evaluator";
  iss: string;
  aud: string;
  iat: number;
  exp: number;
}

interface UserState {
  userData: UserData | null;
  claims: JwtClaims | null;
  isAuthenticated: boolean;
}

// Keep user session and JWT claims strictly in memory (never in localStorage/sessionStorage).
const initialState: UserState = {
  userData: null,
  claims: null,
  isAuthenticated: false,
};

const userSlice = createSlice({
  name: "user",
  initialState,
  reducers: {
    setSession: (
      state,
      action: PayloadAction<{ user: UserData; claims: JwtClaims }>
    ) => {
      state.userData = action.payload.user;
      state.claims = action.payload.claims;
      state.isAuthenticated = true;
    },
    setUserData: (state, action: PayloadAction<UserData | null>) => {
      state.userData = action.payload;
      if (!action.payload) {
        state.claims = null;
        state.isAuthenticated = false;
      }
    },
    updateCredits: (state, action: PayloadAction<number>) => {
      if (state.userData) {
        state.userData.credits = action.payload;
      }
    },
    clearSession: (state) => {
      state.userData = null;
      state.claims = null;
      state.isAuthenticated = false;
    },
  },
});

export const { setSession, setUserData, updateCredits, clearSession } = userSlice.actions;
export default userSlice.reducer;
