import React, { useEffect } from "react";
import { useDispatch } from "react-redux";
import { Routes, Route, Navigate } from "react-router-dom";
import { clearSession, setSession } from "./redux/userSlice.ts";
import { api, registerUnauthorizedHandler } from "./services/api.ts";
import Home from "./pages/Home.tsx";
import Auth from "./pages/Auth.tsx";
import InterviewPage from "./pages/InterviewPage.tsx";
import InterviewHistory from "./pages/InterviewHistory.tsx";
import Pricing from "./pages/Pricing.tsx";
import InterviewReport from "./pages/InterviewReport.tsx";

export default function App() {
  const dispatch = useDispatch();

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      dispatch(clearSession());
    });

    let active = true;
    api.restoreSession().then((res) => {
      if (active && res) {
        dispatch(setSession({ user: res.user, claims: res.claims }));
      }
    });
    return () => {
      active = false;
    };
  }, [dispatch]);

  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/auth" element={<Auth />} />
      <Route path="/interview" element={<InterviewPage />} />
      <Route path="/history" element={<InterviewHistory />} />
      <Route path="/pricing" element={<Pricing />} />
      <Route path="/report/:id" element={<InterviewReport />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
